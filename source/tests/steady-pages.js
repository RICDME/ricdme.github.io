const path=require('path'),fs=require('fs'),http=require('http');const ROOT=path.join(__dirname,'..','..'),P='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* No flicker (p121): the live page, signed in against a stand-in database with made-up records. After a refresh the
   fingerprint punches and the storage figure arrive late; only the punches card may change, everything else on the
   page must stay the very same elements, the page must not jump, the blocks are in their order before the first paint,
   the fonts come from this site, and a refresh opens at the place that was being read. Then, in the prototype: a redraw
   changes only what changed, keeps typing and open folds, and never keeps a drawing made by code. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
 const c0=await b.newContext({viewport:{width:1300,height:900}}),p0=await c0.newPage();p0.on('pageerror',e=>console.log('ERR',e.message));await p0.goto(P);await p0.waitForTimeout(2300);
 const {rows,nos}=await p0.evaluate(()=>{const A=DB.pgts.filter(p=>(CUR.get(p.id)||{}).active);A.forEach((p,i)=>p.bioNo=String(20+i));const e=DB.staff[0].email;DB.staff[0].email='t@example.org';const rows=dbRows().filter(r=>r.id!=='bioLocal');const out=JSON.parse(JSON.stringify(rows));DB.staff[0].email=e;return{rows:out,nos:A.map(p=>p.bioNo)}});
 rows.forEach(r=>{r.deleted=false;r.updated_at='2026-12-01T00:00:00.000Z'});

 /* ---------- the live page ---------- */
 const T={'.html':'text/html','.js':'application/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
 const srv=http.createServer((q,s)=>{let f=new URL(q.url,'http://x').pathname;if(f==='/')f='/index.html';
  if(f==='/config.js'||f==='/net.js'){s.setHeader('content-type',T['.js']);return s.end(f==='/net.js'?'window.DME_PROXY="";':'window.DME_SUPABASE={url:"https://test.supabase.co",anonKey:"test-anon"};')}
  const x=path.join(ROOT,path.normalize(f));if(/source/.test(f)||!fs.existsSync(x)||fs.statSync(x).isDirectory()){s.writeHead(404);return s.end()}
  s.writeHead(200,{'content-type':T[path.extname(x)]||'application/octet-stream','cache-control':'no-cache'});fs.createReadStream(x).pipe(s)});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://localhost:${srv.address().port}/index.html`;
 const ctx=await b.newContext({viewport:{width:1300,height:900},timezoneId:'Asia/Karachi'}),fonts=[];
 const J=(r,x,ms)=>new Promise(k=>setTimeout(k,ms)).then(()=>r.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(x)}).catch(()=>{}));
 await ctx.route('https://test.supabase.co/**',r=>{const u=new URL(r.request().url()),m=r.request().method(),w=u.pathname;if(m==='OPTIONS')return J(r,{},0);
  if(w.includes('/auth/v1/user'))return J(r,{id:'u1',email:'t@example.org',aud:'authenticated'},50);
  if(w.endsWith('/dme_staff')){const me={email:'t@example.org',name:'Test',role:'Admin',active:true,uid:'u1'};return J(r,/object/.test(r.request().headers().accept||'')?me:[me],80)}
  if(w.endsWith('/dme_records')){if(m!=='GET'||u.searchParams.get('updated_at'))return J(r,[],80);const f=+(u.searchParams.get('offset')||0),n=+(u.searchParams.get('limit')||1000);return J(r,rows.slice(f,f+n),200)}
  if(w.endsWith('/rpc/dme_bio_get')){const q=JSON.parse(r.request().postData()||'{}'),out=[];for(let d=new Date(q.p_from+'T00:00:00Z');d<=new Date(q.p_to+'T00:00:00Z')&&d<new Date();d=new Date(+d+864e5)){const D=d.toISOString().slice(0,10);if(d.getUTCDay())nos.forEach((n,i)=>{if((i+d.getUTCDate())%9)out.push({u:n,t:`${D}T07:${10+i%45}:00`})})}return J(r,{rows:out,users:[]},1500)}
  return J(r,{},80)});
 await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>{fonts.push(r.request().url());return r.fulfill({body:'',contentType:'text/css'})});
 const p=await ctx.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
 await p.addInitScript(()=>{const e=Math.floor(Date.now()/1000)+86400,h=x=>btoa(JSON.stringify(x)).replace(/=+$/,'');localStorage.setItem('sb-test-auth-token',JSON.stringify({access_token:h({alg:'HS256',typ:'JWT'})+'.'+h({sub:'u1',exp:e,email:'t@example.org',role:'authenticated'})+'.x',refresh_token:'r',expires_at:e,expires_in:86400,token_type:'bearer',user:{id:'u1',email:'t@example.org',aud:'authenticated'}}));
  if(!localStorage.getItem('ric-dme-prefs'))localStorage.setItem('ric-dme-prefs','{"theme":"dark"}');
  /* the first picture of the page: what the theme and the order of the blocks were */
  new MutationObserver((_,o)=>{const s=document.getElementById('splash');if(s){o.disconnect();requestAnimationFrame(()=>window.__theme=document.documentElement.dataset.theme)}}).observe(document,{childList:true,subtree:true});
  window.__order=null;const w=()=>{const m=document.getElementById('main');if(m&&m.children.length>4&&!window.__order){window.__order=[...m.children].map(c=>c.dataset.blk||'').filter(Boolean).join()}requestAnimationFrame(w)};requestAnimationFrame(w)});
 const ready=()=>p.waitForFunction(()=>typeof DB!=='undefined'&&DB&&DB.pgts&&document.querySelector('#main .dcharts'),null,{timeout:15000});
 await p.goto(U);await ready();await p.waitForTimeout(700);await p.reload();await ready();
 await p.waitForFunction(()=>!document.getElementById('splash'),null,{timeout:5000});
 expect(await p.evaluate(()=>__theme)==='dark','the device\'s light/dark choice applies from the start-up screen');
 expect(/upnext/.test(await p.evaluate(()=>__order)),'dashboard blocks are in their order in the first picture: '+await p.evaluate(()=>__order));
 expect(!!(await p.$('.dch[data-dch="bio"] .dch-wait')),'the attendance card waits for the punches with its rows already drawn');
 const h0=await p.evaluate(()=>{window.__m=[...document.querySelectorAll('#main *,#nav *,#userbox *')];window.__hs=[...document.querySelectorAll('#main>*,.dch')].map(c=>c.className+'='+c.offsetHeight);return document.getElementById('main').scrollHeight});
 await p.waitForFunction(()=>!document.querySelector('.dch-wait'),null,{timeout:8000});await p.waitForTimeout(100);
 const a=await p.evaluate(()=>{const gone=__m.filter(x=>!x.isConnected&&!(x.className&&/^(dch|ocard dch|skel)/.test(String(x.className))));return{gone:gone.map(x=>x.nodeName+'.'+x.className+':'+x.textContent.slice(0,40)).filter(s=>!/Loading punches|Saving…|changes saved/.test(s)),h:document.getElementById('main').scrollHeight,d:[...document.querySelectorAll('#main>*,.dch')].map(c=>c.className+'='+c.offsetHeight).map((x,i)=>x===__hs[i]?'':__hs[i]+' now '+x.split('=')[1]).filter(Boolean).join(', '),ok:/% present across/.test(document.querySelector('.dch[data-dch="bio"]').textContent)}});
 expect(a.ok,'the punches arrived and their card is filled in');
 expect(!a.gone.length,'nothing else on the page was replaced: '+a.gone.slice(0,5).join(' | '));
 expect(Math.abs(a.h-h0)<=24,`the page does not jump when they arrive (${h0} → ${a.h}${a.d?': '+a.d:''})`);
 await p.evaluate(()=>{window.__m=[...document.querySelectorAll('#main *,#nav *,#userbox *')]});await p.evaluate(()=>usageFetch(false));await p.waitForTimeout(200);
 expect(await p.evaluate(()=>__m.every(x=>x.isConnected)),'the storage figure arriving changes nothing on the page');
 expect(!fonts.some(u=>/Source|Plex/.test(u))&&await p.evaluate(()=>document.fonts.check('600 15px "Source Sans 3"')&&[...document.fonts].some(f=>/Source Sans 3/.test(f.family)&&f.status==='loaded')),'the app\'s fonts come from this site');
 await p.evaluate(()=>scrollTo(0,900));await p.waitForTimeout(150);await p.reload();await ready();await p.waitForFunction(()=>!document.getElementById('splash'));
 expect(Math.abs(await p.evaluate(()=>scrollY)-900)<40,'a refresh opens at the place being read');
 await ctx.close();srv.close();

 /* ---------- redraws in the prototype ---------- */
 const q=p0;await q.evaluate(()=>{location.hash='#tasks'});await q.waitForTimeout(700);
 const r1=await q.evaluate(async()=>{const m=document.getElementById('main'),rows=[...m.querySelectorAll('*')];const t=DB.tasks.find(x=>x.title);t.title='Changed by another person';STEADY.user=0;render();await new Promise(r=>setTimeout(r,30));return{kept:rows.filter(x=>x.isConnected).length/rows.length,txt:m.textContent.includes('Changed by another person')}});
 expect(r1.txt&&r1.kept>.8,`another person's change shows, the rest stays (${Math.round(r1.kept*100)}% of the page kept)`);
 const r2=await q.evaluate(async()=>{location.hash='#settings';await new Promise(r=>setTimeout(r,500));const i=document.querySelector('#main input[type=number]:not([disabled])')||document.querySelector('#main input:not([type=checkbox])');i.value='77';const c=document.createElement('canvas');STEADY.user=0;render();await new Promise(r=>setTimeout(r,30));const same=i.isConnected&&i.value==='77';
  STEADY.user=Date.now();render();await new Promise(r=>setTimeout(r,30));return{same,fresh:!i.isConnected}});
 expect(r2.same,'typing that is not saved yet stays through a redraw in the background');
 expect(r2.fresh,'after a tap, a box shows the saved value again, as before');
 const r3=await q.evaluate(()=>{const o=document.createElement('div'),n=document.createElement('div');o.innerHTML='<section><canvas></canvas></section>';n.innerHTML='<section><canvas></canvas></section>';return[stSame(o.firstChild,n.firstChild,true),stSame(Object.assign(document.createElement('p'),{textContent:'a'}),Object.assign(document.createElement('p'),{textContent:'a'}),true)]});
 expect(!r3[0]&&r3[1],'parts drawn by code are never kept, plain ones are');
 const r5=await q.evaluate(()=>{const mk=(L,v)=>{const d=document.createElement('div');d.innerHTML='<p><label>Section<select>'+L.map(x=>`<option value="${x}"${x===v?' selected':''}>${x}</option>`).join('')+'</select></label></p>';return d};const o=mk(['a','b','c'],'c'),n=mk(['a','b','new','c'],'c');stWalk([...o.children],[...n.children],false,0);return n.querySelector('select').value});
 expect(r5==='c','a dropdown whose list changed keeps its choice');
 const r4=await q.evaluate(async()=>{location.hash='#overview';await new Promise(r=>setTimeout(r,1800));const d=document.querySelector('#main details#checks');d.open=true;await new Promise(r=>setTimeout(r,30));STEADY.user=0;render();await new Promise(r=>setTimeout(r,30));return document.querySelector('#main details#checks').open});
 expect(r4,'an open fold stays open through a redraw in the background');
 expect(await q.evaluate(()=>{render();const m=document.getElementById('main');return !!m.querySelector(':scope>[data-blk]')&&!!m.querySelector('[data-act="dash-arrange"]')}),'the dashboard is finished as soon as it is drawn, not a moment later');
 await b.close()})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
