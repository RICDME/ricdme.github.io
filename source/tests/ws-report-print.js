const path=require('path'),fs=require('fs'),cp=require('child_process');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Post-workshop report for the Executive Director (p114): every faculty member on the screen report, text copy and Excel;
   "Print report" makes an A4 PDF with the letterhead, summary, details, faculty table, programme, participation, feedback,
   accounts, remarks and the signatures ticked. Made-up data only. */
let bad=0;const expect=(ok,what)=>{if(!ok){bad++;console.log('ERR expected:',what)}else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>{bad++;console.log('ERR',e.message,(e.stack||'').slice(0,300))});d.on('dialog',x=>x.accept());
await d.goto(U);await d.waitForTimeout(1200);
const nav=async h=>{await d.evaluate(h=>{location.hash=h},h);await d.waitForTimeout(500)};
const txt=f=>{try{return cp.execFileSync('pdftotext',['-layout',f,'-'],{encoding:'utf8'})}catch(e){return''}};
// a finished workshop with a proposal, feedback, a facilitator only in the schedule and one added for certificates
const w=await d.evaluate(()=>{const w=DB.workshops.find(x=>x.proposal&&x.stage>=5)||DB.workshops.find(x=>x.proposal)||DB.workshops[0];if(!w.proposal)w.proposal=exampleProposal();
 w.stage=6;if(!(w.fbResp||[]).length)w.fbResp=exampleResponses(20);w.reg.attended=w.reg.attended||18;w.reg.registered=w.reg.registered||22;
 const f=w.pfq.find(q=>q.type==="roster"),s=w.pfq.find(q=>q.type==="sched");
 w.proposal.final[f.k]=[{name:"Dr. Made-up Lecturer",desig:"Associate Professor",inst:"Rawalpindi Institute of Cardiology",role:"Lecturer / speaker"},{name:"Dr. Made-up Visitor",desig:"Professor",inst:"Made-up Medical College",role:"Station facilitator"}];
 w.proposal.final[s.k]=[{day:1,type:"lecture",start:"09:00",end:"09:30",topic:"Made-up opening lecture",by:"Dr. Made-up Lecturer"},{day:1,type:"break",start:"09:30",end:"09:45"},{day:1,type:"hands",start:"09:45",end:"11:00",topic:"Made-up skills station",by:"Dr. Made-up Schedule Only"}];
 w.proposal.final.director="Dr. Made-up Course Director";w.director="Dr. Made-up Course Director";w.proposal.final.focal="Dr. Made-up Focal";w.focal="Dr. Made-up Focal";
 certOf(w).extra.push({name:"Dr. Made-up Cert Faculty",group:"faculty",role:"Moderator"});const fn=DB.faculty[0];w.proposal.final[s.k].push({day:1,type:"hands",start:"11:00",end:"11:30",topic:"Made-up second station",by:facName(fn)});w.proposal.final[f.k].push({name:facName(fn),desig:"",inst:"",role:"Station facilitator"});delete w.wrpNote;persist();return{id:w.id,fac:facName(fn),desig:fn.desig}});
// the list of faculty
const F=await d.evaluate(id=>wrpFaculty(DB.workshops.find(x=>x.id===id)).map(p=>p.name+'|'+p.roles.join(',')+'|'+p.sessions.join(',')),w.id);
expect(F[0].startsWith('Dr. Made-up Course Director|Course director')&&F[1].startsWith('Dr. Made-up Focal|Academic focal person'),'course director first, then the focal person');
expect(F.some(x=>/^Dr. Made-up Lecturer\|Lecturer \/ speaker\|Made-up opening lecture/.test(x)),'faculty from the proposal with the session they took');
expect(!F.some(x=>/Made-up Schedule Only/.test(x)),'a name only in the schedule is not listed (proposal faculty list only)');
expect(!F.some(x=>/Made-up Cert Faculty/.test(x))&&F.filter(x=>/Made-up Lecturer/.test(x)).length===1,'faculty added for certificates are not listed; nobody twice');
const ric=await d.evaluate(([id,fn])=>{const p=wrpFaculty(DB.workshops.find(x=>x.id===id)).find(p=>p.name===fn);return p&&wrpInst(p)+'|'+p.desig},[w.id,w.fac]);
expect(ric==='RIC|'+w.desig,'RIC faculty from the faculty list: RIC and their designation ('+ric+')');
expect(await d.evaluate(()=>wrpFacLine([{inst:PB_RIC},{inst:PB_RIC},{inst:'Made-up College'}]))==='3 faculty members (2 from RIC, 1 from another institution)'&&await d.evaluate(()=>wrpFacLine([{inst:PB_RIC},{inst:''}]))==='2 faculty members','faculty count line (split only when every institution is known)');
// screen report
await nav('#ws-'+w.id);
expect(await d.isVisible('#wrp-fac'),'the report panel has a faculty table');
const sh=await d.evaluate(()=>[...document.querySelectorAll('.report h4')].map(h=>h.textContent));
expect(sh.join('|')==='1 · Details|2 · Faculty and facilitators|3 · Participation|4 · Feedback|5 · Financial statement','sections numbered 1 to 5: '+sh.join(', '));
expect(/Dr. Made-up Visitor/.test(await d.textContent('#wrp-fac'))&&/Made-up Medical College/.test(await d.textContent('#wrp-fac')),'external faculty with their institution');
const rt=await d.evaluate(()=>document.getElementById('repsrc').value);
expect(/2\. FACULTY AND FACILITATORS/.test(rt)&&/Dr\. Made-up Visitor, Professor \(Made-up Medical College\)/.test(rt)&&/5\. FINANCIAL STATEMENT/.test(rt),'the text copy lists the faculty');
const xs=await d.evaluate(id=>EXPORTS.ws(id).sheets.map(s=>s.name),w.id);expect(xs.includes('Faculty')&&xs[0]==='Report','Excel has a Faculty sheet');
// the sheet and the PDF
await d.click('[data-act="wrp-open"]');await d.waitForTimeout(300);
expect(await d.isChecked('#wrp-sched')&&await d.isChecked('#wrp-cm')&&(await d.$$('#wrp-sg input[name="sg"]')).length===3,'sheet: schedule, comments, three signatures');
expect(await d.isChecked('#wrp-sg input[value="dme"]')&&!(await d.isChecked('#wrp-sg input[value="ed"]')),'by default only the Director signs (prepared by)');
await d.fill('#wrp-note','Made-up remark: run it again for house officers.');await d.fill('#wrp-sg [data-wrpn="dme"]','Dr. Made-up Director');
let [x]=await Promise.all([d.waitForEvent('download',{timeout:30000}),d.click('.sheet [data-act="wrp-dl"]')]);
const fn=x.suggestedFilename();await x.saveAs(OUT+'ws-report.pdf');expect(/^Workshop report - .+\.pdf$/.test(fn),'downloaded: '+fn);
let t=txt(OUT+'ws-report.pdf');
if(t){expect(/RAWALPINDI INSTITUTE OF CARDIOLOGY/.test(t)&&/Department of Medical Education and Training/.test(t)&&/POST-WORKSHOP REPORT/.test(t)&&/Final report/.test(t),'letterhead and title');
 expect(/SUMMARY/.test(t)&&/was held on/.test(t)&&/\d+ faculty members took part/.test(t.replace(/\s+/g,' ')),'summary paragraph with the faculty count');
 expect(/FACULTY AND FACILITATORS/.test(t)&&['Made-up Course Director','Made-up Focal','Made-up Lecturer','Made-up Visitor'].every(n=>t.includes(n))&&!t.includes('Made-up Cert Faculty'),'the proposal\'s faculty in the PDF, not those added for certificates');
 expect(/Designation/.test(t)&&/Associate Professor/.test(t)&&/Made-up Medical/.test(t)&&/Sessions/.test(t),'faculty table with designation, institution and sessions');
 expect(/PROGRAMME DELIVERED/.test(t)&&/Made-up opening lecture/.test(t),'programme delivered');
 expect(/PARTICIPATION/.test(t)&&/Attended/.test(t)&&/Certificates issued/.test(t),'participation');
 expect(/FEEDBACK/.test(t)&&/Average out of 5/.test(t),'feedback with rated items');
 expect(/FINANCIAL STATEMENT/.test(t)&&/Total income/.test(t)&&/Net (income|loss)/.test(t),'financial statement');
 expect(/REMARKS AND RECOMMENDATIONS/.test(t)&&/Made-up remark/.test(t),'remarks typed on the sheet');
 expect(/Dr\. Made-up Director/.test(t)&&/Director Medical Education and Training/.test(t)&&!/Executive Director\s*\n\s*Date/.test(t),'the Director signs; the Executive Director not ticked');
 expect(/Page 1 of [2-9]/.test(t),'page numbers')}
else console.log('note: pdftotext not available, text checks skipped');
try{cp.execFileSync('pdftoppm',['-png','-r','70',OUT+'ws-report.pdf',OUT+'ws-report'])}catch(e){}
const st=await d.evaluate(id=>{const w=DB.workshops.find(x=>x.id===id);return{note:w.wrpNote,dme:DB.settings.wspNames&&DB.settings.wspNames.dme,log:JSON.stringify(w.log)}},w.id);
expect(st.note==='Made-up remark: run it again for house officers.','remarks kept with the workshop');expect(st.dme==='Dr. Made-up Director','the Director\'s name kept for next time');
expect(/Report downloaded for the Executive Director/.test(st.log),'the workshop history notes the download');
// options off
const off=await d.evaluate(id=>{const w=DB.workshops.find(x=>x.id===id),o=wrpDraw(w,{sched:false,comments:false,note:''}).output(),a=wrpDraw(w,{}).output();
 return{noSched:!o.includes('PROGRAMME DELIVERED'),noNote:!o.includes('REMARKS'),sched:a.includes('PROGRAMME DELIVERED')}},w.id);
expect(off.noSched&&off.noNote&&off.sched,'schedule and remarks left out when not wanted');
// odd workshop: no proposal, no feedback, no registrations
const odd=await d.evaluate(()=>{const w={id:'wzz',title:'Made-up bare workshop',month:'2026-10',date:'2026-10-10',dept:'Cardiology',stage:5,reg:{registered:0,paid:0,attended:0},certs:0,expenses:[],incomes:[],log:[],pfq:[],fbq:[]};
 try{const o=wrpDraw(w,{}).output();return o.includes('Draft report')&&o.includes('No faculty were recorded')}catch(e){return 'ERR '+e.message}});
expect(odd===true,'a workshop with nothing recorded still prints: '+odd);
// print opens the PDF
await nav('#ws-'+w.id);await d.evaluate(()=>{window.__wo=null;window.open=()=>{const o={close(){},location:{}};window.__wo=o;return o}});
await d.click('[data-act="wrp-open"]');await d.waitForTimeout(200);
expect(await d.inputValue('#wrp-note')==='Made-up remark: run it again for house officers.'&&await d.inputValue('#wrp-sg [data-wrpn="dme"]')==='Dr. Made-up Director','the sheet opens with the remarks and name kept');
await d.click('.sheet [data-act="wrp-print"]');await d.waitForTimeout(1500);
expect(await d.evaluate(()=>window.__wo&&/^blob:/.test(String(window.__wo.location.href||''))),'Print opens the PDF to print');
// viewer
const viewer=await d.evaluate(()=>(DB.staff.find(s=>s.role==='Viewer')||{}).name);
if(viewer){await d.selectOption('#whoami',viewer);await d.waitForTimeout(300);await nav('#ws-'+w.id);
 expect(await d.isVisible('[data-act="wrp-open"]'),'viewer: the print button shows');await d.click('[data-act="wrp-open"]');await d.waitForTimeout(300);
 [x]=await Promise.all([d.waitForEvent('download',{timeout:30000}),d.click('.sheet [data-act="wrp-dl"]')]);expect(/\.pdf$/.test(x.suggestedFilename()),'viewer: can download the PDF')}
// phone
await d.setViewportSize({width:390,height:800});await nav('#ws-'+w.id);expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),'workshop page fits a phone (390)');
await d.click('[data-act="wrp-open"]');await d.waitForTimeout(300);
expect(await d.evaluate(()=>[...document.querySelectorAll('#wrp-sg [data-wrpn],#wrp-note')].every(i=>i.getBoundingClientRect().right<=window.innerWidth+1)),'phone: the sheet fits the screen');
await b.close();if(bad)process.exit(1)})();
