const path=require('path'),fs=require('fs');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Form builder (p111): every question form is edited the same way: sections with a title and description, cards that
   fold, new question types (Yes / No, Email, Mobile, CNIC, Rating grid), letter and number limits, moving questions
   between sections, copying questions from another form; the filled form shows section descriptions and a rating
   table and checks emails; works at phone width. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900}});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,300))});d.on('dialog',x=>{errs.push('dialog '+x.message());x.accept()});
await d.goto(U);await d.waitForTimeout(1200);
// a workshop with a short made-up feedback form in two sections
await d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WX1');w.fbq=[Q('a1','Overall rating','scale',{section:'About the day',req:true}),Q('a2','Venue','mc',{opts:['Good','Poor'],section:'About the day'}),Q('b1','Comments','para',{section:'Anything else'})];persist()});
await d.evaluate(()=>{location.hash='#fbedit-WX1'});await d.waitForTimeout(500);
expect(await d.$$eval('.fe-sec',x=>x.length)===2,'two sections drawn as blocks');
expect(await d.$$eval('.fe-sec [data-sf="t"]',x=>x.map(i=>i.value).join('|'))==='About the day|Anything else','section titles in boxes');
expect(await d.$$eval('.fe-outline [data-act="fe-jump"]',x=>x.length)===2,'outline of the sections');
expect(await d.$$eval('.qcard',x=>x.length)===3&&await d.$$eval('.qcard .fe-body',x=>x.length)===3,'short form: every card open');
// fold and unfold
await d.click('[data-act="fe-none"]');await d.waitForTimeout(150);
expect(await d.$$eval('.qcard .fe-body',x=>x.length)===0&&await d.$$eval('.qcard.fe-closed',x=>x.length)===3,'Collapse all: one line per question');
await d.click('.qcard[data-qk="a2"] [data-act="fe-open"]');await d.waitForTimeout(150);
expect(await d.$$eval('.qcard .fe-body',x=>x.length)===1,'one card opens on its own');
await d.click('[data-act="fe-all"]');await d.waitForTimeout(150);
expect(await d.$$eval('.qcard .fe-body',x=>x.length)===3,'Expand all');
// section description; rename a section
await d.fill('.fe-sec[data-si="0"] [data-sf="d"]','Made-up description of the first section.');
await d.fill('.fe-sec[data-si="1"] [data-sf="t"]','Your comments');
// add a section with an email question
await d.click('[data-act="fe-sadd"][data-si="1"]');await d.waitForTimeout(200);
expect(await d.$$eval('.fe-sec',x=>x.length)===3,'Add section below: a third section with a new question');
await d.fill('.fe-sec[data-si="2"] [data-sf="t"]','Contact details');
let last=await d.$$('.fe-sec[data-si="2"] .qcard');
await (await last[0].$('[data-qf="t"]')).fill('Your email');
await (await last[0].$('[data-qf="ftype"]')).selectOption('email');await d.waitForTimeout(200);
expect(await d.evaluate(()=>{const q=UI.fd.qs.find(x=>x.t==='Your email');return q&&q.type==='short'&&q.fmt==='email'&&q.section==='Contact details'}),'Email type: a short answer checked as an email, in the new section');
expect(await d.evaluate(()=>UI.fd.qs.some(q=>q.section==='Your comments')&&!UI.fd.qs.some(q=>q.section==='Anything else')),'renamed section kept on its questions');
// Yes / No, mobile, number limits, letter limit
const addHere=async(si,text,type)=>{await d.click(`[data-act="fe-add"][data-si="${si}"]`);await d.waitForTimeout(150);const c=await d.$$(`.fe-sec[data-si="${si}"] .qcard`);const k=c[c.length-1];await (await k.$('[data-qf="t"]')).fill(text);await (await k.$('[data-qf="ftype"]')).selectOption(type);await d.waitForTimeout(150)};
await addHere(2,'Mobile number','mobile');await addHere(0,'Would you come again?','yn');await addHere(0,'Years in training','num');
await d.fill('.qcard:has([value="Years in training"]) [data-qf="lo"]','1');await d.fill('.qcard:has([value="Years in training"]) [data-qf="hi"]','6');
await d.fill('.qcard[data-qk="b1"] [data-qf="maxc"]','200');
// rating grid with three statements
await addHere(0,'Grid','grid');
const gk=await d.evaluate(()=>UI.fd.qs.find(q=>q.grid).k);
await d.fill(`.qcard[data-qk="${gk}"] [data-qf="gt"]`,'Rate the sessions');
await d.fill(`.qcard[data-qk="${gk}"] [data-qf="rows"]`,'Session one\nSession two\nSession three');
await d.click('[data-act="fe-all"]');await d.waitForTimeout(150);
expect(await d.evaluate(()=>{const g=UI.fd.qs.filter(q=>q.grid);return g.length===3&&g.every(q=>q.type==='scale'&&q.grid===g[0].grid)}),'Rating grid: three statements on one scale');
expect(await d.$$eval('.qcard[data-grid]',x=>x.length)===1,'the grid is one card');
// move the comments question up into the first section, and a question down across a section edge
await d.click('.qcard[data-qk="b1"] [data-act="fe-up"]');await d.waitForTimeout(150);
expect(await d.evaluate(()=>UI.fd.qs.find(q=>q.k==='b1').section==='About the day'),'↑ on the first question of a section moves it to the end of the section above');
await d.click('.qcard[data-qk="b1"] [data-act="fe-down"]');await d.waitForTimeout(150);
expect(await d.evaluate(()=>UI.fd.qs.find(q=>q.k==='b1').section==='Your comments'),'↓ moves it back');
// Section select
await d.selectOption('.qcard[data-qk="a2"] [data-qf="sec"]','1');await d.waitForTimeout(150);
expect(await d.evaluate(()=>UI.fd.qs.find(q=>q.k==='a2').section==='Your comments'),'Section select moves a question');
// save
await d.click('[data-act="fe-save"]');await d.waitForTimeout(400);
const W=await d.evaluate(()=>DB.workshops.find(x=>x.id==='WX1').fbq);
expect(W.length===10,'saved: 10 questions ('+W.length+')');
expect(W[0].section==='About the day'&&W[0].secD==='Made-up description of the first section.','section description kept on the first question');
expect(W.filter(q=>q.secD).length===1,'only one section has a description');
const secOrder=[...new Set(W.map(q=>q.section))];expect(secOrder.join('|')==='About the day|Your comments|Contact details','questions in section order: '+secOrder.join('|'));
const G=W.filter(q=>q.grid);expect(G.length===3&&G[0].gridT==='Rate the sessions'&&!G[1].gridT,'grid title on the first row only');
expect(W.find(q=>q.t==='Mobile number').fmt==='mobile'&&W.find(q=>q.t==='Years in training').lo===1&&W.find(q=>q.t==='Years in training').hi===6&&W.find(q=>q.k==='b1').maxc===200,'limits and formats saved');
const yn=W.find(q=>q.t==='Would you come again?');expect(yn.type==='mc'&&yn.opts.join()==='Yes,No','Yes / No saved as a choice of Yes and No');
// the filled form: description, rating table, checks
const F=await d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WX1');const div=document.createElement('form');div.id='fbtest';div.innerHTML=formHtml(w.fbq,{},'z_');document.body.appendChild(div);
 const r={secd:div.querySelector('.pfsec .secd')?.textContent,grid:div.querySelectorAll('.qgt tbody tr').length,gt:div.querySelector('.qrgrid .qt')?.textContent,mail:div.querySelector('[name="z_'+w.fbq.find(q=>q.fmt==='email').k+'"]').type,max:div.querySelector('[name="z_b1"]').maxLength,
  nmin:div.querySelector('[name="z_'+w.fbq.find(q=>q.t==='Years in training').k+'"]').min};
 div.querySelector('[name="z_'+w.fbq.find(q=>q.fmt==='email').k+'"]').value='not-an-email';div.querySelector('[name="z_'+w.fbq.find(q=>q.fmt==='mobile').k+'"]').value='12345';
 div.querySelector('[name="z_'+w.fbq.find(q=>q.t==='Years in training').k+'"]').value='9';
 const g=w.fbq.filter(q=>q.grid);div.querySelector(`[name="z_${g[1].k}"][value="4"]`).checked=true;
 const o=formRead(div,w.fbq,'z_');r.miss=o.missing.map(m=>m.t).join(' | ');r.gv=o.vals[g[1].k];div.remove();return r});
expect(F.secd==='Made-up description of the first section.','form: section description under the heading');
expect(F.grid===3&&/Rate the sessions/.test(F.gt||''),'form: one rating table with three rows');
expect(F.mail==='email'&&F.max===200&&F.nmin==='1','form: email box, letter limit and number limits');
expect(/valid email/.test(F.miss)&&/mobile number/.test(F.miss)&&/6 or less/.test(F.miss),'form: wrong email, mobile and number are refused: '+F.miss);
expect(F.gv===4,'form: a rating table answer is read like a rating');
// a training feedback round: same editor, copy questions from a standard set, delete a section
await d.evaluate(()=>{const r={id:'TFT1',title:'Made-up round',from:'2026-12-01',to:'2026-12-31',open:false,q:[Q('x1','How is it going?','scale',{section:'General'})],done:{},resp:[],log:[]};(DB.tfb=DB.tfb||[]).push(r);persist();location.hash='#tfedit-TFT1'});await d.waitForTimeout(500);
expect(await d.$$eval('.fe-sec',x=>x.length)===1&&await d.isVisible('[data-act="fe-copy"]'),'training feedback uses the same editor');
await d.click('[data-act="fe-copy"]');await d.waitForTimeout(200);
const opts=await d.$$eval('#fe-src option',x=>x.map(o=>o.textContent));
expect(opts.some(t=>/Standard training feedback \(detailed\)/.test(t))&&opts.some(t=>/feedback/.test(t)&&/·/.test(t)),'copy from: standard sets and other workshops\' forms');
await d.selectOption('#fe-src','std:tfs');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
const n1=await d.evaluate(()=>UI.fd.qs.length);expect(n1>5,'standard questions added after the question here ('+n1+')');
expect(await d.evaluate(()=>new Set(UI.fd.qs.map(q=>q.k)).size===UI.fd.qs.length),'copied questions get their own keys');
const ns=await d.$$eval('.fe-sec',x=>x.length);
await d.click('.fe-sec[data-si="0"] [data-act="fe-sdel"]');await d.waitForTimeout(200);
expect(/Delete section/.test(await d.textContent('.sheet'))&&await d.$$eval('.fe-sec',x=>x.length)===ns,'Delete section asks first in a side panel');
await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
expect(await d.$$eval('.fe-sec',x=>x.length)===ns-1&&await d.evaluate(()=>!UI.fd.qs.some(q=>q.k==='x1')),'Delete section removes it with its questions');
await d.click('[data-act="fe-save"]');await d.waitForTimeout(400);
expect(await d.evaluate(()=>DB.tfb.find(r=>r.id==='TFT1').q.length)===n1-1,'round questions saved');
// registration form editor keeps its description box
await d.evaluate(()=>{location.hash='#rgedit-W01'});await d.waitForTimeout(500);
expect(await d.isVisible('#fe-desc')&&await d.$$eval('.fe-sec',x=>x.length)>=1,'registration editor: description box and sections');
// proposal editor offers the schedule types
await d.evaluate(()=>{location.hash='#pfedit-W01'});await d.waitForTimeout(500);await d.click('[data-act="fe-all"]');await d.waitForTimeout(300);
expect(await d.$$eval('[data-qf="ftype"] option[value="sched"]',x=>x.length)>0,'proposal editor: programme schedule type offered');
// phone width
await d.setViewportSize({width:390,height:844});await d.evaluate(()=>{location.hash='#fbedit-WX1'});await d.waitForTimeout(500);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=391),'phone: the editor fits the screen');
await d.screenshot({path:OUT+'form-builder-phone.png'});
await d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WX1');document.getElementById('main').innerHTML='<form class="panel">'+formHtml(w.fbq,{},'p_')+'</form>'});await d.waitForTimeout(200);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=391),'phone: the rating table fits the screen');
await d.screenshot({path:OUT+'form-builder-grid-phone.png'});
expect(!errs.length,'no page errors');
await b.close()})();
