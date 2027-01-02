const path=require('path'),fs=require('fs'),cp=require('child_process');const N=path.join(__dirname,'node_modules')+'/';const U='file://'+path.join(__dirname,'..','dist','ric-dme-office.html');const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* How a workshop's net income is divided (p130): 60 / 30 / 10, the course director's share divided with the faculty
   on the proposal form or on the workshop page; PDF, finance, report, settings; workshops already held too. Made-up data. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:900}});
await ctx.route('https://**',r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/jspdf.umd.min.js',r=>r.fulfill({path:N+'jspdf/dist/jspdf.umd.min.js',contentType:'application/javascript'}));
const d=await ctx.newPage();d.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));await d.goto(U);await d.waitForTimeout(1200);
/* a form made before this question: it is added once; removed by the office it stays removed; held workshops too */
const up=await d.evaluate(()=>{const o={pfq:defPfQ().filter(q=>q.type!=='split'),stage:1},a=pbUpgrade(o),n=o.pfq.filter(q=>q.type==='split').length;o.pfq=o.pfq.filter(q=>q.type!=='split');pbUpgrade(o);const h={pfq:defPfQ().filter(q=>q.type!=='split'),stage:6};pbUpgrade(h);
 return{a,n,again:o.pfq.some(q=>q.type==='split'),held:h.pfq.some(q=>q.type==='split')}});expect(up.a&&up.n===1&&!up.again&&up.held,'older forms get the question once: '+JSON.stringify(up));
const id=await d.evaluate(()=>{const w=blankWs({id:'WSPLIT',title:'Made-up split workshop',dept:DB.specs[0].name,focal:'',director:'',month:'2027-03',stage:1,seats:null,fee:null,reg:{registered:0,paid:0,attended:0},incomes:[],expenses:[],log:[],check:{}});DB.workshops.push(w);persist();location.hash='#pfill-WSPLIT';return w.id});await d.waitForTimeout(600);
if(!(await d.$('#pfform')))console.log('ERR no proposal form at '+await d.evaluate(()=>location.hash));
const W='.sbw[data-sbw="split"]';expect(/60% course director and faculty.*30% DME&T fund.*10% Director Medical Education and Training/s.test(await d.textContent(W)),'the form says 60 / 30 / 10');
/* course director and two faculty */
const names=await d.evaluate(()=>[...document.querySelector('[name="pf-director"]').options].filter(o=>o.value&&o.value!=='__other').slice(0,3).map(o=>o.value));
await d.selectOption('[name="pf-director"]',names[0]);const R='.sbw[data-sbw="roster"]';
await d.selectOption(R+' .sbrow:nth-child(1) [data-f="name"]',names[1]);await d.click(R+' [data-sb="radd"]:not([data-ext])');await d.selectOption(R+' .sbrow:nth-child(2) [data-f="name"]',names[2]);
await d.click(R+' button[data-ext]');await d.fill(R+' .sbrow:nth-child(3) [data-f="name"]','Dr. External Madeup');await d.waitForTimeout(150);
const rows=()=>d.$$eval(W+' .sbrow',L=>L.map(l=>[l.querySelector('b').textContent,l.querySelector('input').value]));let r=await rows();
expect(r.length===4&&r[0][0]===names[0]&&r[1][0]===names[1]&&r[2][0]===names[2]&&r[3][0]==='Dr. External Madeup','one row for the course director and each faculty member: '+JSON.stringify(r));
const pc=(i,v)=>d.fill(`${W} .sbrow:nth-child(${i}) input`,v);await pc(2,'25');await pc(3,'25');
expect(/1 faculty member still/.test(await d.textContent(W+' .wsd-t')),'says who is still to fill in');
const read=()=>d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WSPLIT'),o=formRead(document.getElementById('pfform'),w.pfq.filter(q=>q.type==='split'),'pf-');return{v:o.vals.split,m:o.missing.map(q=>q.t).filter(t=>/share/.test(t))}});
expect(/External Madeup/.test((await read()).m.join()),'cannot be sent with a faculty member left blank');
await pc(4,'60');expect(/110%/.test(await d.textContent(W+' .wsd-t'))&&/more than 100/.test((await read()).m.join()),'more than 100% is refused');
await pc(4,'0');r=await rows();expect(r[0][1]==='50'&&/30% of the net income/.test(await d.textContent(W+' .sbrow:nth-child(1)'))&&/15% of the net income/.test(await d.textContent(W+' .sbrow:nth-child(2)')),'25 + 25: the course director keeps 50 (30% of the net income)');
expect((await read()).m.length===0,'complete');await (await d.$(W)).screenshot({path:OUT+'ws-split-form.png'});
/* a faculty member removed: the rest keep their figures */
await d.click(R+' .sbrow:nth-child(3) [data-sb="del"]');await d.waitForTimeout(100);r=await rows();expect(r.length===3&&r[1][1]==='25','removed from the faculty table: gone here too, the others kept');
await d.setViewportSize({width:390,height:844});await d.waitForTimeout(200);expect(await d.evaluate(()=>document.documentElement.scrollWidth)<=391,'phone: fits the screen');await (await d.$(W)).screenshot({path:OUT+'ws-split-phone.png'});await d.setViewportSize({width:1280,height:900});
/* the office page and the figures */
const v=(await read()).v;await d.evaluate(v=>{const w=DB.workshops.find(x=>x.id==='WSPLIT'),V={...exampleProposal().final,title:w.title,director:v[0].name,focal:v[0].name,date:'2027-03-20',faculty:v.slice(1).map(r=>({name:r.name,desig:'Professor',inst:PB_RIC,role:'Assessor'})),split:v};
 w.proposal={submitted:{values:V,at:new Date().toISOString(),by:'Focal'},final:JSON.parse(JSON.stringify(V)),versions:1};w.stage=2;persist();location.hash='#prop-WSPLIT'},v);await d.waitForTimeout(600);
expect(/\(course director\): 50%/.test(await d.textContent('#propform'))&&!/share is divided · edited/.test(await d.textContent('#propform')),'office: the proposed division shows');
await d.fill('#propform '+W+' .sbrow:nth-child(2) input','40');await d.click('[data-act="pr-save"]');await d.waitForTimeout(400);
expect(await d.evaluate(()=>{const f=DB.workshops.find(x=>x.id==='WSPLIT').proposal;return f.final.split[0].pct===35&&f.final.split[1].pct===40&&f.submitted.values.split[0].pct===50}),'office: the division can be changed; the proposed one is kept');
const F=await d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WSPLIT');applyProposal(w);w.stage=6;w.feeCollected=100001;w.expenses=[];persist();return{d:finDist(w).map(r=>[r.l,r.pct,r.amt]),t:reportText(w,fin(w),null),x:JSON.stringify(EXPORTS.ws(w.id).sheets),o:(z=>finDist({...z,date:'2026-12-20'}).map(r=>[r.l,r.pct]))({...w,proposal:null})}});
expect(JSON.stringify(F.d.map(x=>x[1]))==='[21,24,15,30,10]'&&F.d.reduce((s,x)=>s+x[2],0)===100001,'amounts: 21, 24, 15, 30, 10% and they add up: '+JSON.stringify(F.d));
expect(/DME&T fund 30% = 30,000; Director Medical Education and Training 10%/.test(F.t)&&F.x.includes(names[1])&&/Director Medical Education and Training \(10%\)/.test(F.x),'report text and Excel');
expect(JSON.stringify(F.o)==='[["Course director",60],["DME&T fund",30],["Director Medical Education and Training",10]]','already held: 60 / 30 / 10 too');
await d.evaluate(()=>{location.hash='#ws-WSPLIT'});await d.waitForTimeout(600);expect((await d.$$('.wsd-r')).length>=5,'workshop page lists who gets what');
const pdf=async(js,f)=>{const s=await d.evaluate(js);fs.writeFileSync(OUT+f,Buffer.from(s,'base64'));return cp.execFileSync('pdftotext',['-layout',OUT+f,'-'],{encoding:'utf8'})};
let t=await pdf(async()=>{await bioLoadPdf();return wspDraw(DB.workshops.find(x=>x.id==='WSPLIT'),{}).output('datauristring').split(',')[1]},'ws-split.pdf');
expect(/DIVISION OF THE NET INCOME/i.test(t)&&/35%\s+21%/.test(t)&&/40%\s+24%/.test(t)&&/DME&T fund\s+30%/.test(t)&&/10%/.test(t),'proposal PDF: the division as a table');
cp.execFileSync('pdftoppm',['-png','-r','80',OUT+'ws-split.pdf',OUT+'ws-split']);
t=await pdf(()=>wrpDraw(DB.workshops.find(x=>x.id==='WSPLIT'),{}).output('datauristring').split(',')[1],'ws-split-report.pdf');expect(/Director Medical Education and Training \(10%\)/.test(t)&&/Faculty/.test(t),'report PDF: the division');
/* a workshop already held, without a proposal: divided on its page */
await d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WSPLIT'),z=JSON.parse(JSON.stringify(w));Object.assign(z,{id:'WOLD',title:'Made-up held workshop',date:'2026-10-10',month:'2026-10',proposal:null,director:'Dr. Director Madeup',feeCollected:100000});DB.workshops.push(z);persist();location.hash='#ws-WOLD'});await d.waitForTimeout(600);
await d.click('[data-act="wsd-open"]');await d.waitForTimeout(300);const SR=i=>`#wsd-rows .sbrow:nth-child(${i}) `;await d.fill(SR(1)+'[data-f="name"]','Dr. One Madeup');await d.fill(SR(1)+'[data-f="pct"]','25');await d.click('[data-wsdx="add"]');await d.fill(SR(2)+'[data-f="name"]','Dr. Two Madeup');await d.fill(SR(2)+'[data-f="pct"]','85');
await d.click('[data-act="save"]');await d.waitForTimeout(200);expect(/more than 100/.test(await d.textContent('#sheeterr')),'held: over 100% refused');await d.fill(SR(2)+'[data-f="pct"]','25');expect(/keeps 50%: PKR 30,000 of PKR 60,000/.test(await d.textContent('#wsd-left')),'held: what the course director keeps');await d.screenshot({path:OUT+'ws-split-held.png'});
await d.click('[data-act="save"]');await d.waitForTimeout(500);const hr=await d.$$eval('.wsd-r',L=>L.map(x=>x.textContent.replace(/\s+/g,' ')));expect(hr.length===10&&/Dr\. One Madeup \(15%\)PKR 15,000/.test(hr[1]),'held: the amounts show on the page: '+hr.join(' | '));await d.screenshot({path:OUT+'ws-split-heldpage.png',fullPage:true});
expect(await d.evaluate(()=>[...document.querySelectorAll('.wsd-r .num')].every(c=>c.getBoundingClientRect().right<=c.closest('.tblwrap').getBoundingClientRect().right+1)),'held: no amount is cut off');
/* divided on the page over a proposal: used until the proposal's own division is changed */
const ov=await d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WSPLIT');w.split=[{name:'X',pct:90,cd:1},{name:'Dr. One Madeup',pct:10}];const a=finDist(w)[1].of;location.hash='#prop-WSPLIT';return a});await d.waitForTimeout(600);await d.click('[data-act="pr-save"]');await d.waitForTimeout(300);const k1=await d.evaluate(()=>!!DB.workshops.find(x=>x.id==='WSPLIT').split);
await d.fill('#propform '+W+' .sbrow:nth-child(2) input','30');await d.click('[data-act="pr-save"]');await d.waitForTimeout(300);expect(ov===10&&k1&&await d.evaluate(()=>{const w=DB.workshops.find(x=>x.id==='WSPLIT');return!w.split&&finDist(w)[1].of===30}),'page division wins until the proposal one is changed');
/* settings */
await d.evaluate(()=>{location.hash='#settings-work'});await d.waitForTimeout(500);await d.fill('[data-setting="fund_share"]','25');await d.dispatchEvent('[data-setting="fund_share"]','change');await d.waitForTimeout(200);
expect(await d.evaluate(()=>wsShares().dme)===15&&await d.textContent('#wsd-rest')==='15%','settings: the fund share can be changed; the rest goes to the Director');await d.screenshot({path:OUT+'ws-split-settings.png'});
await b.close()})();
