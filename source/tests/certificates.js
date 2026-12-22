const path=require('path'),fs=require('fs');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Certificates issued (p117): menu "Certificates" (#certs) lists every certificate from every workshop and exam
   with its serial number; search, filters, by workshop or exam, same serial twice flagged, print and Excel.
   Made-up names and serial numbers. */
const expect=(ok,what)=>{console.log(ok?'ok:':'ERR expected:',what);if(!ok)process.exitCode=1};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900}});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,300))});
await d.goto(U);await d.waitForTimeout(1200);
const S=await d.evaluate(()=>{DB.workshops.forEach(w=>{if(w.cert)w.cert.issued=[]});DB.exams.forEach(x=>{if(x.cert)x.cert.issued=[]});
 const[w1,w2]=DB.workshops,x=DB.exams[0];const c=o=>certOf(o);
 const iss=(o,L)=>{c(o).issued=L.map(([serial,name,group,role,date])=>({key:group+':'+name,serial,name,group,role,date,at:date+'T09:00:00.000Z',by:'Made Up Officer'}))};
 iss(w1,[['RIC/DME/2026/A-001','Dr. Alpha Madeup','participant','Participant','2026-03-10'],['RIC/DME/2026/A-002','Dr. Beta Madeup','participant','Participant','2026-03-10'],['RIC/DME/2026/A-003','Dr. Gamma Facilitator','faculty','Facilitator','2026-03-10']]);
 iss(w2,[['RIC/DME/2025/B-001','Dr. Delta Madeup','participant','Participant','2025-11-02'],['RIC/DME/2026/A-002','Dr. Epsilon Madeup','organiser','Organiser','2025-11-02']]);
 c(x).issued=[{key:'merit:z',serial:'RIC/DME/2026/X-001',name:'Dr. Zeta Topscorer',group:'merit',role:'First position',spec:'Cardiology',year:2,marks:88,date:'2026-06-20',by:'Made Up Officer'}];
 persist();location.hash='#certs';return{w1:w1.title,w2:w2.title,x:[x.title,x.session].filter(Boolean).join(' '),w1id:w1.id}});
await d.waitForTimeout(700);
const txt=async q=>(await d.$(q))?(await d.textContent(q)).replace(/\s+/g,' '):'';
expect(await d.$$eval('nav a[href="#certs"], [data-nav="certs"], a[href="#certs"]',x=>x.length)>0,'"Certificates" in the menu');
expect(/Certificates issued/.test(await txt('h2')),'page heading');
expect(await txt('#crt-n')==='6','6 certificates counted: '+await txt('#crt-n'));
let rows=await d.$$eval('#crt-tbl tbody tr',r=>r.map(x=>[...x.cells].map(c=>c.textContent.trim())));
expect(rows.length===6&&/X-001/.test(rows[0][1])&&rows[0][3].startsWith('Merit'),'newest first: the merit certificate on top: '+rows.map(r=>r[1].slice(0,20)).join(' | '));
expect(rows.some(r=>/Gamma Facilitator/.test(r[2])&&r[3].startsWith('Faculty')&&/Facilitator/.test(r[3])),'faculty certificate shown with its kind');
expect(rows.find(r=>/Zeta/.test(r[2]))[3].includes('Cardiology')&&rows.find(r=>/Zeta/.test(r[2]))[3].includes('88%'),'merit row: specialty and marks');
expect(await d.isVisible('#crt-dups')&&/A-002/.test(await txt('#crt-dups'))&&(await d.$$('tr.crt-dup')).length===2,'the same serial on two certificates is flagged');
// search
await d.fill('#crt-q','beta');await d.waitForTimeout(700);
rows=await d.$$eval('#crt-tbl tbody tr',r=>r.map(x=>x.cells[2].textContent.trim()));
expect(rows.length===1&&/Beta/.test(rows[0])&&/1 of 6/.test(await txt('#crt-count')),'search by name: '+rows.join(','));
expect(await d.evaluate(()=>document.activeElement&&document.activeElement.id)==='crt-q','search box keeps the cursor while typing');
await d.fill('#crt-q','B-001');await d.waitForTimeout(700);
expect((await d.$$('#crt-tbl tbody tr')).length===1&&/Delta/.test(await txt('#crt-tbl tbody')),'search by serial number');
await d.fill('#crt-q','');await d.waitForTimeout(700);
// filters
await d.selectOption('#crt-t','ex');await d.waitForTimeout(300);
expect((await d.$$('#crt-tbl tbody tr')).length===1,'type: examinations only');
await d.selectOption('#crt-t','');await d.selectOption('#crt-g','participant');await d.waitForTimeout(300);
expect((await d.$$('#crt-tbl tbody tr')).length===3,'kind: participants only (3)');
await d.selectOption('#crt-g','');await d.selectOption('#crt-y','2025');await d.waitForTimeout(300);
expect((await d.$$('#crt-tbl tbody tr')).length===2,'year of issue 2025 (2)');
await d.selectOption('#crt-y','');await d.selectOption('#crt-s','ser');await d.waitForTimeout(300);
rows=await d.$$eval('#crt-tbl tbody tr',r=>r.map(x=>x.cells[1].textContent.trim().slice(0,18)));
expect(rows[0].startsWith('RIC/DME/2025/B-001'),'by serial number: '+rows.join(' | '));
// links
const lk=await d.$eval('#crt-tbl tbody tr:first-child td:nth-child(5) a',a=>a.getAttribute('href'));
expect(/^#cert(x)?-/.test(lk),'the workshop or exam opens its certificates page: '+lk);
// by workshop or exam
await d.click('[data-crtab="prog"]');await d.waitForTimeout(300);
const P=await d.$$eval('#crt-prog tbody tr',r=>r.map(x=>[...x.cells].map(c=>c.textContent.trim())));
const p1=P.find(r=>r[0].includes(S.w1));
expect(P.length===3&&p1&&p1[2]==='3'&&/A-001 to RIC\/DME\/2026\/A-003/.test(p1[3]),'by workshop or exam: 3 rows, first workshop 3 issued, A-001 to A-003: '+(p1||[]).join(' | '));
await d.screenshot({path:OUT+'certificates-prog.png',fullPage:true});
await d.click('[data-crtab="all"]');await d.waitForTimeout(300);
await d.screenshot({path:OUT+'certificates.png',fullPage:true});
// print
const html=await d.evaluate(()=>{let out='';const o=window.open;window.open=()=>({document:{write:h=>{out+=h},close:()=>{}}});try{crtPrint()}finally{window.open=o}return out});
expect(/CERTIFICATE REGISTER/.test(html)&&/Zeta Topscorer/.test(html)&&/RIC\/DME\/2025\/B-001/.test(html),'printout has the register');
// Excel
const xl=await d.evaluate(()=>{const x=EXPORTS.certs();return{f:x.file,n:x.sheets.length}});
expect(xl.f==='Certificate register'&&xl.n===2,'Excel: two sheets');
// link from the workshop's certificates page and the workshops list
await d.evaluate(id=>{location.hash='#cert-'+id},S.w1id);await d.waitForTimeout(600);
expect(!!(await d.$('a[href="#certs"].btn')),'workshop certificates page links to all certificates');
await d.evaluate(()=>{location.hash='#workshops'});await d.waitForTimeout(600);
expect(!!(await d.$('.head a[href="#certs"]')),'workshops page links to certificates issued');
// the top search finds a certificate by serial number
await d.evaluate(()=>{UI.gq='X-001';location.hash='#search';render()});await d.waitForTimeout(600);
expect(/Certificates · 1/.test(await txt('#srch-certs'))&&/Zeta Topscorer/.test(await txt('#srch-certs')),'search: certificate found by its serial number');
await d.evaluate(()=>{UI.gq=''});
// phone
await d.setViewportSize({width:390,height:844});await d.evaluate(()=>{location.hash='#certs'});await d.waitForTimeout(600);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),'fits a phone screen');
expect(!errs.length,'no page errors');
await b.close()})();
