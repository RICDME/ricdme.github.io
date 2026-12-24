const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
/* Smoother to use (p118): activity line while working, spinner on the tapped button, typing and table scroll kept on a redraw,
   numbers count up (the real number stays in the page), phone bar at the bottom, swipe to close a panel. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
const open=async(o)=>{const ctx=await b.newContext({viewport:{width:1366,height:900},...o});for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
 await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));await ctx.route('https://example.test/**',async r=>{await new Promise(z=>setTimeout(z,700));r.fulfill({body:'{}',contentType:'application/json'})});
 const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message));await d.goto(U);await d.waitForTimeout(1500);return d};
let d=await open({});
// 1, 2: activity line and button spinner while a request made after a tap is running
await d.evaluate(()=>{const m=document.getElementById('main');m.insertAdjacentHTML('afterbegin','<button class="btn primary" id="uxb" type="button"><span>Save it</span></button>');
 document.getElementById('uxb').addEventListener('click',()=>{fetch('https://example.test/x',{method:'POST',body:'1'}).catch(()=>{})})});
await d.click('#uxb');await d.waitForTimeout(150);
expect(await d.evaluate(()=>document.getElementById('actbar').classList.contains('on')),'the activity line shows while saving');
expect(await d.evaluate(()=>document.getElementById('uxb').classList.contains('is-busy')),'the tapped button shows a spinner');
expect(await d.evaluate(()=>document.getElementById('uxb').textContent==='Save it'&&!document.getElementById('uxb').disabled),'its text stays and it is not disabled');
await d.waitForTimeout(1300);
expect(await d.evaluate(()=>!document.getElementById('actbar').classList.contains('on')),'the line goes when the work is done');
expect(await d.evaluate(()=>!document.getElementById('uxb').classList.contains('is-busy')),'and so does the spinner');
// background requests with no tap stay quiet
await d.waitForTimeout(2100);await d.evaluate(()=>{fetch('https://example.test/y').catch(()=>{})});await d.waitForTimeout(150);
expect(await d.evaluate(()=>!document.getElementById('actbar').classList.contains('on')),'background reading shows no line');
// 3: typing kept on a redraw
await d.evaluate(()=>{location.hash='#pgts'});await d.waitForTimeout(800);
const q=await d.evaluate(()=>{const i=document.querySelector('#main input[id]:not([type=checkbox])');return i&&i.id});
expect(!!q,'the register has a search box with an id');
await d.click('#'+q);await d.keyboard.type('Ah');await d.evaluate(()=>{const a=document.activeElement;a.setSelectionRange(1,1)});
await d.evaluate(()=>{document.activeElement.blur();render()});
await d.evaluate(id=>{document.getElementById(id).focus();document.getElementById(id).setSelectionRange(1,1);render()},q);
expect(await d.evaluate(id=>document.activeElement&&document.activeElement.id===id&&document.activeElement.selectionStart===1,q),'after a redraw the box keeps its focus and cursor');
// 4: table scroll kept on a redraw
await d.setViewportSize({width:700,height:800});await d.waitForTimeout(300);
const sc=await d.evaluate(()=>{const w=[...document.querySelectorAll('#main .tblwrap')].find(x=>x.scrollWidth>x.clientWidth||x.scrollHeight>x.clientHeight);if(!w)return null;w.scrollLeft=120;w.scrollTop=w.scrollHeight>w.clientHeight?200:0;const v=[w.scrollLeft,w.scrollTop];render();
 const w2=[...document.querySelectorAll('#main .tblwrap')].find(x=>x.scrollWidth>x.clientWidth||x.scrollHeight>x.clientHeight);return [v,w2&&[w2.scrollLeft,w2.scrollTop]]});
expect(sc&&sc[1]&&sc[1][0]===sc[0][0]&&sc[1][1]===sc[0][1],'a table keeps its scroll position on a redraw '+JSON.stringify(sc));
await d.setViewportSize({width:1366,height:900});
// 5: numbers count up, but the page always holds the real number (the first time a page is opened in a visit: open the app afresh on another page)
await d.evaluate(()=>{location.hash='#tasks'});await d.reload();await d.waitForTimeout(1700);
await d.evaluate(()=>{location.hash='#overview'});await d.waitForTimeout(60);
const cu=await d.evaluate(()=>{const L=[...document.querySelectorAll('#main .kpi .n.cu')];return {n:L.length,real:L.every(el=>/\d/.test(el.textContent)&&el.getAttribute('data-cu')!==null)}});
expect(cu.n>0,'dashboard numbers count up ('+cu.n+')');expect(cu.real,'the text in the page is the real number while they move');
await d.waitForTimeout(1500);
expect(await d.evaluate(()=>!document.querySelector('#main .cu')),'and the counting finishes');
// animations off: no counting
await d.evaluate(()=>{localStorage.setItem('ric-dme-motion','off');fxApply();location.hash='#workshops'});await d.waitForTimeout(400);await d.evaluate(()=>{location.hash='#overview'});await d.waitForTimeout(60);
expect(await d.evaluate(()=>!document.querySelector('#main .cu')),'with animations off numbers do not count');
await d.evaluate(()=>{localStorage.removeItem('ric-dme-motion');fxApply()});
expect(!(await d.isVisible('#qbar')),'no phone bar on a computer');
await d.close();
// 6, 7: phone
d=await open({viewport:{width:390,height:844},hasTouch:true});
expect(await d.isVisible('#qbar'),'phones get a bar at the bottom');
const items=await d.evaluate(()=>[...document.querySelectorAll('#qbar .qb-i')].map(x=>x.dataset.qb).join(','));
expect(items==='overview,tasks,search,bio,menu','bar: Home, Tasks, Search, Attendance, Menu ('+items+')');
expect(await d.evaluate(()=>document.querySelector('#qbar [data-qb="overview"]').getAttribute('aria-current')==='page'),'the open page is marked');
expect(await d.evaluate(()=>{const n=document.querySelector('#qbar [data-qb="tasks"] .qb-n');return !!n&&/\d/.test(n.textContent)}),'Tasks shows its count');
await d.click('#qbar [data-qb="tasks"]');await d.waitForTimeout(500);
expect(await d.evaluate(()=>location.hash==='#tasks'&&document.querySelector('#qbar [data-qb="tasks"]').getAttribute('aria-current')==='page'),'tapping Tasks opens Tasks');
await d.click('#qbar [data-qb="menu"]');await d.waitForTimeout(500);
expect(await d.evaluate(()=>document.body.classList.contains('navopen')),'Menu opens the menu');
await d.evaluate(()=>document.body.classList.remove('navopen'));await d.waitForTimeout(400);
expect(await d.evaluate(()=>{const m=document.querySelector('main');const r=document.getElementById('qbar').getBoundingClientRect();return parseFloat(getComputedStyle(m).paddingBottom)>=r.height}),'the page leaves room for the bar');
await d.click('#qbar [data-qb="search"]');await d.waitForTimeout(500);
const si=await d.evaluate(()=>{const i=document.querySelector('#main input');return i&&i.id});
if(si){await d.focus('#'+si);await d.waitForTimeout(150);expect(!(await d.isVisible('#qbar')),'the bar hides while typing');
 await d.evaluate(()=>document.activeElement.blur());await d.waitForTimeout(200);expect(await d.isVisible('#qbar'),'and comes back after');}
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'no sideways scroll on the phone');
// swipe to close a side panel
await d.evaluate(()=>{openSheet('Swipe test','<p style="height:200px">Hello</p>',()=>true)});await d.waitForTimeout(500);
await d.evaluate(()=>{const s=document.querySelector('.sheet p');const mk=(type,x)=>{const t=new Touch({identifier:1,target:s,clientX:x,clientY:300});s.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:type==='touchend'?[]:[t],changedTouches:[t]}))};
 mk('touchstart',60);mk('touchmove',120);mk('touchmove',200);mk('touchend',220)});await d.waitForTimeout(400);
expect(await d.evaluate(()=>!document.querySelector('#overlay .sheet')),'swiping right closes a side panel');
await d.screenshot({path:OUT+'ux-phone-bar.png'});
// kiosk: no bar
await d.evaluate(()=>{location.hash='#kiosk'});await d.waitForTimeout(600);
expect(!(await d.isVisible('#qbar')),'no bar on the attendance kiosk');
await d.close();await b.close()})();
