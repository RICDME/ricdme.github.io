const path=require('path'),fs=require('fs'),http=require('http'),{execFileSync}=require('child_process');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* View-only link for the Medical Superintendent (p126, sql/28_ms_link.sql):
   A) in the app: an Admin makes the link (copy, WhatsApp, switch off); the MS's page shows the same figures as the
      office's Day, Week, Month, Trends and daily report, with no links, menu or editing;
   B) with PGURL: only Admins make links; the link gives only the fields the pages need (no CNIC, email, reasons); a
      wrong or switched-off link gives nothing; the live page opens without signing in, shows the office's figures,
      picks up a new punch by itself and stops when the link is switched off. The database part uses its own database.
   Made-up machine numbers and punches. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
const R={'supabase-js@2.117.3/dist/umd/supabase.js':'@supabase/supabase-js/dist/umd/supabase.js','qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
const mk=async o=>{const c=await b.newContext(o);for(const[k,v] of Object.entries(R))await c.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));await c.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));return c};
const ctx=await mk({viewport:{width:1366,height:900}});const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,300))});
await d.goto(U);await d.waitForTimeout(1200);
/* the 40 days up to today; two departments with numbers; A absent and late now and then, one on leave, one post-call */
const S=await d.evaluate(()=>{const y=iso(TODAY);DB.settings.bio={off:[],mc:{start:'00:00',grace:600},brd:{},people:[{id:'x',no:'5',name:'Staff Madeup'}]};DB.settings.bioHol=[];DB.settings.hols=[{id:'h',name:'Made-up day',from:bioAdd(y,-12),to:bioAdd(y,-12)}];
 const by={};surPop().filter(p=>!bioWhy(p,bioAdd(y,-1))).forEach(p=>(by[p.spec]=by[p.spec]||[]).push(p));const sp=Object.keys(by).filter(s=>by[s].length>=3).slice(0,2);
 DB.pgts.forEach(p=>{p.bioNo=''});DB.bioLocal=[];DB.bioex=[];DB.bioduty=[];DB.biorev=[];const P_=sp.flatMap(s=>by[s].slice(0,5));
 P_.forEach((p,i)=>{p.bioNo=String(801+i);p.cnic='37405-9999999-9';p.email='secret@example.org';p.mobile='0300555010'+i;DB.leaves=DB.leaves.filter(l=>l.pid!==p.id);
  for(let n=40;n>=1;n--){const D=bioAdd(y,-n);if((i+n)%6===0)continue;DB.bioLocal.push({u:p.bioNo,t:D+' '+((i+n)%5===0?'11:20':'07:5'+i%10)+':00'})}});
 const lv=P_[1],pc=P_[2],ex=P_[3];DB.leaves.push({id:'LVMS',pid:lv.id,type:'Casual',start:bioAdd(y,-3),end:bioAdd(y,2),reason:'A private reason'});
 const D=bioAdd(y,-1);DB.bioLocal=DB.bioLocal.filter(r=>!(r.u===pc.bioNo&&r.t.startsWith(D))&&!(r.u===ex.bioNo&&r.t.startsWith(bioAdd(y,-2))));
 bdSet(pc.id,D,'pc','Post-call day off',{src:'rev',rev:'r1',note:'A private note'});DB.bioex.push({id:'EXMS',pid:ex.id,date:bioAdd(y,-2),why:'Forgot to punch'});
 DB.settings.bio.brd={from:bioAdd(y,-5),specs:[sp[0]]};DB.settings.secret='never';BIO.key='';persist();recompute();return{y,D,sp,n:P_.map(p=>p.name),ids:P_.map(p=>p.id),lv:lv.name}});
const flat=s=>String(s||'').replace(/\s+/g,' ').trim();
/* the office's own figures */
const office=await d.evaluate(async S=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),o={},tx=q=>{const e0=document.querySelector(q),e=e0&&e0.cloneNode(true);if(e)e.querySelectorAll('td.mn-td').forEach(x=>x.remove());/* without the office's own buttons */return e?e.textContent.replace(/\s+/g,' ').trim():''};const T=async(k,v,q)=>{location.hash='#bio';UI.bioView=v;UI.bioSp='';UI.bioQ='';UI.bioWh='';render();await w(600);render();await w(250);o[k]=tx(q)};
 UI.bioD=S.D;await T('day','day','main .tblwrap table');await T('io','io','#io-tbl');await T('month','month','main .tblwrap table');UI.trF=bioAdd(S.y,-20);UI.trT=S.D;UI.trAll=false;await T('trend','trend','#tr-tbl');o.dep=tx('#tr-dep');
 UI.brD=S.D;bioHave(...brdRange());await w(300);const div=document.createElement('div');div.innerHTML=brdAll(()=>dmsBlock(S.D,mcGroups(S.D,S.D),xsMonth(S.D,S.D),false));o.rep=div.textContent.replace(/\s+/g,' ').trim();return o},S);
expect(/Absent/.test(office.day)&&office.trend.length>200&&office.rep.length>200,'the office pages have figures to compare');

/* ---------- A) the sheet and the page in the app ---------- */
await d.evaluate(()=>{location.hash='#bio';UI.bioView='day';render()});await d.waitForTimeout(500);
await d.click('main .head details.more-acts summary');await d.click('.more-pop [data-act="ms-links"]');await d.waitForTimeout(400);
expect(/view-only/i.test(await d.textContent('.sheet'))&&/No link yet/.test(await d.textContent('#ms-box')),'"Link for the MS" opens, no link yet');
await d.click('[data-act="ms-new"]');await d.waitForTimeout(400);
expect(await d.$$eval('#ms-box .ms-lk',x=>x.length)===1&&/not opened yet/.test(await d.textContent('#ms-box .ms-lk')),'the link is made and listed');
const wa=decodeURIComponent(await d.getAttribute('#ms-box a[href^="https://wa.me/"]','href'));expect(/dme\.ric\.example\/attendance\/[0-9a-f]{48,}/.test(wa)&&/do not forward/.test(wa),'WhatsApp message with the link');
await d.screenshot({path:OUT+'ms-link-sheet.png'});
await d.click('[data-act="ms-del"]');expect(/Tap again/.test(await d.textContent('[data-act="ms-del"]')),'switching off asks once more');await d.click('[data-act="ms-del"]');await d.waitForTimeout(300);
expect(await d.$$eval('#ms-box .ms-lk',x=>x.length)===0,'the link is switched off');
await d.evaluate(()=>closeSheet());
await d.evaluate(()=>{const i=DB.staff.findIndex(s=>s.role!=='Admin');window.__me=ME;if(i<0)DB.staff.push({name:'Ed Madeup',role:'Editor',sections:['pgts']});ME=DB.staff.find(s=>s.role!=='Admin').name;render()});await d.waitForTimeout(300);
expect(!(await d.$('[data-act="ms-links"]')),'only Admins see "Link for the MS"');await d.evaluate(()=>{ME=window.__me;render()});
const check=async(p,who)=>{const cur=async(tab,q)=>{await p.click(`.att-tabs [data-mstab="${tab}"]`);await p.waitForTimeout(700);return p.evaluate(q=>{const e=document.querySelector(q);return e?e.textContent.replace(/\s+/g,' ').trim():''},q)};
 await p.evaluate(S=>{UI.brD=S.D;UI.bioD=S.D;UI.trF=bioAdd(S.y,-20);UI.trT=S.D;UI.trAll=false},S);
 const rep=await cur('report','#ms-rep #dms');expect(rep===office.rep,who+': the daily report is the same as the office\'s'+(rep===office.rep?'':'\n   '+rep.slice(0,400)+'\n   '+office.rep.slice(0,400)));
 expect(await p.$('#ms-now')!==null&&/Today so far/.test(await p.textContent('#ms-now')),who+': today so far');
 expect(/Not final yet/.test(await p.textContent('#ms-rep'))===await p.evaluate(D=>brdSpecs().some(s=>brdPending(s,D)),S.D),who+': says when the review is not finished');
 for(const[k,q]of[['day','main .tblwrap table'],['io','#io-tbl'],['month','main .tblwrap table'],['trend','#tr-tbl']]){const t=await cur(k,q);const n=x=>x.replace(/\s+/g,''),same=n(t)===n(office[k]);expect(same&&t.length>100,who+': '+k+' is the same as the office\'s'+(same?'':'\n   '+t.slice(0,500)+'\n   '+office[k].slice(0,500)))}
 expect(await p.evaluate(()=>document.querySelector('#tr-dep').textContent.replace(/\s+/g,' ').trim())===office.dep,who+': trends by department the same');
 const L=await p.evaluate(()=>({a:document.querySelectorAll('main a').length,nav:getComputedStyle(document.querySelector('.sidenav')).display,q:getComputedStyle(document.querySelector('#topq')).display,bar:!!document.querySelector('#qbar'),bell:[...document.querySelectorAll('.bellbtn')].filter(x=>x.offsetParent).length,v:isViewer()}));
 expect(L.a===0&&L.nav==='none'&&L.q==='none'&&!L.bar&&!L.bell&&L.v,who+': no links, menu, search or bell; view only '+JSON.stringify(L));
 const dep=S.sp[1];await p.click(`.att-tabs [data-mstab="report"]`);await p.waitForTimeout(400);await p.click(`[data-biosp="${dep}"]`);await p.waitForTimeout(400);
 const one=flat(await p.textContent('#ms-rep #dms-sum'));expect(one.includes(dep)&&!one.includes(S.sp[0]),who+': one department');await p.click('[data-biosp=""]');await p.waitForTimeout(300);
 await p.evaluate(()=>{location.hash='#pgts'});await p.waitForTimeout(400);expect(await p.$('#ms-rep')!==null,who+': no other page can be opened');await p.click('.ric-logo');await p.waitForTimeout(200);expect(await p.$('#ms-rep')!==null,who+': the logo goes nowhere')};
const rows=await d.evaluate(()=>msLocal(DB));
await d.evaluate(()=>{const L=DB.bioLocal,db=DB;window.__rows=msLocal(db);msStart({rows:window.__rows,label:'Medical Superintendent',stamp:'1',machine:{seen:new Date().toISOString()}});DB.bioLocal=L;BIO.key='';render()});await d.waitForTimeout(600);
await check(d,'in the app');
const pr=await d.evaluate(D=>{let out='';const o=window.open;window.open=()=>({document:{write:h=>{out+=h},close:()=>{}}});try{UI.brD=D;UI.bioSp='';DB.biorev.push({id:'q',v:4,spec:brdSpecs()[0],from:D,to:D,applied:{at:new Date().toISOString(),by:'x'}});render();document.querySelector('[data-act="brd-print"]').click()}finally{window.open=o}return out},S.D);
expect(/PGT daily attendance/.test(pr)&&/Department summary/.test(pr),'the daily report can be printed once final');
await d.setViewportSize({width:390,height:800});
for(const t of['report','day','io','month','trend']){await d.click(`.att-tabs [data-mstab="${t}"]`);await d.waitForTimeout(500);const w=await d.evaluate(()=>document.documentElement.scrollWidth);expect(w<=391,`phone: ${t} fits the screen (${w})`);await d.screenshot({path:OUT+`ms-link-phone-${t}.png`})}
expect(!errs.length,'no page errors');

/* ---------- B) the database and the live page ---------- */
const PG0=process.env.PGURL;if(!PG0){console.log('database part skipped: set PGURL');await b.close();return}
const run=(u,q)=>execFileSync('psql',[u,'-q','-t','-A','-v','ON_ERROR_STOP=1','-f','-'],{encoding:'utf8',input:q,maxBuffer:1e8}).trim();
const PG=PG0.replace(/\/[^/?]+(\?|$)/,'/dme_ms_test$1');run(PG0,'drop database if exists dme_ms_test;');run(PG0,'create database dme_ms_test;');
const root=path.join(__dirname,'..','..');
/* the roles of pg-stubs are shared by every database on the server */
run(PG,fs.readFileSync(path.join(__dirname,'pg-stubs.sql'),'utf8').replace(/^create role .*$/m,''));execFileSync('psql',[PG,'-q','-v','ON_ERROR_STOP=1','-f',path.join(__dirname,'..','sql','02_pilot_setup.sql')],{stdio:'ignore'});
const sql=q=>run(PG,q+';'),J=q=>JSON.parse(sql(q).split('\n').filter(Boolean).pop());
execFileSync('psql',[PG,'-q','-v','ON_ERROR_STOP=1','-f',path.join(__dirname,'..','sql','28_ms_link.sql')],{stdio:'ignore'});
expect(true,'28 can be run twice');
/* the office's full records (with what must never leave the database) */
const d2=await ctx.newPage();await d2.goto(U);await d2.waitForTimeout(1000);
const full=await d2.evaluate(()=>({rows:dbRows().filter(r=>['pgts','faculty','status','rots','trots','sups','leaves','bioduty','bioex','biorev'].includes(r.coll)||r.coll==='meta'&&['settings','specs','sites','staff'].includes(r.id)),punch:DB.bioLocal}));await d2.close();
sql('delete from dme_records where true;insert into dme_records(coll,id,ord,data) select x->>\'coll\',x->>\'id\',(x->>\'ord\')::numeric,x->\'data\' from jsonb_array_elements($q$'+JSON.stringify(full.rows)+'$q$::jsonb) x on conflict (coll,id) do update set data=excluded.data');
sql('insert into dme_bio_punch(sn,uid,ts) select \'T1\',x->>\'u\',(x->>\'t\')::timestamp from jsonb_array_elements($q$'+JSON.stringify([...full.punch,{u:'5',t:S.D+' 08:00:00'}])+'$q$::jsonb) x on conflict do nothing');
const adm='22222222-2222-2222-2222-222222222222',ed='33333333-3333-3333-3333-333333333333';
sql(`insert into dme_staff(email,name,role,active,uid) values('ms-admin@example.org','Test Admin','Admin',true,'${adm}'),('ms-ed@example.org','Test Editor','Editor',true,'${ed}') on conflict(email) do update set role=excluded.role,active=true,uid=excluded.uid`);
const as=(e,u)=>`set role authenticated;set request.jwt.claims='{"email":"${e}"}';set request.jwt.claim.sub='${u}';`,A=as('ms-admin@example.org',adm),E=as('ms-ed@example.org',ed),X='set role anon;';
const no=q=>{try{sql(q);return false}catch(e){return /permission denied/.test(String(e.stderr||e.message))}};
expect(J(E+"select dme_ms_link_new('x')").error==='not_admin'&&J(E+'select dme_ms_links()').error==='not_admin'&&J(E+'select dme_ms_link_del(1)').error==='not_admin','only Admins make, see or switch off links');
expect(no(X+"select dme_ms_link_new('x')")&&no(X+'select dme_ms_links()')&&no(X+'select * from dme_ms_link')&&no(A+'select * from dme_ms_link'),'the public cannot make or list links; nobody reads the table itself');
const K=J(A+"select dme_ms_link_new('Medical Superintendent')");expect(K.ok&&/^[0-9a-f]{64}$/.test(K.key),'an Admin makes a link');
const wrong='0'.repeat(64);expect(J(X+`select dme_ms_get('${wrong}')`).error==='not_found'&&J(X+"select dme_ms_get('')").error==='not_found'&&J(X+'select dme_ms_get(null)').error==='not_found'&&J(X+`select dme_ms_punch('${wrong}','${S.D}','${S.D}')`).error==='not_found','a wrong key gives nothing');
const G=J(X+`select dme_ms_get('${K.key}')`),raw=JSON.stringify(G);
expect(G.ok&&raw.includes(S.n[0]),'the link gives the records');
expect(!/37405-9999999-9|secret@example|private reason|private note|"secret"|Staff Madeup|"cnic"|"email"|"father"|"staff"/.test(raw),'no CNIC, email, leave reason, note, team or other setting in it');
const norm=r=>JSON.stringify(r.map(x=>[x.coll,x.id,x.data]).sort((a,b)=>a[0]+a[1]<b[0]+b[1]?-1:1),(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((o,q)=>(o[q]=v[q],o),{}):v);
expect(norm(G.rows)===norm(rows),'the database and the app trim the records in the same way');
expect(J(X+`select dme_ms_get('${K.key}','${G.stamp}')`).same===true,'nothing changed: only a short answer');
const Pn=J(X+`select dme_ms_punch('${K.key}','${S.D}','${S.D}')`);expect(Pn.rows.length>0&&!Pn.rows.some(r=>r.u==='5'),'punches of the PGTs only, not of staff');
expect(J(X+`select dme_ms_punch('${K.key}','2026-01-01','2026-12-01')`).error==='range','at most 62 days at a time');
let L=J(A+'select dme_ms_links()').links;expect(L.length===1&&L[0].seen&&L[0].opens===1,'the office sees when it was opened ('+(L[0]||{}).opens+')');

/* the live page */
const site=OUT+'site-ms/';fs.mkdirSync(site,{recursive:true});for(const f of fs.readdirSync(root).filter(f=>/\.(html|js|woff2|png|webmanifest)$/.test(f)))fs.copyFileSync(path.join(root,f),site+f);fs.copyFileSync(path.join(__dirname,'..','dist','index.html'),site+'index.html');
fs.writeFileSync(site+'config.js','window.DME_SUPABASE={url:"https://test.supabase.co",anonKey:"test-anon"};');fs.writeFileSync(site+'net.js','window.DME_PROXY="";');
const srv=http.createServer((q,s)=>{const f=site+(decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/,'')||'index.html');if(!fs.existsSync(f)){s.statusCode=404;return s.end()}s.setHeader('content-type',f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html':'application/octet-stream');s.end(fs.readFileSync(f))});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const port=srv.address().port;
const c2=await mk({viewport:{width:1366,height:900},serviceWorkers:'block'}),asked=[];
await c2.route('https://test.supabase.co/**',r=>{const H={'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};if(r.request().method()==='OPTIONS')return r.fulfill({status:200,headers:H});
 const fn=new URL(r.request().url()).pathname.replace('/rest/v1/rpc/',''),q=JSON.parse(r.request().postData()||'{}'),v=x=>x==null?'null':"'"+String(x).replace(/'/g,"''")+"'";asked.push(fn);
 if(fn==='dme_ms_get')return r.fulfill({status:200,headers:H,body:sql(X+`select dme_ms_get(${v(q.p_key)},${v(q.p_since)})`)});if(fn==='dme_ms_punch')return r.fulfill({status:200,headers:H,body:sql(X+`select dme_ms_punch(${v(q.p_key)},${v(q.p_from)},${v(q.p_to)})`)});
 return r.fulfill({status:404,headers:H,body:'{"message":"not here"}'})});
const p=await c2.newPage();p.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,300))});
await p.goto(`http://127.0.0.1:${port}/index.html?ms=${K.key}`);await p.waitForSelector('#ms-rep',{timeout:15000});await p.waitForTimeout(1500);
expect(/Live · updated/.test(await p.textContent('#ms-live'))&&!(await p.$('#loginf')),'the live link opens without signing in');
expect(!(await p.$('link[rel="manifest"]')),'a shortcut on the home screen keeps the link');
await check(p,'live link');
await p.screenshot({path:OUT+'ms-link-live.png'});
/* a new punch today and a changed record arrive by themselves */
await p.click('.att-tabs [data-mstab="day"]');await p.evaluate(()=>{UI.bioD=iso(TODAY);render()});await p.waitForTimeout(700);
const row=n=>p.evaluate(n=>{const r=[...document.querySelectorAll('main tbody tr')].find(r=>r.textContent.includes(n));return r?r.textContent.replace(/\s+/g,' '):''},n);
expect(!/06:01/.test(await row(S.n[0])),'not punched yet today');
sql(`insert into dme_bio_punch(sn,uid,ts) values('T1','801','${S.y} 06:01:00')`);await p.evaluate(()=>{MSV.at=0;return msTick()});await p.waitForTimeout(500);
expect(/06:01/.test(await row(S.n[0])),'a new punch shows by itself');
sql(`insert into dme_records(coll,id,ord,data) values('leaves','LVNEW',9,'${JSON.stringify({id:'LVNEW',pid:S.ids[4],type:'Casual',start:S.y,end:S.y})}'::jsonb)`);await p.evaluate(()=>{MSV.at=0;return msTick()});await p.waitForTimeout(500);
expect(/[Ll]eave/.test(await row(S.n[4])),'a leave entered in the office shows by itself');
/* the page left open past midnight, and over a weekly off day */
await p.evaluate(()=>{const y=iso(TODAY);MSV.day=bioAdd(y,-1);MSV.last=UI.brD=bioAdd(y,-2);UI.bioD=bioAdd(y,-1);MSV.at=0;return msTick()});await p.waitForTimeout(300);
expect(await p.evaluate(()=>UI.bioD===iso(TODAY)&&UI.brD===msLastDay()),'left open past midnight: moves on to the new day');
expect(await p.evaluate(()=>{const o=DB.settings.bio.off,y=bioAdd(iso(TODAY),-1);DB.settings.bio.off=[P(y).getDay()];const r=msLastDay()===bioAdd(y,-1);DB.settings.bio.off=o;return r}),'the report opens on the last working day, not on a weekly off day');
expect(asked.every(f=>/^dme_ms_(get|punch)$/.test(f)),'nothing else is asked of the database: '+[...new Set(asked)].join(', '));
expect(J(A+`select dme_ms_link_del(${K.id})`).ok,'an Admin switches the link off');await p.evaluate(()=>{MSV.at=0;return msTick()});await p.waitForTimeout(400);
expect(await p.$('#ms-off')!==null&&!(await p.textContent('main')).includes(S.n[0]),'an open page stops at once');
await p.reload();await p.waitForSelector('#ms-off',{timeout:15000});expect(/not working/.test(await p.textContent('main')),'the link says it is not working');
expect(!errs.length,'no page errors on the live page');
srv.close();await b.close();run(PG0,'drop database if exists dme_ms_test;')})();
