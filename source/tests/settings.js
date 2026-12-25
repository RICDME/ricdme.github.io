const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
/* Settings: a first page with a card per area, a side menu, an address per area (Back works), "Find a setting", every section
   still there, the adjustable numbers, restore defaults, weekly off days, forms and preferences, one-time items gone or folded, phone. */
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const vis=async()=>d.$$eval('main .st-grp:not([hidden]) > .panel:not([hidden])',a=>a.map(x=>x.id));
await d.goto(U);await d.waitForTimeout(800);await d.evaluate(()=>{try{localStorage.removeItem('dme-set-tab')}catch(e){}});
await d.goto(U+'#settings');await d.waitForTimeout(500);
const tabs=await d.$$eval('main .st-tab',a=>a.map(x=>x.textContent));
expect(tabs.join('|')==='All settings|Holidays and off days|Specialties and rotations|Lists|Attendance|Online forms|Workshops and other pages|Reminders|Team and logins|My notifications and look|Backup and data','areas: '+tabs.join('|'));
expect(await d.isVisible('.st-home')&&(await d.$$('.st-home .st-card')).length===10,'Settings opens on the first page with a card for each area');
const facts=await d.$$eval('.st-home .st-card',a=>a.map(x=>x.dataset.sttab+': '+((x.querySelector('em')||{}).textContent||'')));expect(facts.every(x=>!/: $/.test(x))&&facts.some(x=>/No backup yet/.test(x)),'every card says what is set now: '+facts.join(' / '));
const all=await d.$$eval('main .st-grp .panel[id]',a=>a.map(x=>x.id));
for(const id of ['set-backup','set-thr','set-more','set-spec','set-sites','set-rotoff','set-lt','set-exit','set-upd','set-bin','set-units','set-staff','set-forms','set-device','set-hols','set-ws','set-links','set-rotrules','set-rotatt','mc-set','set-bio','set-brd','set-notif','set-pushsetup','set-health','set-problems','set-usage'])expect(all.includes(id),'section kept: '+id);
expect(!all.includes('set-import')&&!(await d.$('#ci-file')),'the first-time import is gone');
expect(!(await d.$('main [data-stgrp="other"]')),'nothing left over in "Other"');
await d.click('.st-home .st-card[data-sttab="alerts"]');await d.waitForTimeout(150);
expect((await vis()).join()==='set-thr,set-more'&&/#settings-alerts$/.test(d.url()),'a card opens its area, with its own address');
await d.goBack();await d.waitForTimeout(400);expect(await d.isVisible('.st-home'),'Back returns to the first page');
await d.click('main .st-tab[data-sttab="trainees"]');await d.waitForTimeout(150);
expect((await vis()).join()==='set-lt,set-exit,set-units','Lists: '+(await vis()).join());
await d.reload();await d.waitForTimeout(600);expect(await d.$eval('main .st-tab[aria-pressed="true"]',e=>e.dataset.sttab)==='trainees','a refresh stays in the same area');
await d.evaluate(()=>{location.hash='#tasks'});await d.waitForTimeout(300);await d.evaluate(()=>{location.hash='#settings'});await d.waitForTimeout(300);expect(await d.isVisible('.st-home'),'coming back later opens the first page');
await d.click('main .st-tab[data-sttab="trainees"]');await d.waitForTimeout(100);
// search across groups
await d.fill('#st-q','backup');await d.waitForTimeout(150);const f=await vis();
expect(f.includes('set-backup')&&f.includes('set-more')&&!f.includes('set-sites'),'search finds backup in two groups: '+f.join());
await d.fill('#st-q','zzqq');await d.waitForTimeout(100);expect(await d.isVisible('#st-none'),'no match message');
await d.fill('#st-q','');await d.waitForTimeout(100);expect((await vis()).join()==='set-lt,set-exit,set-units','clearing the search returns to the group');
// new numbers work and are saved
await d.click('main .st-tab[data-sttab="alerts"]');await d.waitForTimeout(100);
expect(await d.$eval('[data-setting="ac_soon"]',e=>e.value)==='180'&&await d.$eval('[data-setting="obs_wait"]',e=>e.value)==='14','defaults shown');
await d.fill('[data-setting="ac_soon"]','30');await d.dispatchEvent('[data-setting="ac_soon"]','change');await d.fill('[data-setting="task_soon"]','5');await d.dispatchEvent('[data-setting="task_soon"]','change');await d.waitForTimeout(200);
let r=await d.evaluate(()=>{const add=n=>{const x=new Date(TODAY);x.setDate(x.getDate()+n);return iso(x)};const a={st:'Approved',to:add(60)};return[DB.settings.ac_soon,acState(a),stN('task_soon'),tSoon({due:add(5),status:'Open'})]});
expect(r[0]===30&&r[1]==='Approved'&&r[2]===5,'accreditation window 30 days: 60 days left is still Approved; tasks due soon 5 days: '+JSON.stringify(r));
expect(await d.evaluate(()=>{OBS_WAIT=0;DB.settings.obs_wait=21;render();return OBS_WAIT})===21,'observership follow-up days applied');
expect(await d.evaluate(()=>DB.audit[0].what.startsWith('Changed setting')),'change in the audit log');
await d.click('[data-act="st-defaults"]');await d.click('[data-act="st-defaults"]');await d.waitForTimeout(200);
expect(await d.evaluate(()=>[stN('ac_soon'),stN('task_soon'),stN('obs_wait'),stN('return_red')].join())==='180,3,14,14','restore defaults');
// settings kept elsewhere open from here
await d.click('main .st-tab[data-sttab="forms"]');await d.waitForTimeout(100);
expect(/PGT registration/.test(await d.textContent('#set-forms'))&&/Observership application/.test(await d.textContent('#set-forms')),'online forms listed');
await d.click('#set-forms [data-act="form-edit"][data-k="pgt"]');await d.waitForTimeout(200);expect(await d.isVisible('#sheetform'),'form settings open');await d.click('.sheet header [data-act="close"]');
await d.click('#set-forms [data-act="st-obscfg"]');await d.waitForTimeout(200);expect(await d.$('#sheetform [name=attFrom]')!==null,'observership fees and times open');await d.click('.sheet header [data-act="close"]');
await d.click('main .st-tab[data-sttab="cal"]');await d.waitForTimeout(100);await d.click('#set-rotoff label:has([data-rotoffd="6"])');await d.click('#set-rotoff label:has([data-biooff="5"])');await d.waitForTimeout(200);
expect(await d.evaluate(()=>rotOff().join()+'|'+bioCfg().off.join())==='0,6|0,5','weekly off days changed with one tap, for PGTs and for rotating trainees');await d.click('#set-rotoff label:has([data-rotoffd="6"])');await d.click('#set-rotoff label:has([data-biooff="5"])');await d.waitForTimeout(150);
await d.click('main .st-tab[data-sttab="work"]');await d.waitForTimeout(100);await d.fill('[data-setting="director_share"]','55');await d.dispatchEvent('[data-setting="director_share"]','change');expect(await d.evaluate(()=>DB.settings.director_share)===55,'course director share saved');
for(const [a,re] of [['cpc-set',/committee|CPC/i],['lk-set',/locker/i],['st-obscfg',/observ/i]]){await d.click(`#set-links [data-act="${a}"]`);await d.waitForTimeout(200);expect(re.test(await d.textContent('.sheet')),'opens from Settings: '+a);await d.click('.sheet header [data-act="close"]')}
expect(!(await d.$eval('#set-upd',e=>e.open)),'the update file is folded away');expect(await d.evaluate(()=>{DB.settings.push={pub:'x',at:new Date().toISOString()};render();const o=document.getElementById('set-pushsetup').open;delete DB.settings.push;render();return o})===false,'phone notification set-up folds once it is done');
await d.click('main .st-tab[data-sttab="notif"]');await d.click('#set-device [data-act="prefs"]');await d.waitForTimeout(200);expect(await d.isVisible('.sheet'),'my preferences open');await d.click('.sheet header [data-act="close"]');
await d.click('main .st-tab[data-sttab="specs"]');await d.waitForTimeout(100);
expect(await d.evaluate(()=>{const w=document.querySelector('#set-spec .tblwrap');return w.scrollWidth<=w.clientWidth+1}),'Specialties table fits without sideways scrolling');
await d.screenshot({path:OUT+'settings.png'});
// phone: groups wrap, no sideways scroll
await d.setViewportSize({width:390,height:844});await d.waitForTimeout(300);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll on a phone');
expect(!(await d.isVisible('main .st-tabs'))&&await d.isVisible('[data-stgrp="specs"] .st-back'),'phone: "All settings" instead of the side menu');
await d.click('[data-stgrp="specs"] .st-back');await d.waitForTimeout(200);expect(await d.isVisible('.st-home'),'and it returns to the first page');await d.click('.st-card[data-sttab="specs"]');await d.waitForTimeout(300);expect(await d.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Specialties on a phone: no sideways scroll');
await d.evaluate(()=>document.getElementById('set-spec').scrollIntoView());await d.screenshot({path:OUT+'settings-phone.png'});
await b.close()})();
