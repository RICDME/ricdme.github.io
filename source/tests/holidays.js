const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* Public holidays (Settings → Holidays and off days): one list for PGTs, rotating trainees and observers; add, edit, delete,
   Pakistan's holidays with expected dates, days marked one by one given a name, the button on PGT attendance, the calendar. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900}});
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
await ctx.clock.install({time:new Date('2026-12-15T10:00:00')});/* a fixed day: the checks below are written for it */
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message));await d.goto(U);await d.waitForTimeout(1500);
/* a working stretch last month: no weekly off days, one PGT at RIC, one rotating trainee, one observer, no marks */
const S=await d.evaluate(()=>{const m=new Date(TODAY.getFullYear(),TODAY.getMonth()-1,1),M=iso(m).slice(0,7),D=n=>M+'-'+String(n).padStart(2,'0');DB.settings.bio={...(DB.settings.bio||{}),off:[],day:'05:00'};DB.settings.bioHol=[];DB.settings.rotOff=[];DB.settings.bioHol=[D(3)];
 DB.visitors=[{id:'VR1',name:'Rot Test',start:D(1),end:D(20),att:{[D(5)]:{s:'P'},[D(10)]:{s:'P'}},fees:[]},{id:'VO1',kind:'obs',name:'Obs Test',start:D(1),end:D(20),att:{},fees:[]}];persist();render();
 const p=surPop().find(p=>!bioWhy(p,D(10)));return{D:[...Array(21)].map((_,i)=>i?D(i):''),pid:p.id,y:M.slice(0,4)}});
const st=()=>d.evaluate(()=>['VR1','VO1'].map(id=>{const r=rotStats(DB.visitors.find(v=>v.id===id));return[r.work,r.P,r.A].join()}).join('|'));
expect(await st()==='19,2,17|19,0,19','a day marked before (without a name) is off for rotating trainees and observers too: '+await st());
await d.evaluate(()=>{location.hash='#settings-cal'});await d.waitForTimeout(600);
expect(await d.isVisible('#set-hols')&&/Holiday, no name/.test(await d.textContent('#set-hols')),'the list shows days marked one by one');
/* give the marked day a name and one more day */
await d.evaluate(()=>{const x=document.querySelector('.hol-old');if(x)x.open=true});await d.click('#set-hols [data-act="hol-edit"]');await d.waitForTimeout(250);
await d.fill('#sheetform [name=hn]','Local holiday');await d.fill('#sheetform [name=ht]',S.D[4]);await d.click('.sheet footer [data-act="save"]');await d.waitForTimeout(300);
expect(await d.evaluate(()=>DB.settings.bioHol.length===0&&DB.settings.hols.length===1&&DB.settings.hols[0].name==='Local holiday'),'named: moved from the marked days to the list');
expect(await st()==='18,2,16|18,0,18','two days off now: '+await st());
/* add one; mistakes are refused */
await d.click('[data-act="hol-add"]');await d.waitForTimeout(250);await d.fill('#sheetform [name=hn]','Eid ul-Fitr');await d.fill('#sheetform [name=hf]',S.D[12]);await d.fill('#sheetform [name=ht]',S.D[9]);
await d.click('.sheet footer [data-act="save"]');await d.waitForTimeout(150);expect(/before the first day/.test(await d.textContent('#sheeterr')),'last day before the first: refused');
await d.fill('#sheetform [name=hf]',S.D[9]);await d.fill('#sheetform [name=ht]',S.D[11]);await d.click('.sheet footer [data-act="save"]');await d.waitForTimeout(300);
expect(await st()==='16,2,14|15,0,15','Eid: 3 days off for everyone; the trainee marked Present on one of them still counts: '+await st());
expect(await d.evaluate(([p,D])=>D.map(x=>bioWhy(DB.pgts.find(z=>z.id===p),x)||'').join(),[S.pid,[S.D[8],S.D[9],S.D[11],S.D[12]]])===',Holiday,Holiday,','PGT attendance: not on duty on those days');
/* the Day page: the name, and "Not a holiday" takes out one day */
await d.evaluate(D=>{UI.bioView='day';UI.bioD=D;location.hash='#bio'},S.D[10]);await d.waitForTimeout(600);
expect(/Holiday · Eid ul-Fitr/.test(await d.textContent('main')),'PGT attendance → Day names the holiday');
await d.click('[data-act="bio-hol"]');await d.waitForTimeout(300);
expect(await d.evaluate(()=>holList().filter(h=>h.name==='Eid ul-Fitr').map(h=>h.from.slice(8)+'-'+(h.to||h.from).slice(8)).join())==='09-09,11-11','"Not a holiday" in the middle splits it');
await d.click('[data-act="bio-hol"]');await d.waitForTimeout(300);expect(await d.evaluate(D=>holIs(D)&&DB.settings.bioHol.join()===D,S.D[10]),'"Mark as holiday" marks it again');
/* profiles and calendar */
await d.evaluate(()=>{location.hash='#rot-VR1'});await d.waitForTimeout(500);expect(await d.$(`main [data-attcyc="VR1|${S.D[9]}"][title*="Holiday · Eid ul-Fitr"]`)!==null,'the trainee\'s calendar names the holiday');
await d.evaluate(()=>{location.hash='#obs-VO1'});await d.waitForTimeout(500);expect(await d.$(`main [data-attcyc="VO1|${S.D[9]}"][title*="Holiday · Eid ul-Fitr"]`)!==null,'the observer\'s calendar too');
expect(await d.evaluate(()=>calItems().some(i=>i.type==='holiday'&&i.title==='Eid ul-Fitr')&&!calUpcoming().some(i=>i.type==='holiday')),'on the Academic calendar, not in the dashboard strip');
await d.evaluate(()=>{UI.calPast=true;location.hash='#calendar'});await d.waitForTimeout(500);expect(/Eid ul-Fitr/.test(await d.textContent('main')),'shown on the calendar page');
await d.click('[data-act="ev-add"]');await d.waitForTimeout(250);expect(!(await d.$('#ev-type option[value="holiday"]')),'holidays are not added as events');await d.click('.sheet header [data-act="close"]');
/* Pakistan's holidays */
const pk=await d.evaluate(()=>[2026,2027].map(y=>holPk(y).map(h=>h.name+' '+h.from+(h.exp?'~':'')).join('; ')));
expect(/Eid ul-Fitr 2026-03-2[01]~/.test(pk[0])&&/Pakistan Day 2026-03-23/.test(pk[0])&&/Ashura 2026-06-2[45]~/.test(pk[0])&&/Eid ul-Azha 2027-05-1[67]~/.test(pk[1]),'fixed dates and expected moon dates: '+pk[0]);
await d.evaluate(()=>{location.hash='#settings-cal'});await d.waitForTimeout(500);await d.click('[data-act="hol-pk"]');await d.waitForTimeout(300);
const ny=String(+(await d.evaluate(()=>TODAY.getFullYear()))+1);await d.selectOption('#hpk-y',ny);await d.waitForTimeout(150);const n=(await d.$$('#hpk .hpk')).length;
await d.click('#hpk .hpk:has-text("Iqbal Day") input[type="checkbox"]');await d.click('.sheet footer [data-act="save"]');await d.waitForTimeout(400);
expect(n>=11&&await d.evaluate(y=>holList().filter(h=>h.from.startsWith(y)).length,ny)===n-1&&!(await d.evaluate(y=>holList().some(h=>h.name==='Iqbal Day'&&h.from.startsWith(y)),ny)),'the ticked ones added for next year');
expect(await d.$eval(`[data-holy="${ny}"]`,e=>e.getAttribute('aria-pressed'))==='true','the list opens on that year');
const x0=(await d.$$('[data-act="hol-ok"]')).length;await d.click('[data-act="hol-ok"]');await d.waitForTimeout(300);expect(x0===4&&(await d.$$('[data-act="hol-ok"]')).length===x0-1,'"Date is final" removes the expected mark');
await d.click('[data-act="hol-pk"]');await d.waitForTimeout(250);await d.selectOption('#hpk-y',ny);await d.waitForTimeout(100);expect((await d.$$('#hpk .hpk.in')).length===n-1,'adding again: those already in the list are left out');await d.click('.sheet header [data-act="close"]');
/* delete with a second tap; start over keeps the list */
const k=await d.evaluate(()=>holList().length);await d.click('#set-hols .hol [data-act="hol-del"]');await d.click('#set-hols .hol [data-act="hol-del"]');await d.waitForTimeout(300);expect(await d.evaluate(()=>holList().length)===k-1,'deleted after a second tap');
/* phone */
await d.setViewportSize({width:390,height:844});await d.waitForTimeout(300);expect(await d.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'fits a phone');
await d.click('[data-act="hol-pk"]');await d.waitForTimeout(400);expect(await d.evaluate(()=>{const s=document.querySelector('.sheet');return s.scrollWidth<=s.clientWidth+1&&[...document.querySelectorAll('#hpk input[type=date]')].every(i=>i.getBoundingClientRect().right<=innerWidth)}),'the tick list fits a phone');
await b.close()})();
