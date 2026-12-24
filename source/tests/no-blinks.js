const path=require('path');const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* No blinks (p123): pages and filters never start from an empty screen, nothing is blurred behind side panels, menu names
   stay readable while the pill passes, the computer menu slides, a tap outside a panel closes it only when nothing was
   typed, a swiped panel goes on from the finger, the phone bar stays while a panel is open, numbers count once a visit. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
 const open=async(o,opt={})=>{const c=await b.newContext({viewport:{width:1300,height:900},...o});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));if(opt.init)await p.addInitScript(opt.init);await p.goto(U);await p.waitForTimeout(2300);return p};
 /* the least solid any block of the page gets while f runs, read at every frame */
 const least=(p,f)=>p.evaluate(async src=>{let lo=1,go=true;const m=document.getElementById('main');const look=()=>{for(const e of [...m.children,...m.querySelectorAll('tbody')]){lo=Math.min(lo,+getComputedStyle(e).opacity)}};(0,eval)('('+src+')')();const t=performance.now();while(performance.now()-t<500){look();await new Promise(r=>requestAnimationFrame(r))}return lo},f.toString());
 const newTask=()=>document.querySelector('#main [data-act="t-new"]').click();
 {const p=await open();
  const a=await least(p,()=>{location.hash='#pgts'});expect(a>.5&&a<1,`another page arrives almost solid, never empty (least ${a.toFixed(2)})`);
  const c=await least(p,()=>{[...document.querySelectorAll('#main .chips .chip')].find(x=>/^At RIC/.test(x.textContent)).click()});expect(c>.5&&c<1,`a filter does not blink (least ${c.toFixed(2)})`);
  const n=await p.evaluate(async()=>{document.querySelector('#nav a[href="#tasks"]').click();await new Promise(r=>setTimeout(r,20));const a=document.querySelector('#nav a[aria-current]');return{t:getComputedStyle(a).color,z:getComputedStyle(a).zIndex,o:getComputedStyle(document.querySelector('#nav a[href="#overview"]')).zIndex,bg:getComputedStyle(document.body).color}});
  expect(n.t!=='rgb(255, 255, 255)'&&+n.o>+n.z,'the new name is dark until the pill is behind it, and the pill passes under the others');await p.waitForTimeout(600);
  expect(await p.evaluate(()=>getComputedStyle(document.querySelector('#nav a[aria-current]')).color)==='rgb(255, 255, 255)','then white on the pill');
  await p.evaluate(()=>{location.hash='#overview'});await p.waitForTimeout(60);
  expect(await p.evaluate(()=>!document.querySelector('#main .cu')),'numbers do not count again when the dashboard is opened a second time');await p.waitForTimeout(400);
  /* the menu on a computer */
  const s=await p.evaluate(async()=>{const nav=document.querySelector('.sidenav'),m=document.getElementById('main'),w=()=>new Promise(r=>setTimeout(r,60)),x=e=>Math.round(e.getBoundingClientRect().left),was=x(m);document.querySelector('[data-act="navtoggle"]').click();const first=x(m);await w();const mid={n:x(nav),d:getComputedStyle(nav).display};await new Promise(r=>setTimeout(r,500));const end={d:getComputedStyle(nav).display,c:document.body.className,st:document.body.getAttribute('style'),m:x(m)};document.querySelector('[data-act="navtoggle"]').click();await w();const back={n:x(nav)};await new Promise(r=>setTimeout(r,500));return{was,first,mid,end,back,fin:{n:x(nav),m:x(m)}}});
  expect(Math.abs(s.first-s.was)<=2&&s.mid.d==='block'&&s.mid.n<0,`the menu slides away and the page goes with it (page ${s.was} → ${s.first}, menu at ${s.mid.n})`);
  expect(s.end.d==='none'&&/navcollapsed/.test(s.end.c)&&!/nav-leaving/.test(s.end.c)&&!s.end.st,'then it is gone, nothing left behind');
  expect(s.back.n<0&&s.fin.n===0&&s.fin.m===s.was,'and slides back to where it was');
  /* side panels */
  const blur=await p.evaluate(async()=>{document.querySelector('#main [data-act="t-new"]').click();return[...document.querySelectorAll('*')].filter(e=>{const v=getComputedStyle(e).backdropFilter;return v&&v!=='none'}).length});
  expect(blur===0,'nothing is blurred behind a side panel');await p.waitForTimeout(500);
  await p.mouse.click(300,500);await p.waitForTimeout(50);expect(await p.evaluate(()=>!document.querySelector('.sheet')),'a tap outside closes a panel with nothing typed');
  await p.waitForTimeout(400);await p.evaluate(newTask);await p.waitForTimeout(500);await p.keyboard.type('Call the MS');await p.mouse.click(300,500);await p.waitForTimeout(100);
  expect(await p.evaluate(()=>{const s=document.querySelector('.sheet');return !!s&&[...s.querySelectorAll('input')].some(i=>i.value==='Call the MS')&&/Not saved yet/.test(document.querySelector('.toast').textContent)}),'with something typed it stays, and says so');
  await p.click('.sheet header [data-act="close"]');await p.waitForTimeout(400);
  /* more of the look */
  await p.evaluate(()=>{location.hash='#tasks'});await p.waitForTimeout(400);
  expect(await p.evaluate(()=>document.querySelectorAll('#main>.head .hd-ic svg').length===1&&document.querySelector('#main>.head h2').textContent==='Tasks'),'the menu icon stands beside the heading, whose words are the same');
  await p.evaluate(()=>render());expect(await p.evaluate(()=>document.querySelectorAll('#main .hd-ic').length===1),'once, also after a redraw');
  /* a fold */
  const f=await p.evaluate(async()=>{const d=document.createElement('details');d.innerHTML='<summary>x</summary><div style="height:200px">y</div>';document.getElementById('main').append(d);await new Promise(r=>setTimeout(r,60));const h0=d.offsetHeight;d.open=true;await new Promise(r=>setTimeout(r,90));const h1=d.offsetHeight;await new Promise(r=>setTimeout(r,450));return{h0,h1,h2:d.offsetHeight,has:CSS.supports('selector(::details-content)')}});
  expect(!f.has||(f.h1>f.h0&&f.h1<f.h2),`a fold opens gradually (${f.h0} → ${f.h1} → ${f.h2})`);
  await p.evaluate(()=>{localStorage.setItem('ric-dme-motion','off');fxApply()});
  const q=await p.evaluate(async()=>{document.querySelector('[data-act="navtoggle"]').click();return{d:getComputedStyle(document.querySelector('.sidenav')).display,l:document.body.classList.contains('nav-leaving')}});
  expect(q.d==='none'&&!q.l,'Animations off: the menu goes at once');await p.context().close()}
 {const p=await open({viewport:{width:390,height:844},hasTouch:true},{init:()=>{const m=window.matchMedia.bind(window);window.matchMedia=q=>q==='(pointer:coarse)'?{matches:true,addEventListener(){},addListener(){}}:q==='(any-pointer:fine)'?{matches:false,addEventListener(){},addListener(){}}:m(q)}});
  await p.evaluate(newTask);await p.waitForTimeout(500);
  expect(await p.evaluate(()=>document.activeElement===document.querySelector('.sheet')),'phone: the keyboard does not jump up with the panel');
  await p.focus('.sheet input');expect(await p.evaluate(()=>getComputedStyle(document.getElementById('qbar')).display!=='none'),'the bar at the bottom stays behind the panel');
  const s=await p.evaluate(async()=>{const s=document.querySelector('.sheet'),T=x=>new Touch({identifier:1,target:s,clientX:x,clientY:300}),ev=(n,x)=>s.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:n==='touchend'?[]:[T(x)],changedTouches:[T(x)]}));ev('touchstart',60);for(const x of [70,90,120,150,190,230]){ev('touchmove',x);await new Promise(r=>setTimeout(r,12))}const at=s.style.transform;const kf=[];const an=Element.prototype.animate;Element.prototype.animate=function(k){kf.push(k&&k[0]&&k[0].transform);return an.apply(this,arguments)};ev('touchend',230);await new Promise(r=>setTimeout(r,60));Element.prototype.animate=an;return{at,kf,gone:!document.querySelector('.sheet'),rest:FX_LEAVE.sheet[0][0].transform}});
  expect(s.gone&&/translateX\(\d/.test(s.at)&&s.kf.includes(s.at)&&s.rest==='none',`a swiped panel goes on from the finger (${s.at})`);
  await p.context().close()}
 await b.close()})();
