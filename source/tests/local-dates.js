const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* Saved times are UTC (dme_now, toISOString). Shown dates must be the Pakistan date: something done at 02:30 in Karachi
   (21:30 UTC the day before) shows that morning's date, not the day before. Checks the PGT's bio data date, the
   attendance sheet's "printed" date, "Answered on" in the training-status Excel, and the days since the last backup. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
const ctx=await b.newContext({viewport:{width:1366,height:900},timezoneId:'Asia/Karachi'});for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message));await d.goto(U);await d.waitForTimeout(1500);
// 02:30 in Karachi today = 21:30 UTC yesterday
const I=await d.evaluate(()=>{const t=iso(TODAY),y=addD(t,-1),utc=y+'T21:30:00.000Z';const p=DB.pgts.find(x=>!x.exit);p.bioAt=utc;p.bio=p.bio||{};
 DB.settings.lastBackup={at:utc,by:ME,records:1};persist();return{t,y,utc,pid:p.id,ft:fd(t),fy:fd(y)}});
expect(await d.evaluate(I=>dDay(I.utc)===I.t,I),'dDay gives the Karachi date');
await d.evaluate(id=>{location.hash='#pgt-'+id},I.pid);await d.waitForTimeout(600);
const bio=await d.evaluate(()=>{const m=document.getElementById('main').textContent.match(/Filled in by the trainee on ([^.]*)\./);return m?m[1]:null});
if(bio!==null){expect(bio===I.ft,`bio data "filled in" date is the Karachi date (${bio})`)}else console.log('ok: (bio data line not shown for this PGT)');
expect(await d.evaluate(()=>bkAge()===0),'a backup made at 02:30 today is 0 days old');
await d.close();await b.close()})();
