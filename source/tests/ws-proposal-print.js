const path=require('path'),fs=require('fs'),cp=require('child_process');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Workshop proposal for the Executive Director (p107): "Print proposal" on the workshop and proposal pages; A4 PDF with the
   letterhead, key facts, every section (final or as proposed), faculty / schedule / items tables; no covering note or
   signature boxes; print opens the PDF; viewers can download; none without a proposal. Made-up data only. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));d.on('dialog',x=>x.accept());
await d.goto(U);await d.waitForTimeout(1200);
const nav=async h=>{await d.evaluate(h=>{location.hash=h},h);await d.waitForTimeout(500)};
const txt=f=>{try{return cp.execFileSync('pdftotext',['-layout',f,'-'],{encoding:'utf8'})}catch(e){return''}};
// a workshop with a proposal: add a custom question and a long schedule so it runs to more pages
const w=await d.evaluate(()=>{const w=DB.workshops.find(x=>x.proposal)||DB.workshops[0];if(!w.proposal)w.proposal=exampleProposal();
 w.pfq.push({k:"extra1",t:"Made-up extra question",type:"short",section:"Other details",opts:[]});w.proposal.final.extra1="Made-up extra answer";
 const s=w.pfq.find(q=>q.type==="sched");if(s){const R=[];for(let i=0;i<30;i++)R.push({day:1+Math.floor(i/15),type:i%6===5?"break":"lecture",start:pbHM(480+30*(i%15)),end:pbHM(510+30*(i%15)),topic:"Made-up topic "+(i+1),by:"Example faculty 1"});w.proposal.final[s.k]=R}
 persist();return{id:w.id,title:w.title,fs:w.proposal.final.seats,ss:w.proposal.submitted.values.seats}});
await nav('#ws-'+w.id);
expect(await d.isVisible('[data-act="wsp-open"]'),'workshop page: "Print proposal" next to Proposal');
await d.click('[data-act="wsp-open"]');await d.waitForTimeout(300);
expect(await d.isVisible('#wsp-ver')&&!(await d.$('#wsp-note'))&&(await d.$$('#wsp-sg input[name="sg"]')).length===3,'the sheet: version and three signature tick boxes');
expect((await d.$$('#wsp-sg input[name="sg"]:checked')).length===0,'no signature ticked by default');
expect(!/affirmed/i.test(await d.textContent('#wsp-ver')),'version list: no "affirmed"');
let [x]=await Promise.all([d.waitForEvent('download',{timeout:30000}),d.click('.sheet [data-act="wsp-dl"]')]);
const fn=x.suggestedFilename();await x.saveAs(OUT+'ws-proposal.pdf');
expect(/^Workshop proposal - .+\.pdf$/.test(fn),'downloaded: '+fn);
let t=txt(OUT+'ws-proposal.pdf');
if(t){expect(/RAWALPINDI INSTITUTE OF CARDIOLOGY/.test(t)&&/Department of Medical Education and Training/.test(t)&&/WORKSHOP PROPOSAL/.test(t),'letterhead and title');
 expect(!/The Executive Director, Rawalpindi/.test(t)&&!/Subject/.test(t),'no covering note at the top');
 expect(!/affirmed/i.test(t)&&/Form RIC\/ME&T\/F-06/.test(t),'no "final version affirmed" line');
 expect(/Made-up extra question/.test(t)&&/Made-up extra answer/.test(t),'questions added to the form are printed too');
 expect(/Made-up topic 29/.test(t)&&/Facilitator/.test(t)&&/Day 2/.test(t),'programme schedule as a table, by day');
 expect(/Example faculty 2/.test(t)&&/Designation/.test(t),'faculty table');
 expect(!/Signature/.test(t)&&!/Approved with changes/.test(t)&&!/Remarks of the Executive Director/.test(t)&&!/APPROVAL/.test(t),'no signature boxes at the bottom');
 expect(/Page 1 of [2-9]/.test(t),'page numbers on a longer proposal')}
else console.log('note: pdftotext not available, text checks skipped');
cp.execFileSync('pdftoppm',['-png','-r','70',OUT+'ws-proposal.pdf',OUT+'ws-proposal']);
expect(/downloaded for the Executive Director/.test(await d.evaluate(id=>JSON.stringify(DB.workshops.find(x=>x.id===id).log),w.id)),'the workshop history notes the download');
// as proposed, no note, no signatures
const s=await d.evaluate(id=>{const w=DB.workshops.find(x=>x.id===id),a=wspDraw(w,{ver:'sub'}).output(),f=wspDraw(w,{}).output();
 return{subOk:a.includes('as proposed by the focal person'),finOk:!f.includes('affirmed')&&!f.includes('as proposed by the focal person')}},w.id);
expect(s.subOk&&s.finOk,'"As proposed" or the final version');
// signatures: only the ones ticked
const sg=await d.evaluate(id=>{const w=DB.workshops.find(x=>x.id===id);w.proposal.final.director="Dr. Made-up Course Director";DB.certCfg={sigs:[{n:"Dr. Made-up ED",t:"Executive Director",on:true},{n:"Dr. Made-up DME",t:"Director Medical Education and Training",on:true}]};
 const all=wspDraw(w,{sg:["cd","dme","ed"]}).output(),one=wspDraw(w,{sg:["ed"]}).output(),none=wspDraw(w,{}).output();
 return{all:['Course Director','Director Medical Education and Training','Executive Director','Dr. Made-up Course Director','Dr. Made-up ED','Dr. Made-up DME'].every(k=>all.includes(k)),
  one:one.includes('Dr. Made-up ED')&&!one.includes('Dr. Made-up DME')&&one.split('Date: ____').length===2,none:!none.includes('Dr. Made-up ED')&&!none.includes('Date: ____')}},w.id);
expect(sg.all,'all three signatories with names when ticked');expect(sg.one,'only the ticked signatory');expect(sg.none,'none ticked: no signatures');
// the sheet remembers the choice and passes it on
await nav('#ws-'+w.id);await d.click('[data-act="wsp-open"]');await d.waitForTimeout(200);await d.check('#wsp-sg input[value="ed"]');
[x]=await Promise.all([d.waitForEvent('download',{timeout:30000}),d.click('.sheet [data-act="wsp-dl"]')]);await x.saveAs(OUT+'ws-proposal-sg.pdf');
t=txt(OUT+'ws-proposal-sg.pdf');if(t)expect(/Dr\. Made-up ED/.test(t)&&/Executive Director/.test(t)&&!/Made-up DME/.test(t),'downloaded with the Executive Director signature only');
await d.click('[data-act="wsp-open"]');await d.waitForTimeout(200);expect(await d.isChecked('#wsp-sg input[value="ed"]'),'the tick is remembered next time');
expect(await d.inputValue('#wsp-sg [data-wspn="ed"]')==='Dr. Made-up ED','the Executive Director\'s name is in its box');
// a name typed on the sheet prints and is kept for next time
await d.fill('#wsp-sg [data-wspn="ed"]','Dr. Typed Executive Director');
[x]=await Promise.all([d.waitForEvent('download',{timeout:30000}),d.click('.sheet [data-act="wsp-dl"]')]);await x.saveAs(OUT+'ws-proposal-ed.pdf');
t=txt(OUT+'ws-proposal-ed.pdf');if(t)expect(/Dr\. Typed Executive Director/.test(t)&&!/Made-up ED/.test(t),'the typed Executive Director name prints');
expect(await d.evaluate(()=>DB.settings.wspNames&&DB.settings.wspNames.ed)==='Dr. Typed Executive Director','the name is saved for every proposal');
expect(await d.evaluate(id=>wspDraw(DB.workshops.find(x=>x.id===id),{sg:['ed']}).output().includes('Dr. Typed Executive Director'),w.id),'used without typing it again');
await d.click('[data-act="wsp-open"]');await d.waitForTimeout(200);
expect(await d.inputValue('#wsp-sg [data-wspn="ed"]')==='Dr. Typed Executive Director','the box shows the saved name next time');
await d.uncheck('#wsp-sg input[value="ed"]');await d.evaluate(()=>closeSheet());
// phone width: the name boxes fit
await d.setViewportSize({width:390,height:800});await d.click('[data-act="wsp-open"]');await d.waitForTimeout(300);
expect(await d.evaluate(()=>[...document.querySelectorAll('#wsp-sg [data-wspn]')].every(i=>i.getBoundingClientRect().right<=window.innerWidth+1)),'phone: name boxes fit the screen');
await d.evaluate(()=>closeSheet());await d.setViewportSize({width:1366,height:900});
// print opens the PDF
await nav('#ws-'+w.id);await d.evaluate(()=>{window.__wo=null;window.open=()=>{const o={close(){},location:{}};window.__wo=o;return o}});
await d.click('[data-act="wsp-open"]');await d.waitForTimeout(200);await d.click('.sheet [data-act="wsp-print"]');await d.waitForTimeout(1500);
expect(await d.evaluate(()=>window.__wo&&/^blob:/.test(String(window.__wo.location.href||''))),'Print opens the PDF to print');
// the proposal page
await nav('#prop-'+w.id);expect(await d.isVisible('main [data-act="wsp-open"]'),'proposal page: "Print proposal"');
// no proposal: no button
const w2=await d.evaluate(()=>{const w=DB.workshops.find(x=>!x.proposal);return w&&w.id});
if(w2){await nav('#ws-'+w2);expect(!(await d.$('[data-act="wsp-open"]')),'no proposal yet: no print button')}
// viewer can download
const viewer=await d.evaluate(()=>(DB.staff.find(s=>s.role==='Viewer')||{}).name);
if(viewer){await d.selectOption('#whoami',viewer);await d.waitForTimeout(300);await nav('#ws-'+w.id);
 expect(await d.isVisible('[data-act="wsp-open"]'),'viewer: the print button shows');await d.click('[data-act="wsp-open"]');await d.waitForTimeout(300);
 [x]=await Promise.all([d.waitForEvent('download',{timeout:30000}),d.click('.sheet [data-act="wsp-dl"]')]);expect(/\.pdf$/.test(x.suggestedFilename()),'viewer: can download the PDF')}
// phone
await d.setViewportSize({width:390,height:800});await nav('#ws-'+w.id);expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),'workshop page fits a phone (390)');
await b.close()})();
