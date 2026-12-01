import fs from 'node:fs/promises';

const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = targets.find((target) => target.type === 'page' && target.url.startsWith('http://127.0.0.1:4173'))
  ?? targets.find((target) => target.type === 'page');
if (!page) throw new Error('Vite page target not found');

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let id = 0;
const pending = new Map();
const diagnostics = { exceptions: [], consoleErrors: [], failedRequests: [], badResponses: [] };
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.method === 'Runtime.exceptionThrown') diagnostics.exceptions.push(message.params.exceptionDetails.text);
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') diagnostics.consoleErrors.push(message.params.entry.text);
  if (message.method === 'Network.loadingFailed') diagnostics.failedRequests.push(message.params.errorText);
  if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) diagnostics.badResponses.push({ status: message.params.response.status, url: message.params.response.url });
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(message.error.message)) : resolve(message.result);
  }
});

function send(method, params = {}) {
  const callId = ++id;
  socket.send(JSON.stringify({ id: callId, method, params }));
  return new Promise((resolve, reject) => pending.set(callId, { resolve, reject }));
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

const wait = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitForText(text) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      if (await evaluate(`document.body?.innerText.includes(${JSON.stringify(text)})`)) return;
    } catch {
      // Navigation can briefly leave the document without a body while the route loads.
    }
    await wait(300);
  }
  throw new Error(`Timed out waiting for page text: ${text}`);
}
await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Log.enable');
await fs.mkdir('qa-artifacts', { recursive: true });

const viewportResults = [];
for (const [width, height] of [[375, 812], [768, 1024], [1024, 768], [1440, 900]]) {
  await send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: width <= 768,
  });
  await send('Page.navigate', { url: 'http://127.0.0.1:4173/' });
  await waitForText('Your Convenience.');
  await evaluate(`new Promise(resolve => { const image = document.querySelector('main img'); if (!image || image.complete) resolve(); else { image.addEventListener('load', resolve, { once: true }); image.addEventListener('error', resolve, { once: true }); } })`);
  const metrics = await evaluate(`({title:document.title, width:innerWidth, height:innerHeight, clientWidth:document.documentElement.clientWidth, scrollWidth:document.documentElement.scrollWidth, hasHorizontalOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth, brokenImages:[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.currentSrc||i.src), text:document.body.innerText.slice(0,100)})`);
  const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
  await fs.writeFile(`qa-artifacts/landing-${width}.png`, Buffer.from(screenshot.data, 'base64'));
  viewportResults.push({ ...metrics, viewport: `${width}x${height}`, screenshot: `qa-artifacts/landing-${width}.png` });
}

const authViewports = [];
for (const [width, height] of [[375, 812], [768, 1024], [1024, 768], [1440, 900]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width <= 768 });
  await send('Page.navigate', { url: 'http://127.0.0.1:4173/auth' });
  await waitForText('Student Sign In');
  await wait(150);
  const loginMetrics = await evaluate(`({path:location.pathname,width:innerWidth,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,brokenImages:[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.currentSrc||i.src)})`);
  const loginShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
  await fs.writeFile(`qa-artifacts/auth-login-${width}.png`, Buffer.from(loginShot.data, 'base64'));
  await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='New student? Register');b?.click()})()`);
  await wait(250);
  const registerMetrics = await evaluate(`({path:location.pathname,width:innerWidth,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,inputs:document.querySelectorAll('form input,form select').length})`);
  const registerShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
  await fs.writeFile(`qa-artifacts/auth-register-${width}.png`, Buffer.from(registerShot.data, 'base64'));
  authViewports.push({ viewport: `${width}x${height}`, loginMetrics, registerMetrics });
}

await send('Emulation.clearDeviceMetricsOverride');
await send('Page.navigate', { url: 'http://127.0.0.1:4173/auth' });
await wait(800);
const authSummary = await evaluate(`({text:document.body.innerText.slice(0,1800), inputs:[...document.querySelectorAll('input')].map(i=>({type:i.type,placeholder:i.placeholder,required:i.required})), buttons:[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean)})`);
const authShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
await fs.writeFile('qa-artifacts/auth-desktop.png', Buffer.from(authShot.data, 'base64'));

console.log(JSON.stringify({
  viewportResults: viewportResults.map(({ viewport, hasHorizontalOverflow, brokenImages }) => ({ viewport, hasHorizontalOverflow, brokenImages })),
  authViewports: authViewports.map(({ viewport, loginMetrics, registerMetrics }) => ({ viewport, loginOverflow: loginMetrics.overflow, registerOverflow: registerMetrics.overflow })),
  authRolesAvailable: ['Student', 'Attendant', 'Admin'].every((role) => authSummary.text.includes(role)),
  diagnostics,
}, null, 2));
socket.close();
