const path=require('path'),fs=require('fs');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Attendance changed by hand (p129): PGTs and staff, any status, over the machine, leave and the daily review;
   counted in the month, report, trends, daily report and the MS link; undone back to the punches. Made-up data. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900}});
await ctx.route('https://**',r=>r.fulfill({body:'',contentType:'text/javascript'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));await d.goto(U);await d.waitForTimeout(1200);
/* yesterday: A no punch, B 07:55, C 08:40 late, E on leave, F no machine number; staff S no punch, T 07:50 */
const S=await d.evaluate(()=>{const D=bioAdd(iso(TODAY),-1);DB.settings.bioHol=[];DB.settings.hols=[];DB.settings.bio={...(DB.settings.bio||{}),off:[]};const by={};surPop().filter(p=>!bioWhy(p,D)).forEach(p=>{(by[p.spec]=by[p.spec]||[]).push(p)});
 const spec=Object.keys(by).find(s=>by[s].length>=5),[a,bb,c,e,f]=by[spec];DB.pgts.forEach(p=>{p.bioNo=''});a.bioNo='961';bb.bioNo='962';c.bioNo='963';e.bioNo='964';
 DB.bioex=[];DB.bioduty=[];DB.biorev=[];DB.leaves=DB.leaves.filter(l=>l.pid!==e.id);DB.leaves.push({id:uid('L'),pid:e.id,type:'Casual',start:D,end:D,by:ME});
 DB.settings.bio={...DB.settings.bio,off:[],mc:{start:'08:00',grace:10},brd:{from:bioAdd(D,-1)},people:[{id:'sp1',no:'1',name:'Staff Madeup',role:'Clerk'},{id:'sp2',no:'2',name:'Helper Madeup',role:'Helper'}]};
 DB.bioLocal=[{u:'962',t:D+' 07:55:00'},{u:'963',t:D+' 08:40:00'},{u:'2',t:D+' 07:50:00'}];BIO.key='';persist();recompute();UI.bioView='day';UI.bioD=D;UI.bioSp='';location.hash='#bio';render();
 const o=p=>({id:p.id,name:p.name});return{D,spec,a:o(a),b:o(bb),c:o(c),e:o(e),f:o(f)}});await d.waitForTimeout(700);await d.evaluate(()=>render());await d.waitForTimeout(300);
const st=id=>d.evaluate(([id,D])=>{const r=bioDay(D).rows.find(r=>r.p.id===id);return{st:r.st,why:r.why||'',i:bioHM(r.first),o:bioHM(r.last),late:r.mcLate||0,n:r.notes.join('; '),ex:!!r.ex}},[id,S.D]);
const btn=(id,a='mn-set')=>`main td.mn-td [data-act="${a}"][data-id="${id}"]`;
const change=async(sel,o)=>{await d.click(sel);await d.waitForTimeout(200);if(o.k)await d.selectOption('#sheetform [name=k]',o.k);if(o.i!=null)await d.fill('#sheetform [name=i]',o.i);if(o.o!=null)await d.fill('#sheetform [name=o]',o.o);if(o.n)await d.fill('#sheetform [name=n]',o.n);await d.click('[data-act="save"]');await d.waitForTimeout(300)};
expect((await st(S.a.id)).st==='Absent'&&(await st(S.e.id)).why.includes('leave')&&(await st(S.f.id)).why.includes('No machine number'),'before: absent, on leave, no machine number');
expect(!!(await d.$(btn(S.b.id)))&&!!(await d.$(btn(S.e.id)))&&!!(await d.$(btn(S.f.id))),'"Change" beside every PGT, also those present, on leave or without a number');
const before=await d.evaluate(s=>brdAll(()=>mcGroups(UI.bioD,UI.bioD)).find(g=>g.s===s).sum,S.spec),tr0=await d.evaluate(()=>trSig());
await d.click(btn(S.a.id));await d.waitForTimeout(200);expect(/Without a change: Absent, no punch/.test(await d.textContent('#mn-info'))&&!(await d.isVisible('#mn-times')),'the form says what the machine has');
await d.click('[data-act="save"]');expect(/Choose the attendance/.test(await d.textContent('.sheet')),'a choice is needed');
await d.selectOption('#sheetform [name=k]','L');await d.click('[data-act="save"]');expect(/time they came in/.test(await d.textContent('.sheet')),'late without a punch needs the time');
await d.screenshot({path:OUT+'attendance-change-form.png'});await d.evaluate(()=>closeSheet());
await change(btn(S.a.id),{k:'P',i:'08:05',o:'14:00',n:'The machine did not read the finger'});let x=await st(S.a.id);
expect(x.st==='Present'&&x.i==='08:05'&&x.o==='14:00'&&/changed by .*did not read/.test(x.n),'absent changed to present, with times: '+JSON.stringify(x));
expect(/changed by/.test(await d.textContent(`main tr:has(${btn(S.a.id).replace('main ','')})`))&&!!(await d.$(btn(S.a.id,'mn-undo'))),'the row says who changed it, with Undo change');
const after=await d.evaluate(s=>brdAll(()=>mcGroups(UI.bioD,UI.bioD)).find(g=>g.s===s).sum,S.spec);expect(after.ok===before.ok+1&&after.abs===before.abs-1,'report and daily report count it');
expect(await d.evaluate(()=>trSig())!==tr0,'trends work the day out again');expect(await d.evaluate(([s,D,id])=>!brdAbsent(s,D).some(o=>o.pid===id),[S.spec,S.D,S.a.id]),'daily review: no longer asked about');
await change(btn(S.b.id),{k:'A',n:'Left at once'});x=await st(S.b.id);expect(x.st==='Absent'&&x.i==='07:55'&&/confirmed absent/.test(x.n),'present changed to absent; the punch still shows');
expect(await d.evaluate(([s,D,id])=>brdAbsent(s,D).find(o=>o.pid===id).c===true&&!brdPending(s,D),[S.spec,S.D,S.b.id]),'absent by hand is confirmed: the department is not asked');
await change(btn(S.e.id),{k:'P',i:'08:00'});x=await st(S.e.id);expect(x.st==='Present'&&!x.why,'on leave changed to present');
await change(btn(S.f.id),{k:'L',i:'08:50'});x=await st(S.f.id);expect(x.st==='Late'&&x.late===50&&/50 min after 08:00/.test(x.n),'no machine number changed to late, 50 min');
await change(btn(S.c.id),{k:'X'});x=await st(S.c.id);expect(x.st==='Excused'&&x.ex,'late changed to excused');
await change(btn(S.c.id),{k:'C'});x=await st(S.c.id);expect(x.why==='Post-call day off'&&await d.evaluate(([D,id])=>DB.bioduty.filter(r=>r.pid===id&&r.d.startsWith(D)).length===1,[S.D,S.c.id]),'changed again to post-call: one record');
/* the review's answer stays beside it and does not win */
await d.evaluate(([D,id])=>{bdSet(id,D,'ab','',{src:'rev'});persist();render()},[S.D,S.a.id]);expect((await st(S.a.id)).st==='Present','a review saying absent does not undo the change');
await d.evaluate(([D,id])=>{DB.bioduty=DB.bioduty.filter(r=>!(r.pid===id&&r.d===D));BD_IX.n=-1;persist();render()},[S.D,S.a.id]);
/* the MS link: same figures, no reason or name of who changed it */
const ms=await d.evaluate(()=>msLocal(DB).filter(r=>r.coll==='bioduty').map(r=>r.data));expect(ms.length===5&&ms.every(r=>r.k&&r.pid&&!r.note&&!r.by),'MS link gets the change, not the reason');
/* staff */
const sb=(id,a='mn-set')=>`#bio-people [data-act="${a}"][data-sid="${id}"]`;const ss=id=>d.evaluate(([id,D])=>{const r=bioDay(D).people.find(r=>r.x.id===id);return{st:r.st,why:r.why,i:bioHM(r.first),note:r.note||''}},[id,S.D]);
expect((await ss('sp1')).st==='Absent','staff: absent before');await d.click(sb('sp1'));await d.waitForTimeout(200);expect(!(await d.$('#sheetform [name=k] option[value="C"]')),'staff: no post-call choice');await d.evaluate(()=>closeSheet());
await change(sb('sp1'),{k:'P',i:'08:10'});let y=await ss('sp1');expect(y.st==='Present'&&y.i==='08:10'&&/changed by/.test(await d.textContent('#bio-people')),'staff changed to present');
await change(sb('sp2'),{k:'V'});y=await ss('sp2');expect(y.why==='On leave','staff on leave: not counted');
expect(await d.evaluate(()=>EXPORTS.bio().sheets.some(s=>JSON.stringify(s).includes('changed by'))),'Excel says it was changed');
await d.click(sb('sp2','mn-undo'));await d.waitForTimeout(300);expect((await ss('sp2')).st==='Present','staff: undone');await d.screenshot({path:OUT+'attendance-change-day.png',fullPage:true});
{const n=await d.evaluate(()=>{UI.bioF='Expected';render();return[+document.querySelector('[data-biof="Expected"] .c').textContent,document.querySelectorAll('main td.mn-td [data-act="mn-set"][data-id]').length]});expect(n[0]>0&&n[0]===n[1],'"Expected" lists the PGTs it counts: '+n);await d.evaluate(()=>{UI.bioF='All';render()})}
expect(await d.evaluate(()=>[...document.querySelectorAll('main td.mn-td .btn')].every(b=>b.getBoundingClientRect().right<=b.closest('.tblwrap').getBoundingClientRect().right+1)),'computer: every button is inside its table, also with a long reason');
/* week view: tap a day */
await d.evaluate(()=>{UI.bioView='io';UI.ioW=brevMon(UI.bioD);UI.ioF='all';render()});await d.waitForTimeout(700);await d.evaluate(()=>render());
const cell=`#io-tbl td[data-io="${S.a.id}|${S.D}"]`;expect(/changed/.test(await d.textContent(cell))&&!!(await d.$('#mn-hint')),'week: marked as changed');await d.click(cell);await d.waitForTimeout(200);
expect(await d.inputValue('#sheetform [name=k]')==='P'&&await d.inputValue('#sheetform [name=i]')==='08:05','week: tapping the day opens the change');await d.evaluate(()=>closeSheet());
/* profile */
await d.evaluate(id=>{location.hash='#pgt-'+id},S.a.id);await d.waitForTimeout(700);expect(/Changed by hand · 1/.test(await d.textContent('#pgt-man')),'profile lists the changes');
await d.click('#pgt-man [data-pick]');await d.waitForTimeout(200);const D2=await d.evaluate(D=>bioAdd(D,-1),S.D);await d.fill('#sheetform [name=d]',D2);await d.waitForTimeout(100);await d.selectOption('#sheetform [name=k]','O');await d.click('[data-act="save"]');await d.waitForTimeout(400);
expect(/Changed by hand · 2/.test(await d.textContent('#pgt-man')),'profile: another day changed');
await d.evaluate(()=>{document.querySelector('#pgt-man details').open=true});await d.click(`#pgt-man [data-act="mn-undo"][data-d="${S.D}"]`);await d.waitForTimeout(300);expect((await st(S.a.id)).st==='Absent','undone: back to the machine\'s record');
/* phone, viewer */
await d.evaluate(()=>{UI.bioView='day';location.hash='#bio'});await d.setViewportSize({width:390,height:844});await d.waitForTimeout(500);expect(await d.evaluate(()=>document.documentElement.scrollWidth)<=391,'phone: fits the screen');
await d.evaluate(()=>{isViewer=()=>true;render()});await d.waitForTimeout(300);expect(!(await d.$('[data-act="mn-set"]')),'a viewer cannot change attendance');
await b.close()})();
