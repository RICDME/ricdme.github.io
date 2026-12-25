const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* The backup reminder is a notice under the bell every day at 9:00 until a backup is downloaded (Admins), not a box on the
   dashboard; and an opened "More" menu on a phone is in full view: nothing on top of it, nothing cut off at the side. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message));
const at=(D,h)=>{const t=new Date();t.setDate(t.getDate()+D);t.setHours(h,0,0,0);return t};
await d.clock.install({time:at(0,8)});
await d.goto(U);await d.clock.runFor(2500);
const age=n=>d.evaluate(n=>{const t=new Date();t.setDate(t.getDate()-n);t.setHours(7,0,0,0);DB.settings.lastBackup=n==null?undefined:{at:t.toISOString(),by:'Office',records:9};persist();render()},n);
const L=()=>d.evaluate(()=>ntList().filter(x=>x.kind==='backup').map(x=>({nid:x.nid,t:x.title,b:x.body,un:ntUnread(x),today:x.nid==='backup:'+iso(new Date())})));
await age(9);expect(!/backup due/i.test(await d.textContent('main')),'no backup box on the dashboard');
let n=await L();expect(n.length===1&&!n[0].today,'at 8:00 the notice is still yesterday\'s');
await d.clock.fastForward(61*60000);n=await L();expect(n.length===1&&n[0].today&&n[0].un&&n[0].t==='Weekly backup due'&&/9 days ago/.test(n[0].b),'from 9:00: a new notice for today: '+JSON.stringify(n));
await d.evaluate(()=>render());await d.click('#bellbtn');await d.clock.runFor(400);expect(await d.isVisible('.nt-item[data-nt^="backup:"]'),'listed under the bell');
expect(!(await d.isVisible('.toast-undo')),'opening the bell offers no Undo');expect(!(await L())[0].un,'read once the bell was opened');
await d.click('.nt-item[data-nt^="backup:"]');await d.clock.runFor(600);expect(await d.evaluate(()=>location.hash)==='#settings-data'&&await d.isVisible('#set-backup [data-act="bk-dl"]'),'tapping it opens the backup page');
await d.clock.fastForward(24*3600000);n=await L();expect(n.length===1&&n[0].today&&n[0].un,'the next day it comes again, unread');
const [dl]=await Promise.all([d.waitForEvent('download'),d.click('#set-backup [data-act="bk-dl"]')]);await d.clock.runFor(800);expect(/backup/.test(dl.suggestedFilename())&&(await L()).length===0,'after the backup the notice goes');
await age(3);expect((await L()).length===0,'3 days old: no notice');await age(null);expect(/No full backup/.test(((await L())[0]||{}).b||''),'never backed up: says so');
await d.evaluate(()=>{DB.settings.backup_days=30;persist()});await age(20);expect((await L()).length===0,'the number of days in Settings is followed');await age(30);await d.evaluate(()=>{const t=new Date();t.setDate(t.getDate()-31);DB.settings.lastBackup.at=t.toISOString();persist()});expect(((await L())[0]||{}).t==='Backup due','then "Backup due"');
await d.evaluate(()=>{const n={...ntRec()};n.kinds={backup:{app:false}};ntSave(n)});expect((await L()).length===0,'can be switched off by each person');
await d.evaluate(()=>{ntSave({});window._r=meObj().role;meObj().role='Editor'});expect((await L()).length===0&&!(await d.evaluate(()=>ntCan('backup'))),'only Admins get it');await d.evaluate(()=>{meObj().role=window._r});
/* More menus (after the passing message has gone) */await d.clock.runFor(9000);
await d.evaluate(()=>{DB.workshops[0].stage=1;DB.workshops[0].date='';DB.workshops[0].month='2020-01';persist()});
for(const k of ['overview','bio','rotating','observers','workshops','cpc']){await d.evaluate(k=>{location.hash='#'+k},k);await d.clock.runFor(700);
 const s=await d.$('main .more-acts>summary');if(!s){expect(false,k+': has a More menu');continue}
 await s.scrollIntoViewIfNeeded();await s.click();await d.clock.runFor(700);
 const r=await d.evaluate(()=>{const p=document.querySelector('main .more-acts[open] .more-pop'),r=p.getBoundingClientRect();let bad=0,by="";[...p.children].forEach(c=>{const q=c.getBoundingClientRect(),y=q.top+q.height/2;if(y>innerHeight-90)return;for(const x of [q.left+6,q.left+q.width/2,q.right-6]){const e=document.elementFromPoint(x,y);if(!e||!p.contains(e)){bad++;by=c.textContent+" < "+(e?e.id+"."+e.className+" "+e.textContent.slice(0,40):"")}}});return{bad,by,l:Math.round(r.left),r:Math.round(r.right),flag:!!document.querySelector('main .flag')}});
 expect(r.bad===0&&r.l>=8&&r.r<=382&&(k!=='overview'||r.flag),k+': the open More menu is in full view '+JSON.stringify(r))}
await b.close()})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
