const path=require('path'),fs=require('fs');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* CPC roster (p106): the committee; planning places every PGT in their own final year, before completion, on the last
   Saturday (an extra CPC when needed); a CPC changed by hand stays when planning again; the case goes to the committee
   (proceedings pending cannot be approved); invitations and requests on the WhatsApp page; invitation card; presented
   shows on the PGT profile; not held puts the PGT back; dashboard; Excel; viewer; phone width. Made-up data only. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));d.on('dialog',x=>x.accept());
await d.goto(U);await d.waitForTimeout(1200);
const nav=async h=>{await d.evaluate(h=>{location.hash=h},h);await d.waitForTimeout(500)};
// menu
const mi=await d.evaluate(()=>{const i=NAVG.findIndex(n=>n[1]==='cpc');return i>=0?NAVG[i][0]:''});
expect(mi==='Teaching and assessment','menu: "CPC roster" under Teaching and assessment ('+mi+')');
await nav('#cpc');expect(/CPC roster/.test(await d.textContent('main h2')),'the CPC roster page opens');
expect(await d.isVisible('#cpc-nocom'),'asks for the committee when it is not set');
// committee: two faculty members, the second is chair
const F=await d.evaluate(()=>DB.faculty.filter(f=>f.active!==false).slice(0,2).map(f=>({id:f.id,n:facName(f)})));
await d.click('[data-act="cpc-set"] >> nth=0');await d.waitForTimeout(300);
await d.click('[data-act="cpc-madd"]');await d.click('[data-act="cpc-madd"]');await d.click('[data-act="cpc-madd"]');
const rows=await d.$$('#cpc-mlist .cpc-mrow');await rows[0].$eval('[data-mf]',(s,v)=>{s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))},F[0].id);
await rows[1].$eval('[data-mf]',(s,v)=>{s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))},F[1].id);await (await rows[1].$('[name="chair"]')).check();
await rows[2].$eval('[data-mf]',s=>{s.value='__other';s.dispatchEvent(new Event('change',{bubbles:true}))});expect(await rows[2].$eval('[data-mn]',i=>!i.hidden),'someone not on the faculty list: name box shows');
await (await rows[2].$('[data-mn]')).fill('Dr. Made Up Senior');await (await rows[2].$('[data-mm]')).fill('03001234567');
await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
let s=await d.evaluate(()=>({com:DB.settings.cpc.com.map(m=>({f:m.fid||'',n:m.name||'',c:!!m.chair}))}));
expect(s.com.length===3&&s.com[1].c&&!s.com[0].c&&s.com[2].n==='Dr. Made Up Senior','committee saved: 3 members, chair marked');
expect((await d.textContent('#cpc-com')).includes(F[1].n+' (chair)'),'the page names the committee and the chair');
// plan
await d.click('[data-act="cpc-plan"]');await d.waitForTimeout(600);
const A=await d.evaluate(()=>{const first=cpcFirst();return{first,L:cpcAll().map(x=>{const p=cpcPgt(x),c=cpcCur(p);return{id:x.id,d:x.d,pid:x.pid,sat:P(x.d).getDay()===6,last:x.d===cpcLastSat(x.d.slice(0,7)),prevSat:x.d===cpcAdd(cpcLastSat(x.d.slice(0,7)),-7),extra:x.extra,from:cpcFrom(p),due:cpcDue(p),comp:c.comp,fid:x.fid,sup:(c.sup||{}).id||'',lead:x.lead,spec:p.spec,mod:x.mod,away:cpcAway(p,x.d)}}),com:cpcCom().map(m=>m.id),miss:cpcMissing().map(o=>({late:o.late,due:o.due}))}});
expect(A.L.length>=5,'the roster is planned: '+A.L.length+' CPCs');
expect(A.L.every(x=>x.sat),'every CPC is on a Saturday');
expect(A.L.every(x=>x.extra?!x.last:x.last),'each month uses its last Saturday; extra CPCs another Saturday of the month');
expect(!A.L.some(x=>x.extra)||await d.isVisible('#cpc-extra'),'the page says which months have more than one CPC');
expect(A.L.every(x=>x.from<=x.d&&x.d<=x.due&&x.d<x.comp),'every PGT presents in their own final year, before completion');
expect(new Set(A.L.map(x=>x.pid)).size===A.L.length,'no PGT twice');
expect(A.L.every(x=>!x.away),'nobody is placed on a day they are on leave or rotation');
expect(A.L.every(x=>!x.sup||x.fid===x.sup),'mentor = the PGT\'s supervisor');
expect(A.L.every(x=>x.lead===x.spec),'lead department = the PGT\'s department');
expect(A.L.every(x=>A.com.includes(x.mod)),'a moderator from the committee for each CPC');
expect(A.L.every(x=>x.d>=A.first),'nothing planned within three weeks');
expect(A.miss.every(o=>o.late),'everyone who can be placed is on the roster');
const months=A.L.filter(x=>!x.extra).map(x=>x.d.slice(0,7));expect(new Set(months).size===months.length,'one CPC a month (extra ones apart)');
// a junior PGT goes further ahead, in their final year
const jr=A.L.reduce((a,x)=>x.d>a.d?x:a,A.L[0]);expect(jr.d>=jr.from&&jr.from>A.first,'a junior PGT is placed later, when their final year comes ('+jr.d+')');
await d.screenshot({path:OUT+'cpc-roster.png',fullPage:true});
// a PGT completing in 10 days cannot get three weeks' notice: flagged
const soon=await d.evaluate(()=>{const p=verified().find(p=>{const c=cpcCur(p);return c.active&&!cpcHas(p.id)&&c.comp&&c.comp>iso(TODAY)})||verified().find(p=>cpcCur(p).active);
 DB.cpc=cpcAll().filter(x=>x.pid!==p.id);p.override=cpcAdd(iso(TODAY),10);recompute();render();return{id:p.id,name:p.name}});await d.waitForTimeout(300);
expect((await d.textContent('#cpc-late')).includes(soon.name),'a PGT completing too soon is flagged in red');
// change one by hand: fixed; planning again keeps it
const x0=A.L[1];
await d.click(`#cpc-tbl a[href="#cpcm-${x0.id}"]`);await d.waitForTimeout(400);
expect(await d.isVisible('#cpc-steps')&&await d.isVisible('#cpc-case'),'the CPC page opens with its steps and the case');
await d.click('[data-act="cpc-edit"]');await d.waitForTimeout(300);
const nd=await d.evaluate(D=>cpcAdd(D,-7),x0.d);await d.fill('#cpc-d',nd);await d.dispatchEvent('#cpc-d','change');
expect(/Saturday/.test(await d.textContent('#cpc-dnote')),'the form says the day');
const otherF=await d.evaluate(f=>DB.faculty.find(x=>x.active!==false&&x.id!==f).id,x0.fid);await d.selectOption('#cpc-fid',otherF);
await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
s=await d.evaluate(id=>{const x=cpcGet(id);return{d:x.d,lock:x.lock,fid:x.fid}},x0.id);expect(s.d===nd&&s.lock&&s.fid===otherF,'changed by hand: new date and mentor, fixed');
await nav('#cpc');expect(/Mentor \(not the supervisor\)/.test(await d.textContent('#cpc-tbl')),'the roster says when the mentor is not the supervisor');
await d.click('[data-act="cpc-plan"]');await d.waitForTimeout(500);
s=await d.evaluate(id=>{const x=cpcGet(id);return x?{d:x.d,fid:x.fid}:null},x0.id);expect(s&&s.d===nd&&s.fid===otherF,'planning again keeps the CPC changed by hand');
// the case
const x1=await d.evaluate(()=>cpcAll().filter(x=>x.st==='rostered').sort((a,b)=>a.d<b.d?-1:1)[0].id);
await nav('#cpcm-'+x1);
await d.click('[data-act="cpc-ask"]');await d.waitForTimeout(400);
s=await d.evaluate(()=>({h:location.hash,n:UI.msg.recs.length,t:UI.msg.text}));expect(s.h==='#messages'&&s.n>=1&&/send these to the DME&T office/.test(s.t)&&/MR number/.test(s.t),'ask the PGT and mentor for the case on WhatsApp ('+s.n+')');
await nav('#cpcm-'+x1);await d.click('[data-act="cpc-case"]');await d.waitForTimeout(300);
await d.click('.sheet [data-act="save"]');await d.waitForTimeout(150);expect(/case title/.test(await d.textContent('#sheeterr')),'the case form asks for the title');
await d.fill('#sheetform [name="title"]','A young adult with fever and breathlessness');await d.fill('#sheetform [name="dx"]','Made-up diagnosis');
await d.check('#sheetform [name="why"][value="a"]');await d.check('#sheetform [name="why"][value="c"]');
await d.fill('#sheetform [name="obj0"]','Recognise it early');await d.check('#sheetform [name="dep"][value="Emergency Department"]');await d.check('#sheetform [name="dep"][value="Cardiac Surgery"]');
await d.selectOption('#sheetform [name="pend"]','Yes');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
s=await d.evaluate(id=>{const x=cpcGet(id);return{st:x.st,t:x.case.title,dep:x.case.depts.join()}},x1);expect(s.st==='proposed'&&s.dep==='Emergency Department,Cardiac Surgery','case sent: waiting for the committee');
await d.click('[data-act="cpc-rev"][data-ok="1"]');await d.waitForTimeout(300);
expect(!(await d.isVisible('.sheet'))&&(await d.evaluate(id=>cpcGet(id).st,x1))==='proposed','proceedings pending: it cannot be approved');
await d.click('[data-act="cpc-case"]');await d.waitForTimeout(300);await d.selectOption('#sheetform [name="pend"]','No');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
await d.click('[data-act="cpc-rev"][data-ok="0"]');await d.waitForTimeout(300);await d.click('.sheet [data-act="save"]');await d.waitForTimeout(150);
expect(/what should change/.test(await d.textContent('#sheeterr')),'sending back asks what should change');
await d.fill('#sheetform [name="note"]','Add the timeline');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
expect((await d.evaluate(id=>cpcGet(id).st,x1))==='back'&&/Sent back by/.test(await d.textContent('#cpc-rev')),'sent back by the chair, with the note');
await d.click('[data-act="cpc-case"]');await d.waitForTimeout(300);await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
await d.click('[data-act="cpc-rev"][data-ok="1"]');await d.waitForTimeout(300);await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
s=await d.evaluate(id=>{const x=cpcGet(id);return{st:x.st,who:x.rev.who}},x1);expect(s.st==='approved'&&s.who===F[1].n,'approved by the chair');
expect(await d.evaluate(()=>[...document.querySelectorAll('#cpc-steps li.dn')].length)===3,'steps: rostered, case sent, approved');
// invitations
await d.click('#cpc-inv [data-act="cpc-inv"]');await d.waitForTimeout(300);
const txt=await d.inputValue('#cpc-text');expect(/A young adult with fever/.test(txt)&&!/Made-up diagnosis/.test(txt)&&/Moderator:/.test(txt)&&/Mentor:/.test(txt),'invitation: case, mentor, moderator; not the diagnosis');
await d.selectOption('#cpc-kind','rem');expect(/Reminder: the CPC is tomorrow/.test(await d.inputValue('#cpc-text')),'reminder wording');await d.selectOption('#cpc-kind','inv');
await d.check('#sheetform [name="g"][value="fac"]');await d.fill('#sheetform [name="others"]','Dr. Head Example, 03009876543');
await d.click('.sheet [data-act="save"]');await d.waitForTimeout(600);
s=await d.evaluate(id=>({h:location.hash,n:UI.msg.recs.length,o:UI.msg.recs.some(r=>r.name==='Dr. Head Example'),inv:cpcGet(id).inv,nf:DB.faculty.filter(f=>f.active!==false).length}),x1);
expect(s.h==='#messages'&&s.o&&s.n>=s.nf&&s.inv&&s.inv.n===s.n,'invitations on the WhatsApp page: faculty and others, each number once ('+s.n+')');
await nav('#cpcm-'+x1);expect(/Last sent/.test(await d.textContent('#cpc-inv')),'the CPC says when invitations were sent');
const [dl]=await Promise.all([d.waitForEvent('download'),d.click('#cpc-inv [data-act="cpc-card"]')]);expect(/^CPC invitation \d{4}-\d{2}-\d{2}\.png$/.test(dl.suggestedFilename()),'invitation card picture: '+dl.suggestedFilename());
await dl.saveAs(OUT+'cpc-card.png');
// checklist
await d.check('#cpc-chk [data-cpck="t14"]');await d.waitForTimeout(300);expect(await d.evaluate(id=>!!cpcGet(id).chk.t14,x1),'preparation steps can be ticked');
await d.screenshot({path:OUT+'cpc-page.png',fullPage:true});
// presented → PGT profile
const pid=await d.evaluate(id=>cpcGet(id).pid,x1);
await d.click('[data-act="cpc-held"]');await d.waitForTimeout(300);await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
await nav('#pgt-'+pid);
expect(/Presented/.test(await d.textContent('#pgt-cpc-st'))&&/A young adult with fever/.test(await d.textContent('#pgt-cpc')),'PGT profile: presented, with the case');
expect(/Presented/.test(await d.evaluate(()=>{const t=document.querySelector('.gl-t[data-glsec="CPC"]');return t?t.textContent:''})),'at a glance: CPC presented');
// another PGT's profile: scheduled
const x2=await d.evaluate(()=>cpcAll().filter(x=>x.st==='rostered').sort((a,b)=>a.d<b.d?-1:1)[0]);
await nav('#pgt-'+x2.pid);expect(/Scheduled for/.test(await d.textContent('#pgt-cpc-st')),'PGT profile: scheduled date');
// not held → back on the list
await nav('#cpcm-'+x2.id);await d.click('[data-act="cpc-off"]');await d.waitForTimeout(300);await d.selectOption('#sheetform [name="why"]','Postponed');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
expect(await d.evaluate(p=>cpcPool().some(q=>q.id===p),x2.pid),'not held: the PGT can be planned again');
await d.click('[data-act="cpc-reopen"]');await d.waitForTimeout(300);expect(await d.evaluate(id=>cpcGet(id).st,x2.id)==='rostered','put back on the roster');
// dashboard: a CPC within three weeks with no approved case
await d.evaluate(id=>{const x=cpcGet(id);x.d=cpcAdd(iso(TODAY),12);persist()},x2.id);await nav('#overview');
expect(/without an approved case/.test(await d.textContent('main')),'dashboard: CPC within 3 weeks without an approved case');
// Excel
const xs=await d.evaluate(()=>{const x=EXPORTS.cpc();return{n:x.sheets[0].rows.length,h:x.sheets[0].rows[0].join('|')}});expect(xs.n>5&&/Mentor/.test(xs.h)&&/Moderator/.test(xs.h),'Excel roster');
// viewer
const viewer=await d.evaluate(()=>(DB.staff.find(s=>s.role==='Viewer')||{}).name),me=await d.evaluate(()=>ME);
if(viewer){await d.selectOption('#whoami',viewer);await d.waitForTimeout(300);await nav('#cpc');expect(!(await d.$('[data-act="cpc-plan"]'))&&!(await d.$('[data-act="cpc-set"]')),'viewer: no Plan or committee buttons');
 await nav('#cpcm-'+x1);expect(!(await d.$('[data-act="cpc-edit"]'))&&!(await d.$('#cpc-end')),'viewer: no changes on a CPC');await d.selectOption('#whoami',me);await d.waitForTimeout(300)}
// phone
await d.setViewportSize({width:390,height:800});
for(const h of ['#cpc','#cpcm-'+x1]){await nav(h);expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),h.split('-')[0]+' fits a phone (390)')}
await nav('#cpc');await d.screenshot({path:OUT+'cpc-phone.png',fullPage:true});
await b.close()})();
