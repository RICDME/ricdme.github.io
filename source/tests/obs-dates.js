const path=require('path'),fs=require('fs');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Observership: the requested start date and the end date worked out from the duration (p127): on the online form, the
   thank-you page, the printed form, the list, the profile, Edit, Excel and the office order's start date; and the filled-in affidavit in Word (p128).
   The database part is in public-form.js. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));
await d.goto(U);await d.waitForTimeout(1000);
const D=await d.evaluate(()=>{const a=n=>bioAdd(iso(TODAY),n);return{t:a(0),s:a(20),e2:a(33),e4:a(47),F:{s:fd(a(20)),e2:fd(a(33)),e4:fd(a(47)),e6:fd(a(61))}}});
/* the online form */
const p=await ctx.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(U);await p.waitForTimeout(800);await p.setViewportSize({width:390,height:844});
await p.evaluate(()=>{OBSPUB.cfg={...FORM_DEF.obs};document.body.classList.add('public');obsPubRender()});await p.waitForTimeout(300);
const end=()=>p.textContent('#obsform .obsreq-end');expect(await end()==='—','no end date before a start date');
await p.fill('#obsform [name=reqStart]',D.s);expect(await end()===D.F.e2,'2 weeks: ends '+await end());
await p.selectOption('#obsform [name=blocks]','2');expect(await end()===D.F.e4,'4 weeks: the end date follows the duration: '+await end());
expect(await p.evaluate(()=>document.documentElement.scrollWidth)<=391,'phone: fits the screen');await (await p.$('.obsreq')).scrollIntoViewIfNeeded();await p.screenshot({path:OUT+'obs-dates-form.png'});
const bad=await p.evaluate(t=>[obsReqBad('',true),obsReqBad(t,true),obsReqBad('2099-01-01',true),obsReqBad(obsReqMin(),true),obsReqBad(obsReqMax(),true)],D.t);
expect(/Choose the date/.test(bad[0])&&/tomorrow/.test(bad[1])&&/within a year/.test(bad[2])&&!bad[3]&&!bad[4],'a date is needed, from tomorrow up to a year ahead');
await p.evaluate(s=>{const f={id:'F',kind:'first',blocks:2,amt:8000,challan:'OBS-26-0999',status:'unpaid'};obsPubRender({f,v:{kind:'obs',name:'Test Person',unit:'CCU',blocks:2,reqStart:s,fees:[f]}})},D.s);
expect((await p.textContent('main')).includes(`requested from ${D.F.s} to ${D.F.e4}`),'thank-you page: requested dates');
/* the affidavit in Word (p128) */
const cp=require('child_process'),aff=async(pg,sel)=>{const[dl]=await Promise.all([pg.waitForEvent('download',{timeout:15000}),pg.click(sel)]);const f=OUT+dl.suggestedFilename();await dl.saveAs(f);
 return{n:dl.suggestedFilename(),f,ok:/No errors/.test(cp.execFileSync('unzip',['-t',f]).toString()),x:cp.execFileSync('unzip',['-p',f,'word/document.xml']).toString()}},plain=x=>x.replace(/<\/w:p>/g,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&');
await p.evaluate(()=>{OBSPUB.done.v=Object.assign(OBSPUB.done.v,{title:'Mr.',father:"Father O'Test & Sons",gender:'Male',cnic:'37405-0000000-3'})});
{const A=await aff(p,'[data-act="op-aff"]'),t=plain(A.x);
 expect(A.n==='Affidavit - Mr. Test Person.docx'||A.n==='Affidavit - Test Person.docx','applicant: affidavit downloaded as Word: '+A.n);expect(A.ok&&A.x.trim().endsWith('</w:document>'),'the Word file is whole');
 expect(t.includes("I, Test Person, S/O Father O'Test & Sons, CNIC No. 37405-0000000-3, do hereby solemnly affirm"),'name, S/O, father and CNIC filled in');
 expect(/Name: Test Person\n/.test(t)&&/Signature: _+/.test(t)&&/Date: _+/.test(t)&&!/\{\{/.test(t),'name at the end; signature and date left to write by hand');
 const T=cp.execFileSync('unzip',['-p',path.join(__dirname,'..','forms','observer-affidavit.docx'),'word/document.xml']).toString(),L=x=>plain(x).split('\n').slice(3,14).join('|');expect(L(A.x)===L(T)&&L(T).length>1500,'the eight points are exactly as in the office file')}
/* the office */
await d.evaluate(s=>{visList().push({id:'VREQ',kind:'obs',name:'Requested Madeup',father:'Father Madeup',gender:'Female',cnic:'37405-0000000-1',mobile:'0300-1112233',email:'r@example.com',cat:'Medical student',degree:'MBBS',inst:'A Made Up University',yearStudy:'4th year',status2:'7th semester',unit:'CCU',reason:'To observe coronary care.',blocks:2,attached:true,docs:{},att:{},pin:'1234',src:'form',regAt:new Date().toISOString(),reqStart:s,fees:[{id:'F1',kind:'first',blocks:2,amt:8000,challan:'OBS-26-0999',status:'unpaid',at:new Date().toISOString()}]});persist();UI.obsTab='Applied';location.hash='#observers'},D.s);await d.waitForTimeout(500);
expect((await d.textContent('main tr:has(a[href="#obs-VREQ"])')).includes(`wants ${D.F.s} to ${D.F.e4}`),'list: the dates asked for');
await d.evaluate(()=>{location.hash='#obs-VREQ'});await d.waitForTimeout(400);expect(await d.textContent('#obs-req')===`${D.F.s} to ${D.F.e4}`,'profile: requested dates');
{expect(await d.evaluate(()=>{const v=obsList().find(x=>x.id==='VREQ');return obsActs(v,true).m.join('').includes('obs-aff')&&obsActs(v,false).m.join('').includes('obs-aff')}),'office: Affidavit (Word) for every applicant');
 await d.evaluate(()=>{document.querySelectorAll('details').forEach(x=>{if(x.querySelector('[data-act="obs-aff"]'))x.open=true})});const A=await aff(d,'main [data-act="obs-aff"]');expect(plain(A.x).includes('I, Requested Madeup, D/O Father Madeup, CNIC No. 37405-0000000-1,'),'D/O for a female applicant, from the profile');
 const e=await d.evaluate(()=>obsAffDoc({name:'Only Name'}).find(x=>x[0]==='word/document.xml')[1]);expect(/I, Only Name, S\/O \/ D\/O _+, CNIC No\. _+,/.test(plain(e)),'details not known stay blank')}
const txt=await d.evaluate(async()=>{await bioLoadPdf();const{jsPDF}=window.jspdf,x=new jsPDF({unit:'mm',format:'a4'}),L=[];const o=x.text.bind(x);x.text=(t,...a)=>{L.push([].concat(t).join(' '));return o(t,...a)};obsDrawApp(x,obsList().find(v=>v.id==='VREQ'),obsCfg());return{L,n:x.getNumberOfPages()}});
expect(txt.L.includes('Requested Start Date:')&&txt.L.includes(D.F.s)&&txt.L.includes('Requested End Date:')&&txt.L.includes(D.F.e4)&&txt.n===1,'printed form: both dates, one page');
await d.evaluate(()=>{const v=obsList().find(x=>x.id==='VREQ');sheetObsDur(v)});await d.selectOption('#sheetform [name=blocks]','3');await d.click('[data-act="save"]');await d.waitForTimeout(300);expect((await d.textContent('#obs-req')).endsWith(D.F.e6),'duration changed to 6 weeks: the end date follows');
await d.click('[data-act="obs-edit"]');await d.waitForTimeout(300);expect(await d.inputValue('#sheetform [name=reqStart]')===D.s&&await d.textContent('#sheetform .obsreq-end')===D.F.e6,'Edit: the start date can be corrected');
await d.fill('#sheetform [name=reqStart]',D.e2);await d.click('[data-act="save"]');await d.waitForTimeout(400);expect((await d.textContent('#obs-req')).startsWith(D.F.e2),'corrected');
expect(await d.evaluate(e=>{const r=JSON.stringify(EXPORTS.observers());return r.includes('Requested start')&&r.includes(e)},D.e2),'Excel: requested dates');
await d.evaluate(()=>{const v=obsList().find(x=>x.id==='VREQ');v.fees[0].status='verified';v.fwd={on:iso(TODAY)};sheetObsStart(v)});await d.waitForTimeout(200);
expect(await d.inputValue('#sheetform [name=start]')===D.e2&&/asked for/.test(await d.textContent('.sheet')),'office order: the requested date is suggested as the start');await d.evaluate(()=>closeSheet());
expect(await d.evaluate(()=>obsStartDef({})===iso(TODAY)&&obsStartDef({reqStart:'2020-01-01'})===iso(TODAY)),'no request, or a date gone by: today');
await d.evaluate(()=>{const v=obsList().find(x=>x.id==='VREQ');delete v.reqStart;persist();render()});await d.waitForTimeout(300);expect(!(await d.$('#obs-req')),'older applications without a date open as before');
await b.close()})();
