const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(x => x.type === 'page' && x.url.startsWith('http://127.0.0.1:5173'));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once:true }));
let i=0; const p=new Map(); ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id)}});
const ev=(expression)=>new Promise(r=>{const id=++i;p.set(id,r);ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true}}))});
const send=(method,params={})=>new Promise(r=>{const id=++i;p.set(id,r);ws.send(JSON.stringify({id,method,params}))});
await send('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:true});await send('Page.navigate',{url:'http://127.0.0.1:5173/auth'});await new Promise(r=>setTimeout(r,1000));
const result=await ev(`(()=>{const g=document.querySelector('main > div'),cards=[...g.children];return {path:location.pathname,iw:innerWidth,cw:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth,grid:getComputedStyle(g).gridTemplateColumns,cards:cards.map(c=>({text:c.innerText.slice(0,100),width:Math.round(c.getBoundingClientRect().width),children:[...c.children].map(e=>({tag:e.tagName,cls:e.className,text:(e.innerText||'').slice(0,70),x:Math.round(e.getBoundingClientRect().x),right:Math.round(e.getBoundingClientRect().right),width:Math.round(e.getBoundingClientRect().width),min:getComputedStyle(e).minWidth}))}))}})()`);
console.log(JSON.stringify(result.result.value,null,2));ws.close();
