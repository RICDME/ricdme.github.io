const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
/* Observerships kept on paper brought into the app (one at a time and from Excel), and the fee on each challan:
   paper fees settled and not on the cash list, paper attendance days not absent, extension from the app with a
   changed fee, a waived fee, a changed fee at issue. All names are made up. */
const {chromium}=require('playwright');const XLSX=require('xlsx');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const dl=async(fn,name)=>{const [x]=await Promise.all([d.waitForEvent('download',{timeout:30000}),fn()]);await x.saveAs(OUT+name);return x.suggestedFilename()};
await d.goto(U);await d.waitForTimeout(800);
await d.goto(U+'#observers');await d.waitForTimeout(500);
const D=await d.evaluate(()=>{const a=n=>iso(new Date(TODAY.getTime()+n*864e5));return{s:a(-20),e:a(7),pt:a(-3),t:iso(TODAY),y:a(-1)}});
const cash0=await d.evaluate(()=>obsCashHeld().length);

/* ---- 1. one observer from paper ---- */
expect(await d.isVisible('details.obs-pmenu summary'),'"Bring over from paper" beside Add applicant');
await d.click('details.obs-pmenu summary');await d.click('[data-act="obs-paper"]');await d.waitForTimeout(300);
await d.selectOption('#sheetform [name=title]','Ms.');await d.fill('#sheetform [name=name]','Paper Observer');await d.fill('#sheetform [name=mobile]','03001230001');
await d.fill('#sheetform [name=cnic]','1111122222333');await d.fill('#sheetform [name=inst]','Made-up Medical College');await d.fill('#sheetform [name=unit]','Cath Lab');
await d.fill('#sheetform [name=start]',D.s);await d.fill('#sheetform [name=end]',D.e);await d.fill('#sheetform [name=ono]','OO-123');
expect(await d.$eval('#sheetform [name=amt1]',e=>e.value)==='5000','first fee defaults to the standard 5,000');
await d.fill('#sheetform [name=ref1]','P-0457');await d.fill('#sheetform [name=paid1]',D.s);
expect(!(await d.isVisible('#obs-pext [name=amt2]')),'extension fields hidden until ticked');
await d.check('#sheetform [name=hasext]');expect(await d.isVisible('#obs-pext [name=amt2]'),'extension fields shown');
await d.selectOption('#sheetform [name=b1]','1');await d.selectOption('#sheetform [name=b2]','1');await d.fill('#sheetform [name=amt2]','3000');
await d.fill('#sheetform [name=paperTo]',D.pt);await d.fill('#sheetform [name=pP]','12');await d.fill('#sheetform [name=pA]','2');
await d.click('[data-act="save"]');await d.waitForTimeout(700);
let v=await d.evaluate(()=>{const v=obsList().find(x=>x.name==='Paper Observer');if(!v)return null;const s=rotStats(v);return{id:v.id,stage:obsStage(v),src:v.src,fees:v.fees.map(f=>[f.kind,f.amt,f.status,f.paper,!!f.acc,f.challan]),paper:v.paper,s,route:route.v+'-'+route.id,cash:obsCashHeld().length,pin:v.pin,fwd:!!v.fwd,order:v.order.no}});
expect(v&&v.stage==='Current'&&v.src==='paper','brought over and Current: '+JSON.stringify(v&&{stage:v.stage,src:v.src}));
expect(v&&v.fees.length===2&&v.fees.every(f=>f[2]==='verified'&&f[3]&&f[4])&&v.fees[0][1]===5000&&v.fees[1][1]===3000&&v.fees[0][5]==='P-0457','both paper fees paid, cash already with Accounts: '+JSON.stringify(v&&v.fees));
expect(v&&v.cash===cash0,'paper fees not on the cash-with-the-office list');
expect(v&&v.route==='obs-'+v.id,'opens the observer page');
expect(v&&v.paper.to===D.pt&&v.paper.P===12&&v.paper.A===2&&v.order==='OO-123'&&v.fwd&&/^\d{4}$/.test(v.pin),'paper attendance, office order, PIN kept');
// paper days not absent: absent = 2 from paper + days after paper.to up to yesterday not marked
const expA=await d.evaluate(([id,pt])=>{const v=obsList().find(x=>x.id===id),off=rotOff();let n=0;for(let x=P(addD(pt,1));iso(x)<iso(TODAY);x.setDate(x.getDate()+1))if(!off.includes(x.getDay()))n++;return[n,off.includes(TODAY.getDay())?0:1]},[v.id,D.pt]);
expect(v.s.A===2+expA[0]&&v.s.P===12&&v.s.work===14+expA[0]+expA[1],`attendance: ${v.s.P} present, ${v.s.A} absent of ${v.s.work} (paper days left out, register added)`);
let h=await d.evaluate(()=>({step:document.querySelector('.stepper li').textContent,note:!!document.querySelector('.obs-pnote'),pp:document.querySelectorAll('.acd.a-pp').length,tag:[...document.querySelectorAll('.obs-adj')].map(x=>x.textContent).join('|'),pdf:document.querySelectorAll('main [data-act="obs-challan"]').length}));
expect(h.step==='Brought over from paper','first step says brought over from paper');
expect(h.note&&h.pp>5,`paper days shown on the calendar (${h.pp}) with a note`);
expect(/paid on paper/.test(h.tag)&&h.pdf===0,'fees marked paid on paper; no challan PDF for them: '+h.tag);

/* ---- 2. extend from the app, with a changed fee ---- */
await d.click(`main [data-act="obs-ext"][data-id="${v.id}"]`).catch(async()=>{await d.evaluate(id=>{const v=obsList().find(x=>x.id===id);sheetObsExt(v);obsAsyncSave()},v.id)});await d.waitForTimeout(300);
expect(await d.isVisible('#obs-amtbox [name=amt]'),'extension sheet has the fee box');
expect(await d.$eval('#obs-amtbox [name=amt]',e=>e.value)==='3000'&&/3,000/.test(await d.textContent('#obs-amtstd')),'extension fee defaults to the standard 3,000');
expect(!(await d.isVisible('#obs-amtwhy')),'no reason asked for the standard fee');
await d.fill('#obs-amtbox [name=amt]','2500');expect(await d.isVisible('#obs-amtwhy'),'reason asked when the fee is changed');
expect(await d.$eval('#obs-amtwhy select',e=>e.value)==='red','reason defaults to "reduced on instruction"');
await d.fill('#obs-amtwhy [name=amtnote]','As instructed');
const fn=await dl(()=>d.click('[data-act="save"]'),'obs-ext-paper.pdf');expect(/challan/i.test(fn),'extension challan made: '+fn);await d.waitForTimeout(500);
let x=await d.evaluate(id=>{const v=obsList().find(x=>x.id===id),f=v.fees[v.fees.length-1];return{n:v.fees.length,amt:f.amt,std:f.std,adj:f.adj&&f.adj.why,note:f.adj&&f.adj.note,st:f.status,end:v.end,log:DB.audit.filter(a=>/Observership fee/.test(a.what)).map(a=>a.what).join(' | ')}},v.id);
expect(x.n===3&&x.amt===2500&&x.std===3000&&x.adj==='red'&&x.note==='As instructed'&&x.st==='unpaid','extension fee 2,500 (standard 3,000), reduced on instruction: '+JSON.stringify(x));
expect(x.end>D.e,'end date moved on by the extension');
expect(/reduced on instruction/.test(x.log)&&!/called|ED office|MS office/i.test(x.log),'the log says only the reason, not who asked');
await d.goto(U+'#obs-'+v.id);await d.waitForTimeout(400);
expect(/reduced on instruction · standard/.test(await d.textContent('main')),'fee table says reduced, with the standard');

/* ---- 3. change the fee on an unpaid challan to 0: waived ---- */
const fid=await d.evaluate(id=>{const v=obsList().find(x=>x.id===id);return v.fees[v.fees.length-1].id},v.id);
await d.click(`main td [data-act="obs-amt"][data-f="${fid}"]`);await d.waitForTimeout(300);
await d.fill('#obs-amtbox [name=amt]','0');expect(await d.$eval('#obs-amtwhy select',e=>e.value)==='waive','0 means waived');
await d.click('[data-act="save"]');await d.waitForTimeout(500);
x=await d.evaluate(([id,fid])=>{const v=obsList().find(x=>x.id===id),f=v.fees.find(z=>z.id===fid);return{st:f.status,w:f.waived,amt:f.amt,cash:obsCashHeld().some(c=>c.f.id===fid),unpaid:obsUnpaid(v).length}},[v.id,fid]);
expect(x.st==='verified'&&x.w&&x.amt===0&&!x.cash&&x.unpaid===0,'waived: settled, nothing to pay, not on the cash list: '+JSON.stringify(x));
expect(/waived/.test(await d.textContent('main')),'fee table says waived');

/* ---- 4. a changed fee when the challan is issued ---- */
const nid=await d.evaluate(()=>{const id=uid("V");visList().push({id,kind:"obs",name:"Issue Testcase",inst:"Made-up College",unit:"Cath Lab",blocks:1,att:{},docs:{},src:"hand",regAt:new Date().toISOString(),fees:[{id:uid("F"),kind:"first",blocks:1,amt:5000,challan:obsNextChallan(),at:new Date().toISOString(),by:ME,status:"unpaid"}]});persist();return id});
await d.goto(U+'#obs-'+nid);await d.waitForTimeout(400);
await d.evaluate(id=>{const v=obsList().find(x=>x.id===id);sheetObsIssue(v);obsAsyncSave()},nid);await d.waitForTimeout(300);
await d.check('#sheetform [name=hod]');expect(await d.$eval('#obs-amtbox [name=amt]',e=>e.value)==='5000','issue: standard 5,000');
await d.selectOption('#sheetform [name=blocks]','2');await d.waitForTimeout(100);
expect(await d.$eval('#obs-amtbox [name=amt]',e=>e.value)==='8000','longer first period: fee follows (5,000 + 3,000)');
await d.fill('#obs-amtbox [name=amt]','4000');await d.selectOption('#obs-amtwhy select','other');
await dl(()=>d.click('[data-act="save"]'),'obs-issue-changed.pdf');await d.waitForTimeout(500);
x=await d.evaluate(id=>{const f=obsFirst(obsList().find(x=>x.id===id));return{amt:f.amt,std:f.std,why:f.adj&&f.adj.why,iss:!!f.issued}},nid);
expect(x.amt===4000&&x.std===8000&&x.why==='other'&&x.iss,'issued with 4,000 (standard 8,000), other reason: '+JSON.stringify(x));
// settings fees are still editable: new standard flows into new challans
await d.evaluate(()=>{DB.settings.forms=DB.settings.forms||{};DB.settings.forms.obs={...formCfg("obs"),fee1:6000,fee2:3500};persist()});
expect(await d.evaluate(()=>obsStdNow("first")===6000||obsFee(obsCfg(),1)===6000),'the standard fees come from Settings (changed to 6,000 / 3,500)');
await d.evaluate(()=>{DB.settings.forms.obs={...formCfg("obs"),fee1:5000,fee2:3000};persist()});

/* ---- 5. many at once from Excel ---- */
await d.goto(U+'#observers');await d.waitForTimeout(400);
await d.click('details.obs-pmenu summary');await d.click('[data-act="obs-paperxl"]');await d.waitForTimeout(300);
const tf=await dl(()=>d.click('[data-act="obs-pxtpl"]'),'obs-template.xlsx');expect(/Observers on paper - template/.test(tf),'template downloads: '+tf);
const T=XLSX.readFile(OUT+'obs-template.xlsx');const head=XLSX.utils.sheet_to_json(T.Sheets[T.SheetNames[0]],{header:1})[0];
expect(head.includes('Full name')&&head.includes('Attendance on paper until')&&T.SheetNames.includes('How to fill'),'template has the columns and a how-to sheet');
const fmt=s=>s.split('-').reverse().join('/');
const rows=[head,
 ['Ms.','Example Person (delete this row)','','','','','','','X','Y',fmt(D.s),fmt(D.e)],
 ['Dr.','Excel One','','Male','2222233333444','0300-1112223','Doctor (MBBS / house officer / medical officer)','MBBS','Made-up Hospital','Cardiology',fmt(D.s),fmt(D.e),5000,'','R-1',fmt(D.s),'','','','','Yes','','','','','','From Excel'],
 ['','Excel Two','','Female','','03001112224','Nurse','','Made-up Nursing School','ICU',D.s,D.e,4000,4,'R-2',D.s,'','','','','No',D.pt,'10','1'],
 ['','Excel Bad','','','','','','','Made-up Place','',fmt(D.s),fmt(D.e)]];
const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'Observers');XLSX.writeFile(wb,OUT+'obs-filled.xlsx');
await d.setInputFiles('#obs-pxf',OUT+'obs-filled.xlsx');await d.waitForTimeout(600);
const pv=await d.evaluate(()=>({ready:document.querySelectorAll('#obs-pxtbl .pill.p-ric').length,bad:document.querySelectorAll('#obs-pxtbl tr.obs-pxbad').length,txt:document.getElementById('obs-pxprev').textContent}));
expect(pv.ready===2&&pv.bad===1&&/department at RIC/.test(pv.txt)&&!/Example Person/.test(pv.txt),'preview: 2 ready, 1 left out (no department), example row skipped: '+JSON.stringify({r:pv.ready,b:pv.bad}));
const before=await d.evaluate(()=>obsList().length);
await d.click('[data-act="save"]');await d.waitForTimeout(700);
x=await d.evaluate(()=>{const a=obsList().find(v=>v.name==='Excel One'),c=obsList().find(v=>v.name==='Excel Two');return{n:obsList().length,a:a&&{st:obsStage(a),t:a.title,cn:a.cnic,mob:a.mobile,f:a.fees.map(f=>[f.amt,f.std,!!f.acc,f.challan]),pt:a.paper.to},c:c&&{f:c.fees.map(f=>[f.amt,f.std,f.blocks,!!f.acc,f.adj&&f.adj.why]),pt:c.paper.to,P:c.paper.P,cash:obsCashHeld().some(z=>z.v.id===c.id)}}});
expect(x.n===before+2,'two observers brought over');
expect(x.a&&x.a.st==='Current'&&x.a.t==='Dr.'&&x.a.cn==='22222-3333344-4'&&x.a.mob==='0300-1112223'&&x.a.f[0][0]===5000&&x.a.f[0][2]&&x.a.f[0][3]==='R-1'&&x.a.pt===D.y,'row 1: details tidied, fee with Accounts, paper until yesterday: '+JSON.stringify(x.a));
expect(x.c&&x.c.f[0][0]===4000&&x.c.f[0][2]===2&&x.c.f[0][1]===8000&&!x.c.f[0][3]&&x.c.f[0][4]==='red'&&x.c.cash&&x.c.pt===D.pt&&x.c.P===10,'row 2: 4 weeks, 4,000 of 8,000, cash still with the office: '+JSON.stringify(x.c));
// the same file again: refused as already in the app
await d.click('details.obs-pmenu summary');await d.click('[data-act="obs-paperxl"]');await d.waitForTimeout(300);
await d.setInputFiles('#obs-pxf',OUT+'obs-filled.xlsx');await d.waitForTimeout(600);
expect(/already in the app/.test(await d.textContent('#obs-pxprev')),'the same CNIC again is refused');
await d.click('.sheet header [data-act="close"]');await d.waitForTimeout(200);

/* ---- 6. obsPDate reads the usual date shapes ---- */
const pd=await d.evaluate(()=>[obsPDate("2026-11-02"),obsPDate("02/11/2026"),obsPDate("2-Nov-2026"),obsPDate(46328),obsPDate("31/02/2026"),obsPDate("")]);
expect(pd[0]==='2026-11-02'&&pd[1]==='2026-11-02'&&pd[2]==='2026-11-02'&&/^\d{4}-\d{2}-\d{2}$/.test(pd[3])&&pd[4]==='?'&&pd[5]==='','dates read day first, Excel day numbers, impossible dates refused: '+pd.join(','));
await b.close()})();
