const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* A second fingerprint machine (p108; bridge 1.6, sql/25_bio_machines.sql): the machines table and chooser on the
   Fingerprint machine page, people and information per machine, requests carry the machine chosen, machine names,
   "not on the other machine yet", and the settings file with several machines. Prototype with made-up machines. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:900}});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,200))});await d.goto(U);await d.waitForTimeout(1200);
// one machine: the page is as before
await d.evaluate(()=>{const P=DB.pgts.filter(p=>p.reg==='Verified').slice(0,4);P.forEach((p,i)=>p.bioNo=String(11+i));DB.settings.bio=DB.settings.bio||{};
 DB.bioUsers=[{u:'1',n:'Test Staffer DMET',sn:'TEST-A'},...P.map((p,i)=>({u:String(11+i),n:'PGT '+(11+i),sn:'TEST-A'}))];DB.bioAdmins=['1'];DB.bioCmdLocal=[];DB.bioDevsLocal=[{sn:'TEST-A',seen:new Date().toISOString(),info:{dev:'10.0.0.5',ip:'10.0.0.5',version:'1.6'}}];persist()});
await d.click('nav a[href="#zk"]');await d.waitForTimeout(500);
expect(!(await d.$('#zk-devs'))&&!(await d.$('[data-zksn]')),'one machine: no machines table and no chooser');
// a second machine
await d.evaluate(()=>{DB.bioUsers.push({u:'1',n:'Test Staffer DMET',sn:'TEST-B'},{u:'11',n:'PGT 11',sn:'TEST-B'},{u:'70',n:'NEW CLERK',sn:'TEST-B'});
 DB.bioDevsLocal.push({sn:'TEST-B',seen:new Date(Date.now()-3600e3).toISOString(),info:{dev:'Ward block',ip:'10.0.0.6',version:'1.6',mirror:{at:'2026-12-16 09:00',added:3,fingers:8,admins:1,differ:['13']}}});persist();render()});
await d.waitForTimeout(300);
let t=await d.textContent('#zk-devs');
expect((await d.$$('#zk-devs tbody tr[data-zkdev]')).length===2&&/Ward block/.test(t)&&/Machine 1/.test(t)&&/TEST-B/.test(t),'two machines: the machines table, names from the settings file (else "Machine 1")');
expect(/Not heard from/.test(await d.textContent('tr[data-zkdev="TEST-B"]'))&&!/Not heard from/.test(await d.textContent('tr[data-zkdev="TEST-A"]')),'a machine not heard from for an hour is flagged');
expect(/3 people added, 8 fingerprints copied, 1 admin right/.test(await d.textContent('#zk-mirror'))&&/number 13/.test(await d.textContent('#zk-mirror')),'the last copying between the machines is shown');
let rows=await d.$$eval('#zk-users tbody tr[data-zkno]',r=>r.map(x=>x.dataset.zkno));
expect(rows.join()==='1,11,12,13,14','people on the machine chosen only (first machine): '+rows.join());
expect(/Machine 1/.test(await d.textContent('#zk-users h3, .panel h3'))||/The machine: Machine 1/.test(await d.textContent('main')),'the panel says which machine');
expect(/12, 13, 14/.test(await d.textContent('#zk-miss'))&&/not on Ward block yet/.test(await d.textContent('#zk-miss')),'numbers not on the other machine yet are listed');
await d.click('[data-zksn="TEST-B"]');await d.waitForTimeout(300);
rows=await d.$$eval('#zk-users tbody tr[data-zkno]',r=>r.map(x=>x.dataset.zkno));
expect(rows.join()==='1,11,70','choosing the second machine shows its people: '+rows.join());
expect(/The machine: Ward block/.test(await d.textContent('main')),'its name on the panel');
await d.click('[data-act="zk-req"][data-k="info"]');await d.waitForTimeout(400);
let L=await d.evaluate(()=>DB.bioCmdLocal.slice(-1)[0]);
expect(L.arg.sn==='TEST-B'&&L.result.serial==='TEST-B','machine information is asked of the machine chosen');
expect(/Machine information · Ward block/.test(await d.textContent('#zk-reqs')),'the request list says which machine');
await d.click('[data-zksn="TEST-A"]');await d.waitForTimeout(300);
expect(!/Ward block/.test(await d.textContent('#zk-info').catch(()=>''))||!(await d.$('#zk-info')),'the first machine does not show the second machine\'s information');
await d.click('tr[data-zkno="1"] [data-act="zk-admin"]').catch(()=>{});await d.waitForTimeout(200);
await d.evaluate(()=>zkAdd('admin',{no:'70',on:true}));await d.waitForTimeout(200);
L=await d.evaluate(()=>DB.bioCmdLocal.slice(-1)[0]);expect(L.kind==='admin'&&!L.arg.sn,'admin rights: no machine named (the office computer does it on every machine)');
await d.evaluate(()=>zkAdd('time'));L=await d.evaluate(()=>DB.bioCmdLocal.slice(-1)[0]);expect(L.kind==='time'&&L.arg.sn==='TEST-A','set the clock: on the machine chosen');
// rename
await d.click('tr[data-zkdev="TEST-A"] [data-act="zk-mname"]');await d.waitForTimeout(300);await d.fill('#sheetform [name="mn"]','DME&T office');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
expect(/DME&T office/.test(await d.textContent('#zk-devs'))&&await d.evaluate(()=>DB.settings.bio.mnames['TEST-A'])==='DME&T office','Admins rename a machine; saved in the settings');
// settings file with two machines
const f=await d.evaluate(()=>{const one=bkmFile('k','PC',{ip:'10.0.0.5',port:4370,minutes:5}),two=bkmFile('k','PC',{ip:'10.0.0.5',port:4370,minutes:5,devs:[{name:'Office',ip:'10.0.0.5',port:4370},{name:'Ward block',ip:'10.0.0.6',port:4371}]});return{one,two}});
expect(!f.one.devices&&f.one.device_ip==='10.0.0.5','one machine: the file is as before');
expect(f.two.devices.length===2&&f.two.devices[1].ip==='10.0.0.6'&&f.two.devices[1].port===4371&&f.two.device_ip==='10.0.0.5'&&f.two.sync_machines===true,'two machines: the file lists both (the first also as device_ip)');
await d.evaluate(()=>{UI.zkTab='computer';BIO.st={keys:[{id:5,label:'Office PC',created:new Date().toISOString(),seen:new Date().toISOString(),info:{ip:'10.0.0.5',version:'1.6'}}]};sheetBkm(5)});await d.waitForTimeout(300);
expect(!!(await d.$('#sheetform [name="dn0"]'))&&!!(await d.$('#sheetform [name="dip1"]'))&&!!(await d.$('#sheetform [name="dip2"]')),'the settings file sheet asks for this machine\'s name and up to two more machines');
await d.fill('#sheetform [name="dn0"]','DME&T office');await d.fill('#sheetform [name="dn1"]','Ward block');await d.fill('#sheetform [name="dip1"]','10.0.0.300.1');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
expect(!(await d.evaluate(()=>(DB.settings.bio.devs||{})['5'])),'a wrong IP address for the other machine is refused');
await d.fill('#sheetform [name="dip1"]','10.0.0.6');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
const dv=await d.evaluate(()=>DB.settings.bio.devs['5']);
expect(dv&&dv.length===2&&dv[0].name==='DME&T office'&&dv[0].ip==='10.0.0.5'&&dv[1].ip==='10.0.0.6'&&dv[1].name==='Ward block','the machines are kept for that office computer');
await d.evaluate(()=>{closeSheet();sheetBkm(5)});await d.waitForTimeout(300);
expect(await d.inputValue('#sheetform [name="dip1"]')==='10.0.0.6','opened again: the second machine is filled in');
await d.evaluate(()=>closeSheet());
// phone width
await d.setViewportSize({width:390,height:800});await d.evaluate(()=>{BIO.st=null;UI.zkTab='machine';location.hash='#zk';render()});await d.waitForTimeout(400);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),'phone: the page is not wider than the screen');
expect(errs.length===0,'no page errors');
await b.close()})();
