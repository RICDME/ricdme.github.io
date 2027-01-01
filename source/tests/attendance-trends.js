const path=require('path'),fs=require('fs');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Attendance trends (p116): PGT attendance → Trends. Dates, quick ranges, "All", day / week / month,
   key figures and change from first to last period, two charts, a table per period and per department,
   PDF and Excel. Made-up machine numbers and punches in last month (days 1 to 14), so the test does not
   depend on today's date. A: absent on days 2, 3, 4, on time after. B: late on days 10 to 13.
   C (another department): on time every day. */
const expect=(ok,what)=>{console.log(ok?'ok:':'ERR expected:',what);if(!ok)process.exitCode=1};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
await ctx.clock.install({time:new Date('2026-12-15T10:00:00')});/* a fixed day: the checks below are written for it */
const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,300))});
await d.goto(U);await d.waitForTimeout(1200);
const S=await d.evaluate(()=>{DB.settings.bio={...(DB.settings.bio||{}),off:[]};DB.settings.bioHol=[];const t=new Date(TODAY.getFullYear(),TODAY.getMonth()-1,1),M=iso(t).slice(0,7),days=[...Array(14)].map((_,i)=>M+'-'+String(i+1).padStart(2,'0'));
 const ok=p=>days.every(D=>!bioWhy(p,D));const by={};surPop().filter(ok).forEach(p=>{(by[p.spec]=by[p.spec]||[]).push(p)});
 const specs=Object.keys(by).filter(s=>by[s].length>=2),spec=specs[0],spec2=Object.keys(by).find(s=>s!==spec);const[a,bb]=by[spec],c=by[spec2][0];
 DB.pgts.forEach(p=>{p.bioNo=''});a.bioNo='981';bb.bioNo='982';c.bioNo='983';
 DB.bioex=[];DB.bioduty=[];DB.biorev=[];DB.leaves=DB.leaves.filter(l=>![a,bb,c].some(p=>p.id===l.pid));
 DB.settings.bio={...(DB.settings.bio||{}),off:[],mc:{start:'08:00',grace:10}};
 const P=(u,D,t)=>DB.bioLocal.push({u,t:D+' '+t+':00'});DB.bioLocal=[];
 days.forEach((D,i)=>{const n=i+1;if(![2,3,4].includes(n))P('981',D,'08:00');P('982',D,n>=10&&n<=13?'08:40':'07:58');P('983',D,'08:02')});
 BIO.key='';persist();recompute();return{M,days,spec,spec2}});
const txt=async q=>(await d.$(q))?(await d.textContent(q)).replace(/\s+/g,' '):'';
const wait=async()=>{for(let i=0;i<30&&!(await d.$('#tr-tbl'))&&!(await d.$('#tr .flag'));i++)await d.waitForTimeout(250);await d.waitForTimeout(200)};
const open=async(f,t,by)=>{await d.evaluate(([f,t,by])=>{location.hash='#bio';UI.bioView='trend';UI.trAll=false;UI.trF=f;UI.trT=t;UI.trBy=by||'auto';UI.bioSp='';render()},[f,t,by]);await wait()};
await d.evaluate(()=>{location.hash='#bio';UI.bioView='week';render()});await d.waitForTimeout(400);
const tabs=await d.$$eval('.att-tabs [data-bioview]',x=>x.map(b=>b.dataset.bioview));
expect(tabs.indexOf('trend')===tabs.indexOf('week')+1,'Trends tab right after Daily review: '+tabs.join(','));
await d.click('.att-tabs [data-bioview="trend"]');await d.waitForTimeout(800);
expect(await d.isVisible('#tr-f')&&await d.isVisible('#tr-t')&&await d.isVisible('#tr-by')&&(await d.$$('[data-trq]')).length===6,'date boxes, Show by, and quick ranges (with All)');
await open(S.days[0],S.days[13]);
// 3 PGTs x 14 days = 42; 3 absent, 4 late, 35 on time
const tl=await txt('#tr-tiles');
expect(/^14working days83/.test(tl)&&!/duty days/.test(tl)&&/83\.3%on time · 35/.test(tl)&&/9\.5%late · 4/.test(tl)&&/7\.1%absent · 3/.test(tl),'key figures: 14 working days (no duty days), 83.3% on time, 9.5% late, 7.1% absent: '+tl);
let rows=await d.$$eval('#tr-tbl tbody tr',r=>r.map(x=>[...x.cells].map(c=>c.textContent.trim())));
expect(rows.length===15&&rows[1][4]==='1'&&rows[9][3]==='1'&&rows[0].length===10&&rows[14][0]==='All','by day (14 days, best fit): one row a day and an All row');
// first half 1-7 Nov: 21 duty days, 3 absent (14.3%), 0 late; second half 8-14 Nov: 0 absent, 4 late (19.0%)
expect(/First half \(\d+ \w+ \d{4} to \d+ \w+ \d{4}\) against second half/.test(await txt('#tr-sum'))&&/Absence 14\.3% → 0\.0%, down 14\.3 points\. Late arrivals 0\.0% → 19\.0%, up 19\.0 points/.test(await txt('#tr-sum')),'summary compares the first half with the second: '+(await txt('#tr-sum')).slice(0,330));
expect(/▼ 14\.3 points, first half to second half/.test(await txt('#tr-tiles')),'absent tile: down 14.3 points');
expect((await d.$$('#tr svg.tr-svg')).length===2&&(await d.$$('#tr svg rect.tr-seg title')).length>0,'two charts with hover titles');
const dep=await d.$$eval('#tr-dep tbody tr',r=>r.map(x=>x.cells[0].textContent.trim()));
expect(dep.includes(S.spec)&&dep.includes(S.spec2),'department table has both departments');
{const r=await d.$$eval('#tr-dep tbody tr',r=>r.map(x=>[...x.cells].map(c=>c.textContent.trim())));const a=r.find(x=>x[0]===S.spec);
 expect(a&&a[1]==='75.0%'&&a[4]==='21.4%'&&a[5]==='0.0%'&&/▼ 21\.4/.test(a[6]),'department by day: absent 21.4% in the first half, 0.0% in the second: '+(a||[]).join(' | '))}
await d.screenshot({path:OUT+'attendance-trends.png',fullPage:true});
// by week
await d.selectOption('#tr-by','week');await d.waitForTimeout(500);
rows=await d.$$eval('#tr-tbl tbody tr',r=>r.map(x=>[...x.cells].map(c=>c.textContent.trim())));
expect(rows.length>=3&&rows.length<=5&&/^Week from/.test(rows[0][0])&&rows[rows.length-1][0]==='All','by week: a row per week: '+rows.map(r=>r[0]).join(' | '));
const dTbl=await d.$$eval('#tr-dep tbody tr',r=>r.map(x=>[...x.cells].map(c=>c.textContent.trim())));
const a1=dTbl.find(r=>r[0]===S.spec);
expect(a1&&a1[4]==='0.0%'&&a1[5]==='0.0%','department by week (3 weeks: first week against last): '+(a1||[]).join(' | '));
// one department
await d.evaluate(s=>{UI.bioSp=s;render()},S.spec2);await d.waitForTimeout(500);
expect(/100\.0%on time · 14/.test(await txt('#tr-tiles')),'one department (chips above): only its figures: '+await txt('#tr-tiles'));
await d.evaluate(()=>{UI.bioSp='';render()});
// changing the dates
await d.fill('#tr-f',S.days[9]);await d.dispatchEvent('#tr-f','change');await d.waitForTimeout(600);
await d.selectOption('#tr-by','auto');await d.waitForTimeout(500);
expect(await d.inputValue('#tr-f')===S.days[9]&&/^5working days/.test(await txt('#tr-tiles'))||(await d.inputValue('#tr-t'))!==S.days[13],'from the 10th: '+await txt('#tr-tiles'));
await open(S.days[0],S.days[13]);
// Excel
const xl=await d.evaluate(()=>{const x=EXPORTS.trend();return{f:x.file,n:x.sheets.length}});
expect(/PGT attendance trends/.test(xl.f)&&xl.n===3,'Excel: three sheets: '+xl.f);
// PDF
const [dl]=await Promise.all([d.waitForEvent('download',{timeout:15000}),d.click('[data-act="tr-pdf"]')]);
const fp=OUT+'attendance-trends.pdf';await dl.saveAs(fp);const buf=fs.readFileSync(fp);
expect(buf.slice(0,4).toString()==='%PDF'&&buf.length>5000&&/PGT attendance trends/.test(dl.suggestedFilename()),'PDF downloads: '+dl.suggestedFilename()+' '+buf.length+' bytes');
// All: from the first record to yesterday
await d.click('[data-trq="all"]');for(let i=0;i<30&&!(await d.$('#tr-tbl'));i++)await d.waitForTimeout(300);
expect(await d.inputValue('#tr-f')===S.days[0],'All: starts at the first punch: '+await d.inputValue('#tr-f'));
expect(await d.$eval('[data-trq="all"]',x=>x.getAttribute('aria-pressed'))==='true','All is shown as chosen');
await d.click('[data-trq="30"]');await d.waitForTimeout(800);
expect(await d.$eval('[data-trq="all"]',x=>x.getAttribute('aria-pressed'))==='false','a quick range turns All off');
// phone
await d.setViewportSize({width:390,height:844});await d.evaluate(()=>render());await d.waitForTimeout(500);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),'fits a phone screen');
expect(!errs.length,'no page errors');
await b.close()})();
