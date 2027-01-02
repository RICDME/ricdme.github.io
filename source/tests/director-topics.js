const path=require('path'),fs=require('fs'),{execFileSync}=require('child_process');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Topics for the Executive Director (p131, sql/30): only the Director sees the page; add, decide, discuss again, edit,
   delete, print, lost connection, another device; with PGURL: nobody else can read the topics. Made-up topics. */
const expect=(ok,what)=>{console.log(ok?'ok:':'ERR expected:',what);if(!ok)process.exitCode=1};
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:900}});await ctx.route(/^https?:/,r=>r.abort());
const d=await ctx.newPage(),errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message,(e.stack||'').slice(0,300))});
await d.goto(U);await d.waitForTimeout(1000);const w=ms=>d.waitForTimeout(ms),tx=async q=>(await d.$(q))?(await d.textContent(q)).replace(/\s+/g,' ').trim():'';
await d.evaluate(()=>{ME=DB.staff.find(s=>s.me||/^Director of Medical/.test(s.desig)).name;render()});await w(200);
await d.click('nav a[href="#edt"]');await w(400);
expect(/Only you can see/.test(await tx('#main'))&&/Nothing to discuss/.test(await tx('#ed-list')),'the page opens from the menu, empty');
const add=async(t,u)=>{await d.fill('#ed-new',t);if(u)await d.check('#ed-nurg');await d.press('#ed-new','Enter');await w(250)};
await add('New simulation room');await add('Workshop fund',true);await add('Library hours');
let T=await d.$$eval('.ed-t',x=>x.map(e=>e.textContent));expect(T.join()==='Workshop fund,New simulation room,Library hours'&&await d.inputValue('#ed-new')==='','added with Enter, urgent first: '+T);
const C=t=>`.ed-card:has(.ed-t:text-is("${t}")) `;
await d.click(C('Workshop fund')+'[data-act="ed-dec"]');await d.click(C('Workshop fund')+'[data-o="other"]');await w(150);expect(/Write the decision first/.test(await tx('.ed-card .err')),'other decision needs words');
await d.fill(C('Workshop fund')+'textarea','Yes, from\nnext month');await d.evaluate(()=>render());await w(200);expect(await d.inputValue(C('Workshop fund')+'textarea')==='Yes, from\nnext month','typed words stay when the page is redrawn');
await d.screenshot({path:OUT+'director-topics.png'});
/* connection lost */
await d.evaluate(()=>{window.__a=edApi;edApi=async()=>({error:'net'})});await d.click(C('Workshop fund')+'[data-o="yes"]');await w(200);
expect(/Not saved: no connection/.test(await tx('.ed-card .err'))&&/next month/.test(await d.inputValue(C('Workshop fund')+'textarea'))&&await d.evaluate(()=>edOpen().length)===3,'no connection: says so, keeps the words');await d.evaluate(()=>{edApi=window.__a});
await d.click(C('Workshop fund')+'[data-o="yes"]');await w(250);expect(await d.evaluate(()=>edOpen().length)===2,'decided: leaves the list');
await d.click(C('Library hours')+'[data-act="ed-dec"]');await d.fill(C('Library hours')+'textarea','Bring the figures');await d.click(C('Library hours')+'[data-o="again"]');await w(250);
expect(/Discuss again/.test(await tx(C('Library hours')))&&/Bring the figures/.test(await tx(C('Library hours'))),'discuss again: stays with what was said');
/* changed on another device */
await d.click(C('New simulation room')+'[data-act="ed-edit"]');await w(200);await d.evaluate(()=>{const x=DB.edLocal.find(t=>t.t==='New simulation room');x.rev++;x.n='From the phone'});
await d.fill('[name="n"]','Cost and place');await d.click('[data-act="save"]');await w(250);expect(/another device/.test(await tx('#sheeterr'))&&await d.evaluate(()=>DB.edLocal.find(t=>t.t==='New simulation room').n)==='From the phone','a change from another device is not overwritten');
await d.click('[data-act="save"]');await w(300);expect(/Cost and place/.test(await tx(C('New simulation room'))),'saved the second time');
await d.evaluate(()=>{window.__h='';window.open=()=>({document:{write:h=>{window.__h+=h},close(){}}})});await d.click('[data-act="ed-print"]');expect(await d.evaluate(()=>/Topics to discuss/.test(__h)&&/Cost and place/.test(__h)&&!/Workshop fund/.test(__h)),'print: the topics to discuss');
await d.click('[data-edtab="done"]');await w(200);expect(/Workshop fund/.test(await tx('#ed-list'))&&/Approved/.test(await tx('#ed-list'))&&/next month/.test(await tx('#ed-list')),'decided list');
await d.fill('#ed-q','zzz');await w(150);expect(/Nothing matches/.test(await tx('#ed-list')),'search');await d.fill('#ed-q','');await w(150);
await d.click('[data-act="ed-back"]');await w(250);expect(await d.evaluate(()=>edOpen().length)===3,'put back on the list');
await d.evaluate(()=>{location.hash='#overview'});await w(700);expect(/^3 topics to discuss with the Executive Director1 urgentOpen$/.test(await tx('.ed-line'))&&/3/.test(await tx('nav a[href="#edt"] .cnt')),'dashboard and menu show the number only: '+await tx('.ed-line'));await d.screenshot({path:OUT+'director-topics-dash.png'});
expect(await d.evaluate(()=>!JSON.stringify(DB.audit).includes('simulation')&&!(vSearch(UI.gq='simulation room')).includes('New simulation')),'not in the activity log or search');
await d.evaluate(()=>{UI.gq='';location.hash='#edt';ED.tab='open'});await d.setViewportSize({width:390,height:800});await w(500);await d.click(C('New simulation room')+'[data-act="ed-dec"]');await w(200);
expect(await d.evaluate(()=>document.documentElement.scrollWidth)<=391,'fits a phone');await d.screenshot({path:OUT+'director-topics-phone.png'});
await d.click(C('Library hours')+'[data-act="ed-edit"]');await w(200);await d.click('#ed-del');await d.click('#ed-del');await w(300);expect(await d.evaluate(()=>edOpen().length)===2,'deleted after a second tap');
/* anyone else, Admins too */
for(const role of['Admin','Editor','Viewer']){const r=await d.evaluate(async role=>{DB.staff=DB.staff.filter(s=>s.name!=='Other Madeup');DB.staff.push({name:'Other Madeup',desig:'Deputy Director',role,sections:['pgts'],seeAll:true});ME='Other Madeup';location.hash='#overview';route=parse();render();await new Promise(r=>setTimeout(r,150));const a=!!document.querySelector('nav a[href="#edt"],.ed-line');location.hash='#edt';await new Promise(r=>setTimeout(r,250));return{a,t:document.getElementById('main').textContent}},role);
 expect(!r.a&&!/simulation|Workshop fund/.test(r.t),role+': no menu entry, no line, no topics')}
expect(!errs.length,'no page errors');
/* the database: each login only its own */
const PG=process.env.PGURL;if(!PG){console.log('database part skipped: set PGURL');await b.close();return}
const run=q=>execFileSync('psql',[PG,'-q','-t','-A','-v','ON_ERROR_STOP=1','-f','-'],{encoding:'utf8',input:q,stdio:['pipe','pipe','pipe']}).trim(),J=q=>JSON.parse(run(q).split('\n').pop());
const S=fs.readFileSync(path.join(__dirname,'..','sql','30_director_topics.sql'),'utf8');run(S);run(S);expect(true,'30 can be run twice');
const id={'ed-dir':'44444444-4444-4444-4444-444444444441','ed-adm':'44444444-4444-4444-4444-444444444442','ed-edit':'44444444-4444-4444-4444-444444444443'};const as=e=>`set role authenticated;set request.jwt.claims='{"email":"${e}"}';set request.jwt.claim.sub='${id[e.split('@')[0]]}';`,A=as('ed-dir@example.org'),B=as('ed-adm@example.org'),E=as('ed-edit@example.org');
const clean="delete from dme_ed_topic where owner like 'ed-%@example.org';delete from dme_staff where email like 'ed-%@example.org';";
run(clean+"insert into dme_staff(email,name,role,active,uid) values('ed-dir@example.org','A','Admin',true,'"+id['ed-dir']+"'),('ed-adm@example.org','B','Admin',true,'"+id['ed-adm']+"'),('ed-edit@example.org','C','Editor',true,'"+id['ed-edit']+"')");
try{const no=q=>{try{run(q);return false}catch(e){return/permission denied/.test(String(e.stderr))}};
expect(J(A+`select dme_ed_save('T1','{"t":"Private","open":true,"dec":[]}',0)`).rev===1&&J(A+'select dme_ed_list()').topics[0].t==='Private','the Director saves and reads');
expect(J(B+'select dme_ed_list()').topics.length===0&&J(E+'select dme_ed_list()').error==='not_allowed','another Admin gets nothing, an Editor is refused');
expect(J(B+`select dme_ed_save('T1','{"t":"Mine"}',1)`).error==='changed'&&J(B+"select dme_ed_del('T1')").ok&&J(A+'select dme_ed_list()').topics[0].t==='Private','another Admin cannot change or delete it');
expect(J(A+`select dme_ed_save('T1','{"t":"Two"}',1)`).rev===2&&J(A+`select dme_ed_save('T1','{"t":"Old"}',1)`).error==='changed','an older copy does not overwrite');
expect(no(B+'select * from dme_ed_topic')&&no('set role anon;select dme_ed_list()')&&no('set role anon;select * from dme_ed_topic'),'the table cannot be read directly, and not without signing in');
expect(J(A+"select dme_ed_del('T1')").ok&&J(A+'select dme_ed_list()').topics.length===0,'deleted')}finally{run(clean)}
await b.close()})();
