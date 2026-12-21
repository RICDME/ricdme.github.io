const path=require('path');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');
/* Daily attendance review (p109): the day before, absent PGTs only; the focal person says post-call yes or no;
   the office approves (post-call day off / confirmed absent); then the day's report prints and downloads.
   Made-up machine numbers and punches in the prototype. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:900}});
const R={'qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,200))});await d.goto(U);await d.waitForTimeout(1200);
/* yesterday: A and B no punch (absent), C on time, E late; no off days or holidays */
const S=await d.evaluate(()=>{const D=bioAdd(iso(TODAY),-1);DB.settings.bio={...(DB.settings.bio||{}),off:[]};DB.settings.bioHol=[];const ok=p=>!bioWhy(p,D);const by={};surPop().filter(ok).forEach(p=>{(by[p.spec]=by[p.spec]||[]).push(p)});
 const spec=Object.keys(by).find(s=>by[s].length>=4),[a,bb,c,e]=by[spec];DB.pgts.forEach(p=>{p.bioNo=''});a.bioNo='961';bb.bioNo='962';c.bioNo='963';e.bioNo='964';
 DB.bioex=[];DB.bioduty=[];DB.biorev=[];DB.settings.bio={...(DB.settings.bio||{}),off:[],mc:{start:'08:00',grace:10},brd:{from:bioAdd(D,-7)}};DB.settings.bioHol=[];
 DB.settings.bioFocal={[spec]:{name:'Dr. Focal Madeup',mobile:'03001234567'}};
 DB.bioLocal=[{u:'963',t:D+' 07:55:00'},{u:'964',t:D+' 08:40:00'}];BIO.key='';persist();recompute();
 const o=p=>({id:p.id,name:p.name});return{D,spec,a:o(a),b:o(bb),c:o(c),e:o(e)}});
await d.evaluate(()=>{location.hash='#bio';UI.bioView='week';UI.bioSp='';render()});await d.waitForTimeout(900);await d.evaluate(()=>render());await d.waitForTimeout(600);
const tabs=await d.$$eval('.att-tabs [data-bioview]',x=>x.map(y=>y.textContent));expect(tabs.includes('Daily review')&&!tabs.includes('Weekly review'),'the tab is now "Daily review"');
expect(await d.textContent('#brd-day')===await d.evaluate(D=>brdLong(D),S.D),'opens on yesterday');
let row=await d.textContent(`#brd-tbl tr[data-brdspec="${S.spec}"]`);
expect(/Dr\. Focal Madeup/.test(row)&&(await d.textContent(`#brd-tbl tr[data-brdspec="${S.spec}"] td.num`)).trim()==="2"&&/Not sent/.test(row),'the department: focal person, 2 with no punch, not sent: '+row.replace(/\s+/g,' '));
expect(/Waiting for/.test(await d.textContent('#brd-rep'))&&!(await d.$('[data-act="brd-print"]')),'no report until the departments are approved');
expect(!!(await d.$('#brd-due')),'earlier days not finished are listed');
// make and send
await d.click(`#brd-tbl tr[data-brdspec="${S.spec}"] [data-act="brd-make"]`);await d.waitForTimeout(500);
const M=await d.evaluate(()=>({h:location.hash,raw:JSON.stringify(UI.msg).slice(0,600),text:UI.msg.text,recs:UI.msg.recs.map(r=>({m:r.mobile,link:r.vars.link,sp:r.vars.specialty}))}));
expect(M.h==='#messages'&&M.recs.length===1&&M.recs[0].m==='03001234567'&&/brev|attendance-review/.test(M.recs[0].link)&&/post-call/.test(M.text)&&/\{link\}/.test(M.text),'Make and send: the WhatsApp page with the focal person and the link '+M.h+' '+M.raw);
const RV=await d.evaluate(sp=>{const r=DB.biorev.find(x=>x.spec===sp);return{id:r.id,v:r.v,from:r.from,to:r.to,pids:r.rows.map(o=>o.pid),sent:!!r.sentAt}},S.spec);
expect(RV.v===4&&RV.from===S.D&&RV.to===S.D&&RV.pids.length===2&&RV.pids.includes(S.a.id)&&RV.pids.includes(S.b.id)&&RV.sent,'one review for the department and day, absent PGTs only');
// the focal person's page
await d.evaluate(i=>{location.hash='#brevpre-'+i},RV.id);await d.waitForTimeout(800);
const ft=await d.textContent('#brdform');
expect(/Daily attendance review/.test(ft)&&ft.includes(S.a.name)&&ft.includes(S.b.name)&&!ft.includes(S.c.name)&&!ft.includes(S.e.name),'the form lists only the absent PGTs (not the late one)');
expect(await d.$$eval('#brdform input[type=radio]',x=>x.length)===4,'one Yes / No question per PGT');
await d.click('[data-act="brdp-go"]');await d.waitForTimeout(150);expect(/Answer Yes or No/.test(await d.textContent('#breverr')),'every PGT must be answered');
await d.check(`#brdform input[name="pc|${S.a.id}"][value="y"]`);await d.check(`#brdform input[name="pc|${S.b.id}"][value="n"]`);
await d.fill(`#brdform [name="n|${S.a.id}"]`,'Night ER the day before');await d.fill('#brdform [name="by"]','Dr. Focal Madeup');
await d.click('[data-act="brdp-go"]');await d.waitForTimeout(500);expect(await d.isVisible('#brev-thanks'),'sent: thank you');
const ans=await d.evaluate(i=>brevGet(i).ans,RV.id);
expect(ans[S.a.id+'|'+S.D].w==='Post-call day off'&&ans[S.a.id+'|'+S.D].n==='Night ER the day before'&&ans[S.b.id+'|'+S.D].w==='Absent','answers saved: A post-call (with the note), B not');
// the office approves
await d.evaluate(()=>{location.hash='#bio';UI.bioView='week';render()});await d.waitForTimeout(500);
row=await d.textContent(`#brd-tbl tr[data-brdspec="${S.spec}"]`);expect(/To approve/.test(row)&&!!(await d.$(`#brd-tbl tr[data-brdspec="${S.spec}"] a.primary`)),'the department shows "To approve"');
await d.evaluate(i=>{location.hash='#brev-'+i},RV.id);await d.waitForTimeout(600);
const ot=await d.textContent('#brd-rtbl');expect(/Yes, post-call/.test(ot)&&/No/.test(ot)&&/Night ER/.test(ot),'office page: what the department said');
expect(await d.inputValue(`[data-brdo="${S.a.id}|${S.D}"]`)==='Post-call day off'&&await d.inputValue(`[data-brdo="${S.b.id}|${S.D}"]`)==='Absent','decisions filled from the answers');
await d.click('[data-act="brd-apply"]');await d.waitForTimeout(500);
const ap=await d.evaluate(([i,a,bb,D])=>{const r=brevGet(i),ra=bdRec(a,D),rb=bdRec(bb,D),day=bioDay(D).rows;return{ap:r.applied,ka:ra&&ra.k,kb:rb&&rb.k,sa:day.find(x=>x.p.id===a).st,wa:day.find(x=>x.p.id===a).why,sb:day.find(x=>x.p.id===bb).st,nb:day.find(x=>x.p.id===bb).notes.join()}},[RV.id,S.a.id,S.b.id,S.D]);
expect(ap.ap&&ap.ap.pc===1&&ap.ap.abs===1&&ap.ka==='pc'&&ap.kb==='ab','approved: A post-call day off, B confirmed absent');
expect(ap.wa==='Post-call day off'&&ap.sa!=='Absent'&&ap.sb==='Absent'&&/confirmed/.test(ap.nb),'attendance: A not counted (post-call), B absent (confirmed)');
expect(/Approved/.test(await d.textContent('#brd-done')),'the review says approved');
// the report
await d.evaluate(()=>{location.hash='#bio';UI.bioView='week';render()});await d.waitForTimeout(500);
row=await d.textContent(`#brd-tbl tr[data-brdspec="${S.spec}"]`);expect(/Approved/.test(row)&&/1 post-call, 1 absent/.test(row),'the department: approved, 1 post-call, 1 absent');
const ready=!!(await d.$('[data-act="brd-print"]'))&&!!(await d.$('[data-export="brd"]'));
expect(ready||/Waiting for/.test(await d.textContent('#brd-rep')),'report panel shown');
// other departments still have absent PGTs that day (nobody else punched): they hold the report back
const others=await d.evaluate(D=>brevSpecs().filter(s=>brdPending(s,D)),S.D);
expect(others.every(s=>s!==S.spec),'this department no longer holds the report back');
await d.evaluate(([D,sp])=>{brevSpecs().filter(s=>s!==sp).forEach(s=>{const r=brdFind(s,D)||brdMake(s,D);brdApply(r)});render()},[S.D,S.spec]);await d.waitForTimeout(400);
expect(!!(await d.$('[data-act="brd-print"]'))&&!!(await d.$('[data-export="brd"]')),'every department approved: Print and Excel ready');
const X=await d.evaluate(()=>{const x=EXPORTS.brd();return{file:x.file,names:x.sheets.map(s=>s.name||s[0]||''),raw:JSON.stringify(x.sheets)}});
expect(X.file.includes(S.D)&&X.raw.includes('Post-call')&&X.raw.includes(S.a.name)&&X.raw.includes(S.b.name),'Excel: the day, with a Post-call sheet and the absent PGTs');
const html=await d.evaluate(D=>{let out='';const o=window.open;window.open=()=>({document:{write:h=>{out+=h},close:()=>{}}});try{brdPrint(D)}finally{window.open=o}return out},S.D);
expect(/PGT daily attendance/.test(html)&&/<b>1<\/b><span>post-call or excused/.test(html)&&!html.includes(S.a.name)&&html.includes(S.b.name)&&/Approved by the DME&amp;T office/.test(html)&&html.includes('Dr. Focal Madeup'),'printed report: absent PGT named, post-call counted (not named), who answered and approved');
// open again takes the approval back
await d.evaluate(i=>{location.hash='#brev-'+i},RV.id);await d.waitForTimeout(500);await d.click('[data-act="brd-reopen"]');await d.waitForTimeout(400);
const back=await d.evaluate(([i,a,D])=>({ap:!!brevGet(i).applied,rec:bdRec(a,D)}),[RV.id,S.a.id,S.D]);expect(!back.ap&&!back.rec,'Open again: approval and the post-call record taken back');
// an earlier weekly review stays readable
await d.evaluate(()=>{DB.biorev.push({id:'BROLD1',key:'k',spec:'Made-up dept',from:'2026-11-02',to:'2026-11-08',rows:[],ans:{},log:[]});persist();location.hash='#bio';UI.bioView='week';render()});await d.waitForTimeout(400);
expect(/Earlier weekly reviews · 1/.test(await d.textContent('#brd-old')),'earlier weekly reviews listed');
await d.evaluate(()=>document.querySelector('#brd-old').open=true);await d.click('[data-brwk="1"]');await d.waitForTimeout(300);
expect(!!(await d.$('#brev-list'))&&!!(await d.$('#brd-back')),'the weekly review page can still be opened, with a way back');
await d.click('[data-brwk="0"]');await d.waitForTimeout(300);expect(!!(await d.$('#brd-tbl')),'back to the daily review');
// settings: which departments get the daily review
await d.evaluate(()=>{location.hash='#bio';UI.bioView='week';render()});await d.waitForTimeout(400);
const SP=await d.evaluate(()=>brevSpecs());
await d.click('[data-act="brd-set"]');await d.waitForTimeout(300);
expect((await d.$$('.sheet [data-brds]')).length===SP.length&&(await d.$$('.sheet [data-brds]:checked')).length===SP.length,'settings: every department ticked at first');
const other=SP.find(s=>s!==S.spec);
await d.uncheck(`.sheet [data-brds="${other}"]`);await d.waitForTimeout(300);
expect(await d.evaluate(o=>!brdSpecs().includes(o)&&DB.settings.bio.brd.specs.length===brevSpecs().length-1,other),'a department unticked: no daily review for it');
await d.evaluate(()=>closeSheet());await d.waitForTimeout(300);
expect(!(await d.$(`#brd-tbl tr[data-brdspec="${other}"]`))&&!!(await d.$(`#brd-tbl tr[data-brdspec="${S.spec}"]`)),'the unticked department is not in the table');
expect(/for \d+ of \d+ departments/.test(await d.textContent('#brd-only')),'the page says only some departments');
await d.evaluate(()=>{location.hash='#settings';render()});await d.waitForTimeout(500);
expect(await d.evaluate(()=>!!document.querySelector('#set-brd [data-brds]')&&!!document.querySelector('#set-brd [data-brdfrom]')),'Settings has the Daily attendance review section');
await d.evaluate(()=>{const g=ST_GROUPS.find(x=>x[3].includes('set-brd'));if(g)stShow(g[0])});await d.waitForTimeout(300);
await d.check(`#set-brd [data-brds="${other}"]`);await d.waitForTimeout(300);
expect(await d.evaluate(()=>!DB.settings.bio.brd.specs&&brdSpecs().length===brevSpecs().length),'ticked again from Settings: every department');
// remove earlier days not finished
await d.evaluate(D=>{DB.biorev=DB.biorev.filter(r=>!brdIs(r));persist();UI.brD=D;location.hash='#bio';UI.bioView='week';render()},S.D);await d.waitForTimeout(500);
const due=await d.evaluate(()=>brdDue().map(x=>x[0]));
expect(due.length>=2&&!!(await d.$('#brd-due [data-act="brd-skip"]'))&&!!(await d.$('#brd-due [data-act="brd-skipall"]')),'days not finished: Remove on each, and Remove all');
const D2=due[0];await d.evaluate(([sp,D])=>{brdMake(sp,D);persist();render()},[S.spec,D2]);await d.waitForTimeout(300);
await d.click(`#brd-due [data-act="brd-skip"][data-d="${D2}"]`);await d.waitForTimeout(300);await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
const sk=await d.evaluate(([sp,D])=>({skip:!!DB.settings.bio.brd.skip[D],rev:!!brdFind(sp,D),bin:binList().some(b=>b.kind==='brev'&&b.rec.from===D),due:brdDue().map(x=>x[0])}),[S.spec,D2]);
expect(sk.skip&&!sk.rev&&sk.bin&&!sk.due.includes(D2),'Remove: the day is no longer listed, its review deleted to Removed records');
await d.click('#brd-due [data-act="brd-skipall"]');await d.waitForTimeout(300);await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
expect(await d.evaluate(()=>brdDue().length===0)&&!(await d.$('#brd-due')),'Remove all: no earlier days left');
await d.evaluate(D=>{UI.brD=D;render()},D2);await d.waitForTimeout(300);
expect(!!(await d.$('#brd-off [data-act="brd-unskip"]')),'a removed day says so, with Review again');
await d.click('#brd-off [data-act="brd-unskip"]');await d.waitForTimeout(300);
expect(await d.evaluate(D=>!DB.settings.bio.brd.skip[D]&&brdDue().map(x=>x[0]).includes(D)===false&&brdSpecs().some(s=>brdPending(s,D)),D2),'Review again: the day is back');
// reviews start from: earlier days are not listed
await d.evaluate(D=>{DB.settings.bio.brd={from:D};persist();UI.brD=D;render()},S.D);await d.waitForTimeout(300);
expect(await d.evaluate(()=>brdDue().length===0),'reviews start from yesterday: no earlier days listed');
await d.evaluate(()=>{delete DB.settings.bio.brd;persist();render()});await d.waitForTimeout(300);
expect(await d.evaluate(()=>DB.settings.bio.brd&&DB.settings.bio.brd.from===brdYest()),'first opened: daily reviews start from yesterday');
// phone width
await d.setViewportSize({width:390,height:800});await d.evaluate(()=>render());await d.waitForTimeout(400);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),'phone: the daily review fits the screen');
await d.evaluate(i=>{location.hash='#brevpre-'+i},RV.id);await d.waitForTimeout(700);
expect(await d.evaluate(()=>document.documentElement.scrollWidth<=392),'phone: the focal person\'s form fits the screen');
expect(errs.length===0,'no page errors');
await b.close()})();
