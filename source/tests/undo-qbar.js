const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
/* Undo and the phone bar buttons (p119): after a save made by a tap the message has Undo (8 s, Ctrl+Z too); Undo puts back
   every record the action changed (edited, removed, added), and is kept after a reload; background saves offer no Undo;
   My preferences → Buttons on the phone bar chooses the three middle buttons. */
const expect=(ok,what)=>{if(!ok)console.log('ERR expected:',what);else console.log('ok:',what)};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
const ctxOf=async o=>{const ctx=await b.newContext({viewport:{width:1366,height:900},...o});for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
 await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));return ctx};
const pageOf=async ctx=>{const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message));await d.goto(U);await d.waitForTimeout(1500);return d};
let ctx=await ctxOf({}),d=await pageOf(ctx);
// 1. a real form: edit a task's title, save, Undo
const tid=await d.evaluate(()=>DB.tasks[0].id),t0=await d.evaluate(()=>DB.tasks[0].title);
await d.evaluate(id=>{location.hash='#task-'+id},tid);await d.waitForTimeout(600);
await d.click('[data-act="t-edit"]');await d.waitForTimeout(400);
await d.fill('#sheetform [name="title"]','Changed by mistake');await d.click('.sheet footer [data-act="save"]');await d.waitForTimeout(300);
expect(await d.evaluate(id=>DB.tasks.find(t=>t.id===id).title,tid)==='Changed by mistake','the task was saved');
expect(await d.isVisible('.toast [data-uxundo]'),'the message at the bottom has Undo');
await d.screenshot({path:OUT+'undo-toast.png'});
await d.click('.toast [data-uxundo]');await d.waitForTimeout(300);
expect(await d.evaluate(id=>DB.tasks.find(t=>t.id===id).title,tid)===t0,'Undo puts the title back');
expect(await d.evaluate(()=>/Undone/.test(document.querySelector('.toast').textContent)&&!document.querySelector('.toast [data-uxundo]')),'it says Undone, with no second Undo');
expect(await d.evaluate(t0=>document.getElementById('main').textContent.includes(t0),t0),'the page shows the old title again');
// 2. one action that edits, removes and adds: all put back, in place
await d.evaluate(()=>{const m=document.getElementById('main');m.insertAdjacentHTML('afterbegin','<button class="btn" id="ux-act" type="button">Act</button>');
 document.getElementById('ux-act').addEventListener('click',()=>{DB.pgts[2].notes='edited';window.__lv=JSON.stringify(DB.leaves[1]);window.__lvn=DB.leaves.length;DB.leaves.splice(1,1);
  DB.tasks.push({id:'T-UNDO-NEW',title:'Made by mistake',assignee:ME,due:iso(TODAY),priority:'Normal',check:[]});DB.settings.uxTest=1;persist();render()})});
const before=await d.evaluate(()=>({n:DB.pgts[2].notes}));
await d.click('#ux-act');await d.waitForTimeout(300);
expect(await d.isVisible('.toast [data-uxundo]'),'a save with no message of its own still offers Undo (with "Saved")');
await d.keyboard.press('Control+z');await d.waitForTimeout(300);
const af=await d.evaluate(()=>({n:DB.pgts[2].notes,lv:JSON.stringify(DB.leaves[1]),len:DB.leaves.length,lvn:window.__lvn,lvo:window.__lv,t:DB.tasks.some(t=>t.id==='T-UNDO-NEW'),s:'uxTest' in DB.settings}));
expect(af.n===before.n,'Ctrl+Z undoes: the edit is back');
expect(af.lv===af.lvo&&af.len===af.lvn,'the removed record is back in the same place');
expect(!af.t,'the added record is gone');expect(!af.s,'the settings change is undone');
// kept after a reload (prototype keeps the data in the browser)
await d.reload();await d.waitForTimeout(1500);
expect(await d.evaluate(()=>!DB.tasks.some(t=>t.id==='T-UNDO-NEW')&&!('uxTest' in DB.settings)),'the undo is saved');
// 3. background saves (no tap) offer no Undo
await d.waitForTimeout(2300);
await d.evaluate(()=>{DB.tasks[0].bgNote='x';persist()});await d.waitForTimeout(200);
expect(!(await d.isVisible('.toast [data-uxundo]')),'a background save offers no Undo');
// and a later Undo does not take back that background change
await d.evaluate(()=>{const m=document.getElementById('main');m.insertAdjacentHTML('afterbegin','<button class="btn" id="ux-act2" type="button">Act</button>');document.getElementById('ux-act2').addEventListener('click',()=>{DB.tasks[1].title='Second change';persist();render();toast('Saved')})});
const t1=await d.evaluate(()=>DB.tasks[1].title);await d.click('#ux-act2');await d.waitForTimeout(200);await d.click('.toast [data-uxundo]');await d.waitForTimeout(200);
expect(await d.evaluate(t1=>DB.tasks[1].title===t1&&DB.tasks[0].bgNote==='x',t1),'Undo takes back only the action, not the earlier background save');
// others' changes arriving meanwhile are not taken back
await d.evaluate(()=>{const m=document.getElementById('main');m.insertAdjacentHTML('afterbegin','<button class="btn" id="ux-act3" type="button">Act</button>');document.getElementById('ux-act3').addEventListener('click',()=>{DB.tasks[1].title='Mine';persist();toast('Saved')})});
await d.click('#ux-act3');await d.waitForTimeout(150);
await d.evaluate(()=>{const t=JSON.parse(JSON.stringify(DB.tasks[2]));t.title='From someone else';applyRow({coll:'tasks',id:String(t.id),ord:2,data:t})});
await d.click('.toast [data-uxundo]');await d.waitForTimeout(200);
expect(await d.evaluate(t1=>DB.tasks[1].title===t1&&DB.tasks[2].title==='From someone else',t1),'a change from someone else is kept');
// 4. Undo ends after 8 seconds
await d.evaluate(()=>{const m=document.getElementById('main');m.insertAdjacentHTML('afterbegin','<button class="btn" id="ux-act4" type="button">Act</button>');document.getElementById('ux-act4').addEventListener('click',()=>{DB.tasks[1].title='Late';persist();toast('Saved')})});
await d.click('#ux-act4');await d.waitForTimeout(8600);
expect(!(await d.isVisible('.toast')),'the Undo message goes after 8 seconds');
expect(await d.evaluate(()=>{const ok=undoDo();return !ok&&DB.tasks[1].title==='Late'}),'and the change can no longer be undone');
await d.close();await ctx.close();
// 5. phone bar buttons
ctx=await ctxOf({viewport:{width:390,height:844},hasTouch:true});d=await pageOf(ctx);
await d.click('#qbar [data-qb="menu"]');await d.waitForTimeout(500);
await d.evaluate(()=>{document.body.classList.remove('navopen');document.querySelector('[data-act="prefs"]').click()});await d.waitForTimeout(500);
expect(await d.isVisible('#qb-pref'),'My preferences has "Buttons on the phone bar"');
expect(await d.evaluate(()=>[...document.querySelectorAll('#qb-pref [data-qbk]:checked')].map(x=>x.dataset.qbk).join(','))==='tasks,search,bio','the usual three are ticked');
await d.evaluate(()=>{const c=k=>{const x=document.querySelector(`#qb-pref [data-qbk="${k}"]`);x.checked=!x.checked;x.dispatchEvent(new Event('change',{bubbles:true}))};c('search');c('bio')});
expect(await d.evaluate(()=>/Choose 2 more/.test(document.getElementById('qb-left').textContent)),'it says how many more to choose');
await d.evaluate(()=>{const c=k=>{const x=document.querySelector(`#qb-pref [data-qbk="${k}"]`);x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}))};c('pgts');c('workshops')});
expect(await d.evaluate(()=>document.querySelector('#qb-pref [data-qbk="exams"]').disabled),'no fourth can be ticked');
expect(await d.evaluate(()=>[...document.querySelectorAll('#qbar .qb-i')].map(x=>x.dataset.qb).join(','))==='overview,tasks,pgts,workshops,menu','the bar changes at once');
await d.evaluate(()=>closeSheet());await d.reload();await d.waitForTimeout(1500);
expect(await d.evaluate(()=>[...document.querySelectorAll('#qbar .qb-i')].map(x=>x.dataset.qb).join(','))==='overview,tasks,pgts,workshops,menu','and is kept on this device');
await d.click('#qbar [data-qb="pgts"]');await d.waitForTimeout(500);
expect(await d.evaluate(()=>location.hash==='#pgts'&&document.querySelector('#qbar [data-qb="pgts"]').getAttribute('aria-current')==='page'),'Register opens the register');
await d.screenshot({path:OUT+'qbar-chosen.png'});
// Larger text still fits
await d.evaluate(()=>{document.documentElement.style.zoom='1.2';uxQbar()});await d.waitForTimeout(300);
expect(await d.evaluate(()=>{const q=document.getElementById('qbar');return document.documentElement.scrollWidth<=window.innerWidth+1&&[...q.querySelectorAll('.qb-l')].every(l=>l.scrollWidth<=l.clientWidth+1)}),'with Larger text the bar and page still fit');
await d.close();await ctx.close();await b.close()})();
