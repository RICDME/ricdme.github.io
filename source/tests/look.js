const path=require('path');const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* The look (p122): the welcome panel, icons on the tiles, initials beside names (drawings only: the words on the page
   stay the same), the menu pill that glides, bars that grow, nothing moving with Animations off, readable text on the
   maroon parts in light and dark, plain printing, nothing wider than a phone. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
 for(const cs of ['light','dark']){const p=await b.newPage({viewport:{width:1300,height:900},colorScheme:cs});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(U);await p.waitForTimeout(2400);
  const o=await p.evaluate(()=>{const h=document.querySelector('#main>.head.hero');return{h2:h&&h.querySelector('h2').textContent,hi:h&&h.querySelector('.hero-hi').textContent,p:h&&h.querySelector('p').textContent,ic:document.querySelectorAll('#main a.kpi .ki svg').length,svgText:[...document.querySelectorAll('#main .kpi .ki')].every(x=>!x.textContent.trim()),margin:getComputedStyle(document.body).marginTop}});
  expect(o.h2==='Dashboard'&&/^Good (morning|afternoon|evening|night), \S/.test(o.hi)&&!/Dr\./.test(o.p),`${cs}: welcome panel "${o.hi}", date line without the name twice`);
  expect(o.ic>5&&o.svgText&&o.margin==='0px',`${cs}: icons on ${o.ic} tiles, page edge to edge`);
  /* contrast: white on the lightest part of the maroon */
  const c=await p.evaluate(()=>{const L=h=>{const v=h.trim().replace('#','').match(/../g).map(x=>{const n=parseInt(x,16)/255;return n<=.03928?n/12.92:((n+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]},s=getComputedStyle(document.documentElement);return['--hero1','--pill1'].map(k=>1.05/(L(s.getPropertyValue(k))+.05))});
  expect(c.every(x=>x>=4.5),`${cs}: white text on the maroon is readable (${c.map(x=>x.toFixed(1)).join(', ')} to 1)`);
  if(cs==='light'){
   const g=await p.evaluate(async()=>{document.querySelector('#nav a[href="#pgts"]').click();await new Promise(r=>setTimeout(r,60));const A=document.getAnimations().filter(a=>a.effect&&a.effect.pseudoElement==='::before');return{n:A.length,cur:document.querySelector('#nav a[aria-current]').getAttribute('href')}});
   expect(g.n===1&&g.cur==='#pgts','the menu pill glides to the page that was opened');await p.waitForTimeout(600);
   const n=await p.evaluate(()=>{const x=document.querySelector('#main td .pn');return{ini:x.dataset.ini,t:x.textContent,cls:x.className,b:getComputedStyle(x,'::before').content}});
   expect(/^[A-Z]{1,2}$/.test(n.ini)&&!n.t.startsWith(n.ini+' ')&&/^Dr\./.test(n.t)&&n.b.includes(n.ini),`initials "${n.ini}" drawn beside ${n.t}, the name itself unchanged`);
   expect(await p.evaluate(()=>['Prof. Dr. Rabia Khan','Dr. Ali','Assoc. Prof. Dr. Saad Bin Omar',''].map(lkIni).join())==='RK,A,SO,','initials leave titles out');
   const t=await p.evaluate(async()=>{const b=[...document.querySelectorAll('#main .chips .chip')].find(x=>/^At RIC/.test(x.textContent));b.click();await new Promise(r=>setTimeout(r,40));return document.getAnimations().filter(a=>a.constructor===Animation&&document.getElementById('main').contains(a.effect.target)).length});
   expect(t>0,'tapping a filter fades the list in');
   await p.emulateMedia({media:'print'});await p.evaluate(()=>location.hash='#overview');await p.waitForTimeout(500);
   expect(await p.evaluate(()=>getComputedStyle(document.querySelector('.hero')).backgroundImage==='none'&&getComputedStyle(document.querySelector('.hero-ecg')).display==='none'),'printing is plain');await p.emulateMedia({media:'screen'});
   const off=await p.evaluate(async()=>{localStorage.setItem('ric-dme-motion','off');fxApply();document.querySelector('#nav a[href="#tasks"]').click();await new Promise(r=>setTimeout(r,60));return document.getAnimations().filter(a=>a.constructor===Animation).length});
   expect(off===0,'nothing moves with Animations off')}
  await p.close()}
 const m=await b.newPage({viewport:{width:390,height:844}});m.on('pageerror',e=>console.log('ERR',e.message));await m.goto(U);await m.waitForTimeout(2300);
 const w=[];for(const h of ['overview','pgt','tasks','bio','settings','faculty']){await m.evaluate(h=>location.hash='#'+(h==='pgt'?'pgt-'+DB.pgts.find(p=>(CUR.get(p.id)||{}).active).id:h),h);await m.waitForTimeout(500);const x=await m.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(x>0)w.push(h+' +'+x)}
 expect(!w.length,'nothing wider than the phone '+w.join(', '));
 const pr=await m.evaluate(async()=>{location.hash='#pgt-'+DB.pgts.find(p=>(CUR.get(p.id)||{}).active).id;await new Promise(r=>setTimeout(r,500));const a=document.querySelector('.prof>.avatar').getBoundingClientRect(),h=document.querySelector('.prof h2').getBoundingClientRect();return h.left>a.right&&h.top<a.bottom});
 expect(pr,'phone: the photograph and the name are side by side on a profile');
 const q=await m.evaluate(()=>{const r=document.getElementById('qbar').getBoundingClientRect();return[r.left,innerHeight-r.bottom]});expect(q[0]>=8&&q[1]>=6,'phone: the bar floats above the edge');
 await b.close()})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
