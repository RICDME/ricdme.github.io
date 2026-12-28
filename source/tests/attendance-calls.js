const path=require('path'),fs=require('fs');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Attendance report: who to call for an explanation (p113). Absent 3 or more times in a calendar month, or late
   3 or more times, at the top of the Report tab and of the daily report; highlighted in the department; counted
   from the 1st of the month even when the report is shorter; one department's print and Excel.
   Made-up machine numbers and punches, in last month so the test does not depend on today's date. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900}});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,300))});
await d.goto(U);await d.waitForTimeout(1200);
/* last month, days 1 to 12, no off days:
   A absent on the 3rd, 5th and 8th (3 absences: call)   B absent on the 4th, late (08:30) on the 6th, 7th and 9th
   C on time every day   D (another department) on time every day; everyone else has no machine number */
const S=await d.evaluate(()=>{DB.settings.bio={...(DB.settings.bio||{}),off:[]};DB.settings.bioHol=[];const t=new Date(TODAY.getFullYear(),TODAY.getMonth()-1,1),M=iso(t).slice(0,7),days=[...Array(12)].map((_,i)=>M+'-'+String(i+1).padStart(2,'0'));
 const ok=p=>days.every(D=>!bioWhy(p,D));const by={};surPop().filter(ok).forEach(p=>{(by[p.spec]=by[p.spec]||[]).push(p)});
 const specs=Object.keys(by).filter(s=>by[s].length>=3),spec=specs[0],spec2=Object.keys(by).find(s=>s!==spec);const[a,bb,c]=by[spec],e=by[spec2][0];
 DB.pgts.forEach(p=>{p.bioNo=''});a.bioNo='971';bb.bioNo='972';c.bioNo='973';e.bioNo='974';
 DB.bioex=[];DB.bioduty=[];DB.biorev=[];DB.leaves=DB.leaves.filter(l=>![a,bb,c,e].some(p=>p.id===l.pid));
 DB.settings.bio={...(DB.settings.bio||{}),off:[],mc:{start:'08:00',grace:10},brd:{from:days[0]}};DB.settings.bioHol=[];
 DB.settings.bioFocal={[spec]:{name:'Dr. Focal Madeup',mobile:'03001234567'}};
 const P=(u,D,t)=>DB.bioLocal.push({u,t:D+' '+t+':00'});DB.bioLocal=[];
 days.forEach((D,i)=>{const n=i+1;if(![3,5,8].includes(n))P('971',D,'08:00');if(n!==4)P('972',D,[6,7,9].includes(n)?'08:30':'08:00');P('973',D,'07:55');P('974',D,'08:01')});
 BIO.key='';persist();recompute();const o=p=>({id:p.id,name:p.name});return{M,days,spec,spec2,a:o(a),b:o(bb),c:o(c),e:o(e)}});
const txt=async q=>(await d.$(q))?(await d.textContent(q)).replace(/\s+/g,' '):'';
const open=async(f,t)=>{await d.evaluate(([f,t])=>{location.hash='#bio';UI.bioView='range';UI.rgF=f;UI.rgT=t;UI.bioSp='';UI.bioWh='';UI.bioQ='';UI.xsDep='';render()},[f,t]);await d.waitForTimeout(900);await d.evaluate(()=>render());await d.waitForTimeout(500)};
// the whole period
await open(S.days[0],S.days[11]);
expect(await d.isVisible('#xs-top'),'Report tab: the summary is at the top');
const top=await d.evaluate(()=>{const r=document.querySelector('#mc-report'),x=document.querySelector('#xs-top'),s=document.querySelector('#mc-sum');return{before:!!(x&&s&&(x.compareDocumentPosition(s)&Node.DOCUMENT_POSITION_FOLLOWING)),tiles:[...x.querySelectorAll('.xs-tile')].map(t=>t.textContent.replace(/\s+/g,' ').trim())}});
expect(top.before,'the summary comes before the department table');
expect(top.tiles.join('|')==='4 absences|2 PGTs absent|3 late arrivals|1 PGT late','totals: absences, PGTs absent, late arrivals, PGTs late: '+top.tiles.join(' | '));
let ab=await txt('#xs-abs'),la=await txt('#xs-late');
expect(ab.includes(S.a.name)&&!ab.includes(S.b.name)&&/3, 5, 8/.test(ab),'absent 3 or more times: only A, with the dates 3, 5, 8');
expect(/Absent 3 or more times in .* call for an explanation/.test(await txt('.xs-abs h4')),'the heading says to call for an explanation: '+await txt('.xs-abs h4'));
expect(la.includes(S.b.name)&&!la.includes(S.a.name)&&/6 \(08:30\), 7 \(08:30\), 9 \(08:30\)/.test(la),'late 3 or more times: only B, with the times');
const sec=`.mc-sec[data-mcsec="${S.spec}"]`;
const hi=await d.evaluate(([sec,a,b])=>{const row=(cls,n)=>[...document.querySelectorAll(sec+' .'+cls+' tbody tr')].find(r=>r.textContent.includes(n));const ra=row('mc-abs',a),rb=row('mc-abs',b),rl=row('mc-late',b);
 return{a:ra&&ra.classList.contains('xs-hi')&&/3 absences this month · call/.test(ra.textContent),b:rb&&!rb.classList.contains('xs-hi'),l:rl&&rl.classList.contains('xs-hi')&&/3 times late this month/.test(rl.textContent)}},[sec,S.a.name,S.b.name]);
expect(hi.a,'in the department: A highlighted, "3 absences this month · call"');
expect(hi.b,'B (absent once) not highlighted in the absent table');
expect(hi.l,'B highlighted in the late table: "3 times late this month"');
await (await d.$('#mc-report')).screenshot({path:OUT+'attendance-calls-report.png'});
// a shorter report still counts the month from the 1st
await open(S.days[7],S.days[11]);
ab=await txt('#xs-abs');expect(ab.includes(S.a.name)&&/3, 5, 8/.test(ab),'report of the 8th to the 12th: A still listed with 3 absences this month (counted from the 1st)');
expect(/^1 absence1 PGT absent/.test(await txt('#xs-top .xs-tiles')),'its totals count only its own dates (1 absence): '+await txt('#xs-top .xs-tiles'));
// one department: print and Excel
await open(S.days[0],S.days[11]);
expect(await d.isVisible('#xs-dep')&&(await d.$$eval('#xs-dep option',o=>o.map(x=>x.value))).includes(S.spec2),'Department choice beside Print and Excel');
const pr=dep=>d.evaluate(dep=>{let out='';const o=window.open;window.open=()=>({document:{write:h=>{out+=h},close:()=>{}}});try{if(dep!=null){UI.xsDep=dep}mcPrint()}finally{window.open=o}return out},dep);
let html=await pr('');
expect(html.includes(S.a.name)&&html.includes(S.e.name)&&/Absent 3 or more times/.test(html)&&html.indexOf('id="xs-top"')<html.indexOf('id="mc-sum"'),'printout: the summary first, then the departments');
expect(!/break-inside:avoid-page/.test(html)&&/font:10\.5px/.test(html),'printout is compact (smaller type, no forced page breaks)');
{const pg=await ctx.newPage();await pg.setContent(html.replace(/<script>print\(\)<\/script>/,''));await pg.screenshot({path:OUT+'attendance-calls-print.png',fullPage:true});await pg.close()}
html=await pr(S.spec2);
expect(html.includes(S.e.name)&&!html.includes(S.a.name)&&html.includes('PGT attendance report - '+S.spec2.replace(/&/g,'&amp;')),'one department\'s printout has only that department');
await d.selectOption('#xs-dep',S.spec2);
let X=await d.evaluate(()=>{const x=EXPORTS.bio();return{file:x.file,names:x.sheets.map(s=>s.name),raw:JSON.stringify(x.sheets)}});
expect(X.file.endsWith(' - '+S.spec2)&&X.names[0]==='Call for explanation'&&!X.raw.includes(S.a.name)&&X.raw.includes(S.e.name),'Excel for one department: file named, only that department ('+X.file+')');
await d.selectOption('#xs-dep','');
X=await d.evaluate(()=>{const x=EXPORTS.bio();return{names:x.sheets.map(s=>s.name),call:JSON.stringify(x.sheets[0])}});
expect(X.names[0]==='Call for explanation'&&X.call.includes(S.a.name)&&X.call.includes(S.b.name)&&/Absent 3 or more times/.test(X.call)&&/Late 3 or more times/.test(X.call),'Excel: first sheet "Call for explanation" with A (absent) and B (late)');
// print one department from its own section
html=await d.evaluate(sp=>{let out='';const o=window.open;window.open=()=>({document:{write:h=>{out+=h},close:()=>{}}});try{document.querySelector(`[data-xsdp="${CSS.escape(sp)}"]`).click()}finally{window.open=o}return out},S.spec);
expect(html.includes(S.a.name)&&!html.includes(S.e.name),'"Print" on a department prints that department only');
// the daily report: the 8th, A's third absence
await d.evaluate(D=>{brevSpecs().forEach(s=>{const r=brdFind(s,D)||brdMake(s,D);brdApply(r)});UI.brD=D;location.hash='#bio';UI.bioView='week';UI.xsDep='';render()},S.days[7]);await d.waitForTimeout(900);await d.evaluate(()=>render());await d.waitForTimeout(500);
expect(!!(await d.$('#brd-rep #dms')),'daily report panel: the report for the MS is shown');
let tl=await txt('#brd-rep .dms-tiles');expect(/1 25% ?absent/.test(tl)&&/3 75% ?present on time/.test(tl)&&/0 0% ?late/.test(tl),'tiles with percentages: 3 (75%) on time, 0 (0%) late, 1 (25%) absent ('+tl+')');
let pl=await txt('#brd-rep #dms-pcl');expect(/Of 4 PGTs on duty: 75% present \(75% on time, 0% late\) and 25% absent/.test(pl),'the line under the tiles: '+pl);
let da=await txt('#brd-rep #dms-abs');
expect(da.includes(S.a.name)&&da.includes(S.spec)&&/3 \(3, 5, 8\)/.test(da)&&/3 or more/.test(da),'1. absent that day: A, department, absences this month 3 (3, 5, 8), flagged: '+da);
expect(!/review|by the department/i.test(da)&&(await d.$$('#brd-rep #dms-abs th')).length===(await d.$$('#brd-rep #dms-abs tbody tr:first-child td')).length,'absent table: no column about the department\'s review');
expect(/1\. Absent without leave · 1 PGT · call for an explanation/.test(await txt('#brd-rep .dms-a h3')),'heading: absent without leave, call for an explanation');
expect(/No PGT late on this day/.test(await txt('#brd-rep .dms-l')),'2. nobody late 3 or more times that day');
let ds=await txt('#brd-rep #dms-sum');expect(ds.includes(S.spec)&&ds.includes(S.spec2)&&/All departments/.test(ds)&&!ds.includes(S.c.name),'3. department summary with numbers, no names');
expect(await d.isVisible('#brd-rep #xs-dep'),'the daily report has the department choice too');
html=await d.evaluate(D=>{let out='';const o=window.open;window.open=()=>({document:{write:h=>{out+=h},close:()=>{}}});try{UI.xsDep='';brdPrint(D)}finally{window.open=o}return out},S.days[7]);
expect(/PGT daily attendance/.test(html)&&/For: the Medical Superintendent/.test(html)&&html.indexOf('id="dms-abs"')<html.indexOf('id="dms-sum"')&&html.includes(S.a.name)&&!html.includes(S.c.name)&&!html.includes('data-mcsec'),'daily printout: absent first, then the summary; present PGTs not named');
expect(!/confirmed by the department|Department's review/i.test(html)&&!(await d.evaluate(()=>JSON.stringify(EXPORTS.brd().sheets[0]))).match(/review|by the department/i),'printout and Excel: no department review column');
expect(/size:A4 landscape/.test(html)&&/Director Medical Education and Training/.test(html),'printout: landscape, signature line');
fs.writeFileSync(OUT+'daily-ms.html',html.replace(/<script>print\(\)<\/script>/,''));
html=await d.evaluate(([D,sp])=>{let out='';const o=window.open;window.open=()=>({document:{write:h=>{out+=h},close:()=>{}}});try{UI.xsDep=sp;brdPrint(D)}finally{window.open=o;UI.xsDep=''}return out},[S.days[7],S.spec2]);
expect(html.includes(S.spec2)&&!html.includes(S.a.name),'daily printout for one department');
X=await d.evaluate(sp=>{UI.xsDep=sp;try{const x=EXPORTS.brd();return{file:x.file,names:x.sheets.map(s=>s.name),raw:JSON.stringify(x.sheets)}}finally{UI.xsDep=''}},S.spec);
expect(X.file.endsWith(' - '+S.spec)&&X.names.slice(0,3).join('|')==='Absent|Late 3+ times|Departments'&&X.raw.includes(S.a.name)&&!X.raw.includes(S.e.name),'daily Excel for one department: Absent, Late 3+ times, Departments first ('+X.names.join(', ')+')');
// the 9th: B late for the 3rd time this month
await d.evaluate(D=>{brevSpecs().forEach(s=>{const r=brdFind(s,D)||brdMake(s,D);brdApply(r)});UI.brD=D;render()},S.days[8]);await d.waitForTimeout(900);await d.evaluate(()=>render());await d.waitForTimeout(500);
let dl2=await txt('#brd-rep #dms-late');
expect(dl2.includes(S.b.name)&&/08:30/.test(dl2)&&/6, 7, 9/.test(dl2)&&!dl2.includes(S.a.name),'2. late that day and 3 or more times this month: B, in at 08:30, dates 6, 7, 9: '+dl2);
expect(/No PGT was absent/.test(await txt('#brd-rep .dms-a')),'1. nobody absent on the 9th');
// phone
await d.setViewportSize({width:390,height:800});await open(S.days[0],S.days[11]);
const sw=await d.evaluate(()=>{const W=document.documentElement.clientWidth;return{w:document.documentElement.scrollWidth,o:[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>W+1&&!e.closest('.tblwrap,.chips,.att-specs,.att-tabs')).slice(0,6).map(e=>e.tagName+'.'+e.className+'#'+e.id+' '+Math.round(e.getBoundingClientRect().right)).join(' | ')}});
expect(sw.w<=391,'phone: the report fits the screen ('+sw.w+' '+sw.o+')');
await (await d.$('#xs-top')).screenshot({path:OUT+'attendance-calls-phone.png'});
expect(!errs.length,'no page errors');
await b.close()})();
