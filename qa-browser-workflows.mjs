import fs from 'node:fs/promises';

const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = targets.find((target) => target.type === 'page' && target.url.startsWith('http://127.0.0.1:5173'));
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
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}
const wait = (ms = 500) => new Promise((resolve) => setTimeout(resolve, ms));
const steps = [];
async function check(label, expression) {
  const result = await evaluate(expression);
  if (!result) {
    const current = await evaluate(`({path:location.pathname,text:document.body.innerText.slice(-900),buttons:[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean)})`);
    throw new Error(`QA step failed: ${label}; current=${JSON.stringify(current)}`);
  }
  steps.push({ step: label, result });
  return result;
}
async function clickButton(text, partial = false) {
  return check(`click ${text}`, `(()=>{const b=[...document.querySelectorAll('button')].find(x=>{const t=x.innerText.trim()||x.getAttribute('aria-label')||'';return ${partial ? `t.includes(${JSON.stringify(text)})` : `t===${JSON.stringify(text)}`}});if(!b)return false;b.click();return true})()`);
}
async function setInput(selector, value) {
  return check(`set ${selector}`, `(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false;const p=e instanceof HTMLSelectElement?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e instanceof HTMLSelectElement?'change':'input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
}
async function goto(path) {
  await send('Page.navigate', { url: `http://127.0.0.1:5173${path}` });
  for (let attempt = 0; attempt < 18; attempt += 1) {
    const state = await evaluate(`({path:location.pathname,text:document.querySelector('#root')?.innerText||''})`);
    if (state.path === path && state.text.trim() && !state.text.includes('Loading Campus Pantry')) break;
    await wait(300);
  }
}
async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width <= 768 });
}
async function screenshot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
  await fs.writeFile(`qa-artifacts/${name}.png`, Buffer.from(result.data, 'base64'));
}

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Log.enable');
await fs.mkdir('qa-artifacts', { recursive: true });
await evaluate(`localStorage.removeItem('swiggy-campus-pantry-storage')`);
await goto('/');

// Register a new demo student and use the explicit local verification simulator.
await goto('/auth');
await screenshot('login-desktop');
await setViewport(375, 812);
await screenshot('login-mobile');
await setViewport(1440, 900);
await clickButton('New student? Register');
await setViewport(375, 812);
await screenshot('registration-mobile');
await setViewport(1440, 900);
await setInput('input[name="name"]', 'Browser QA Student');
await setInput('input[name="studentRollNo"]', '26/QA/001');
const qaEmail = `browser.qa.${Date.now()}@gbu.ac.in`;
await setInput('input[name="email"]', qaEmail);
await setInput('input[name="password"]', 'demo12345');
await setInput('select[name="universityId"]', 'gbu');
await setInput('select[name="hostelId"]', 'gbu-viv');
await clickButton('Register & Proceed to Verification');
await wait(800);
await check('registration opens verification page', `document.body.innerText.includes('Student Identity Verification') && location.pathname==='/student/verification'`);
await screenshot('registration-verification');
await clickButton('Simulate Verified');
await check('demo verification unlocks student', `document.body.innerText.includes('Shopping access unlocked')`);
await clickButton('Enter Campus Pantry');
await goto('/student/home');
await check('verified student dashboard opens', `location.pathname==='/student/home' && document.body.innerText.includes('Nearby Campus Pantries')`);
await setViewport(375, 812);
await screenshot('student-dashboard-mobile');
await setViewport(1440, 900);

// Pantry QR manual fallback, catalogue search and quantity changes.
await goto('/student/scan');
await clickButton('Start Camera');
await wait(1800);
const cameraTest = await evaluate(`({hint:document.body.innerText.includes('Camera unavailable or permission denied'),active:[...document.querySelectorAll('button')].some(b=>b.innerText.trim()==='Stop Camera')})`);
steps.push({ step: 'headless camera permission handling', result: cameraTest });
if (cameraTest.active) await clickButton('Stop Camera');
await setInput('input[placeholder="e.g. GBU-VIV-01"]', 'GBU-VIV-01');
await clickButton('Validate & Enter Pantry');
await wait(800);
await check('manual pantry code opens catalogue', `location.pathname==='/student/pantry' && document.body.innerText.includes('Vivekananda Hostel Pantry')`);
await setInput('input[placeholder^="Search Maggi"]', 'Maggi 2-Minute Masala Noodles');
await check('catalogue search returns Maggi item', `document.body.innerText.includes('Maggi 2-Minute Masala Noodles')`);
await clickButton('Add');
for (let n = 0; n < 7; n += 1) await clickButton('Increase Maggi 2-Minute Masala Noodles');
await check('student can add and adjust quantities', `JSON.parse(localStorage.getItem('swiggy-campus-pantry-storage')).state.cart.some(i=>i.productId==='prod-maggi-masala'&&i.quantity===8)`);
await setViewport(375, 812);
await screenshot('catalogue-mobile');
await setViewport(1440, 900);

await goto('/student/cart');
await setInput('input[placeholder="Enter promo e.g. HOSTEL15"]', 'HOSTEL15');
await clickButton('Apply');
await check('coupon application updates the cart', `document.body.innerText.includes('HOSTEL15 applied')`);
await clickButton('Proceed to Checkout');
await wait(350);
await check('cart proceeds to checkout', `location.pathname==='/student/checkout' && document.body.innerText.includes('Checkout & Payment')`);
await clickButton('Simulate Failed Payment (Demo)');
await wait(1100);
await check('failed simulated payment retains cart', `document.body.innerText.includes('Payment Failed') && JSON.parse(localStorage.getItem('swiggy-campus-pantry-storage')).state.cart.length>0`);
await setViewport(375, 812);
await screenshot('checkout-mobile');
await setViewport(1440, 900);
await clickButton('Confirm & Pay', true);
await wait(1200);
await check('successful payment opens digital receipt', `location.pathname.includes('/student/orders/') && document.body.innerText.includes('Simulated Payment Successful!')`);
const receipt = await evaluate(`({text:document.body.innerText, code:document.body.innerText.match(/RCPT-[A-Z0-9-]+/)?.[0], order:document.body.innerText.match(/ORD-[A-Z0-9-]+/)?.[0]})`);
if (!receipt.code) throw new Error('Receipt code was not visible');
await setViewport(375, 812);
await screenshot('receipt-mobile');
await setViewport(1440, 900);
steps.push({ step: 'capture generated receipt identifier', result: receipt });

// Attendant sign-in, manual receipt lookup, redemption, and shared collection history.
await goto('/auth');
await clickButton('Attendant');
await clickButton('Enter Attendant Console');
await wait(700);
await check('attendant login opens overview', `location.pathname==='/attendant/overview' && document.body.innerText.includes('Ready for Collection Queue')`);
await screenshot('attendant-dashboard-desktop');
await goto('/attendant/scan');
await setInput('input[placeholder^="e.g. RCPT"]', receipt.code);
await clickButton('Verify Receipt Code');
await check('attendant manually verifies receipt', `document.body.innerText.includes('Valid & Ready for Handover')`);
await clickButton('Confirm Physical Handover & Mark Collected');
await check('attendant collection is confirmed', `document.body.innerText.includes('marked as Collected') || document.body.innerText.includes('Already Collected')`);
await goto('/attendant/history');
await check('collection appears in attendant history', `document.body.innerText.includes(${JSON.stringify(receipt.code)})`);
await screenshot('attendant-history-desktop');

// Admin inventory adjustment and product edit.
await goto('/auth');
await clickButton('Admin');
await clickButton('Open Admin SaaS Dashboard');
await wait(700);
await check('admin login opens overview', `location.pathname==='/admin/overview' && document.body.innerText.includes('Operations')`);
await screenshot('admin-dashboard-desktop');
await goto('/admin/inventory');
await setInput('input[aria-label="Available quantity for Maggi 2-Minute Masala Noodles"]', '23');
await check('admin inventory edit is persisted', `JSON.parse(localStorage.getItem('swiggy-campus-pantry-storage')).state.inventory.some(i=>i.productId==='prod-maggi-masala'&&i.pantryId==='pantry-gbu-viv'&&i.availableQty===23)`);
await screenshot('admin-inventory-desktop');
await goto('/admin/products');
await setInput('input[placeholder^="Search products"]', 'Maggi 2-Minute Masala Noodles');
await setViewport(375, 812);
await clickButton('Edit');
await check('product edit modal is labeled and fits mobile viewport', `(()=>{const d=document.querySelector('[role="dialog"][aria-modal="true"]');if(!d||!d.getAttribute('aria-labelledby'))return false;const r=d.getBoundingClientRect();return r.width<=innerWidth&&r.height<=innerHeight})()`);
await screenshot('product-edit-modal-mobile');
await setInput('input[placeholder="e.g. Britannia Bourbon 120g"]', 'Maggi Browser QA Edition');
await clickButton('Save Changes');
await setViewport(1440, 900);
await check('admin product edit persists', `JSON.parse(localStorage.getItem('swiggy-campus-pantry-storage')).state.products.some(p=>p.id==='prod-maggi-masala'&&p.name==='Maggi Browser QA Edition')`);

// Verify the admin edit is visible in the student shopping catalogue.
await clickButton('Student');
await wait(500);
await goto('/student/pantry');
await check('admin product edit is visible to student', `document.body.innerText.includes('Maggi Browser QA Edition')`);

// Route/layout viewport audit. All app roles use the same persisted demo store.
const routeGroups = [
  { role: 'student', paths: ['/student/home', '/student/scan', '/student/pantry', '/student/cart', '/student/checkout', `/student/orders/${receipt.order}`] },
  { role: 'attendant', paths: ['/attendant/overview', '/attendant/scan', '/attendant/history'] },
  { role: 'admin', paths: ['/admin/overview', '/admin/analytics', '/admin/inventory', '/admin/products', '/admin/orders', '/admin/pantries', '/admin/offers', '/admin/settings'] },
];
const routeViewports = [];
for (const [width, height] of [[375, 812], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
  await setViewport(width, height);
  for (const group of routeGroups) {
    const state = await evaluate(`JSON.parse(localStorage.getItem('swiggy-campus-pantry-storage')).state.activeRole`);
    if (state !== group.role) {
      await clickButton(group.role[0].toUpperCase() + group.role.slice(1));
    }
    for (const path of group.paths) {
      await goto(path);
      const result = await evaluate(`(()=>{const nav=document.querySelector('nav[aria-label*="navigation" i]');return {path:location.pathname,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,brokenImages:[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.currentSrc||i.src),bodyText:document.body.innerText.slice(0,120),mobileNav:nav?.innerText.trim().split('\\n')||[],activeTab:[...(nav?.querySelectorAll('a')||[])].find(a=>a.className.includes('text-brand-orange'))?.textContent.trim()||''}})()`);
      if (result.bodyText.includes('Loading Campus Pantry')) {
        await wait(1200);
        result.bodyText = await evaluate(`document.body.innerText.slice(0,120)`);
      }
      routeViewports.push({ viewport: `${width}x${height}`, role: group.role, expectedPath: path, ...result });
      if (result.path !== path) throw new Error(`Unexpected redirect at ${width}px: ${path} -> ${result.path}`);
      if (result.bodyText.includes('Loading Campus Pantry')) throw new Error(`Route did not finish loading at ${width}px: ${path}`);
      if (result.overflow) throw new Error(`Horizontal overflow at ${width}px on ${path} (${result.scrollWidth}/${result.clientWidth})`);
      if (result.brokenImages.length) throw new Error(`Broken image at ${path}: ${result.brokenImages.join(', ')}`);
      if (width <= 768 && group.role !== 'admin') {
        const expectedTabs = group.role === 'student' ? ['Home', 'Pantries', 'Cart', 'Orders', 'Profile'] : ['Overview', 'Scan', 'History'];
        if (JSON.stringify(result.mobileNav) !== JSON.stringify(expectedTabs)) throw new Error(`Unexpected ${group.role} mobile navigation at ${width}px: ${JSON.stringify(result.mobileNav)}`);
        const expectedActive = path.startsWith('/student/scan') ? 'Pantries' : path.startsWith('/student/pantry') ? 'Pantries' : path.startsWith('/student/orders') ? 'Orders' : path.split('/')[2] === 'overview' ? 'Overview' : path.split('/')[2] === 'history' ? 'History' : path.split('/')[2] === 'scan' ? 'Scan' : path.split('/')[2] === 'home' ? 'Home' : path.split('/')[2] === 'cart' ? 'Cart' : path.split('/')[2] === 'profile' ? 'Profile' : '';
        if (expectedActive && !result.activeTab.includes(expectedActive)) throw new Error(`Incorrect active ${group.role} tab at ${path}: ${result.activeTab}`);
      }
      if (width <= 768 && group.role === 'admin') {
        await clickButton('Open admin navigation');
        await check('admin mobile drawer exposes every destination', `document.querySelector('[role="dialog"][aria-label="Admin navigation menu"] nav')?.querySelectorAll('a').length===8`);
        await clickButton('Close navigation');
      }
      if (['/student/home', '/attendant/overview', '/admin/overview', '/admin/inventory'].includes(path)) await screenshot(`view-${path.replaceAll('/', '-')}-${width}`);
    }
  }
}

const report = { steps, receipt: { code: receipt.code, order: receipt.order }, routeViewports, diagnostics };
await fs.writeFile('qa-artifacts/browser-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  workflowSteps: steps.map((item) => item.step),
  receipt: report.receipt,
  routeChecks: routeViewports.length,
  overflowRoutes: routeViewports.filter((item) => item.overflow),
  brokenImages: routeViewports.flatMap((item) => item.brokenImages.map((url) => ({ viewport: item.viewport, path: item.path, url }))),
  diagnostics,
  report: 'qa-artifacts/browser-report.json',
}, null, 2));
socket.close();
