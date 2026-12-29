const path=require('path'),fs=require('fs'),{execFileSync}=require('child_process');const N=path.join(__dirname,'node_modules')+'/';const FIX=path.join(__dirname,'fixtures')+'/';const OUT=path.join(__dirname,'out')+'/';fs.mkdirSync(OUT,{recursive:true});
/* Questions added to the observership and PGT registration forms (p112, hosting/xform.js, sql/26):
   A) in the app (prototype): the editor (#xqedit-obs, #xqedit-pgt) with the fixed questions listed, saved in the form
      settings; answers shown on the observer's and PGT's profile and on Verification, edited by staff; "Form answer"
      filter and search on both lists; Excel sheet "Form answers"; a second page on the printed application; Settings links.
   B) with PGURL: the online observership form and the PGT registration page show the added questions, check them, and
      the database (26) saves the answers with the new record; without 26 the forms still send. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const {chromium}=require('playwright');
const R={'supabase-js@2.117.3/dist/umd/supabase.js':'@supabase/supabase-js/dist/umd/supabase.js','qrcode-generator@1.4.4/qrcode.js':'qrcode-generator/qrcode.js','jspdf.umd.min.js':'jspdf/dist/jspdf.umd.min.js','xlsx/0.18.5/xlsx.full.min.js':'xlsx/dist/xlsx.full.min.js'};
(async()=>{const b=await chromium.launch();
 /* ---------------- A) the app ---------------- */
 {const ctx=await b.newContext({viewport:{width:1366,height:900}});for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
  const d=await ctx.newPage();const errs=[];d.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message)});d.on('dialog',x=>{errs.push('dialog '+x.message());x.accept()});
  await d.goto('file://'+path.join(__dirname,'..','dist','ric-dme-office.html'));await d.waitForTimeout(1200);
  await d.evaluate(()=>{location.hash='#settings'});await d.waitForTimeout(500);
  expect(await d.$('#set-forms a[href="#xqedit-pgt"]')!==null&&await d.$('#set-forms a[href="#xqedit-obs"]')!==null,'Settings → Online forms: "Questions" for both forms');
  await d.evaluate(()=>{location.hash='#xqedit-obs'});await d.waitForTimeout(500);
  expect(/Questions the app needs/.test(await d.textContent('#xq-fixed'))&&/Department applied for/.test(await d.textContent('#xq-fixed')),'editor lists the fixed questions');
  expect(await d.$$eval('.fe-sec',x=>x.length)===1&&await d.$$eval('.qcard',x=>x.length)===0,'no added questions yet; the form builder is there');
  await d.click('#fe-bar [data-act="fe-add"]');await d.waitForTimeout(200);
  await d.fill('.qcard [data-qf="t"]','How did you hear about the observership?');await d.fill('.qcard [data-qf="opts"]','Website\nA friend\nMy institute');await d.check('.qcard [data-qf="req"]');
  await d.fill('.fe-sec [data-sf="t"]','A little more about you');
  await d.click('[data-act="fe-add"][data-si="0"]');await d.waitForTimeout(200);
  {const c=await d.$$('.qcard');await (await c[1].$('[data-qf="t"]')).fill("Your supervisor's email");await (await c[1].$('[data-qf="ftype"]')).selectOption('email');await d.waitForTimeout(200)}
  await d.click('.head [data-act="fe-save"]');await d.waitForTimeout(400);
  const xq=await d.evaluate(()=>DB.settings.forms.obs.xq);
  expect(xq&&xq.length===2&&xq[0].section==='A little more about you'&&xq[0].req&&xq[1].fmt==='email',`saved in the form settings (${xq&&xq.length})`);
  expect(await d.evaluate(()=>location.hash)==='#observers','back to Observership');
  expect(await d.$('a[href="#xqedit-obs"]')!==null,'Observership page: "Questions on the form"');
  // an applicant who answered
  const vid=await d.evaluate(xq=>{const mk=(id,n,c)=>({id,kind:'obs',title:'Mr.',name:n,father:'Ali Khan',gender:'Male',cnic:c,mobile:'0300-0000001',email:'k@example.com',cat:'Student',degree:'MBBS',inst:'A made-up college',yearStudy:'2025',status2:'Final year',unit:'Cardiology',reason:'To observe.',blocks:1,attached:false,sup:'',notes:'',pin:'1234',att:{},docs:{},
   fees:[{id:'F'+id,kind:'first',blocks:1,amt:5000,challan:'OBS-26-09'+id.slice(-2),at:new Date().toISOString(),by:'Application form',status:'unpaid'}],src:'form',checked:false,regAt:new Date().toISOString()});
   visList().push(mk('VXQ01','Kamran Ali','37405-0000000-1'),mk('VXQ02','Salman Ali','37405-0000000-2'));const v=obsList().find(x=>x.id==='VXQ01');v.x={[xq[0].k]:'A friend',zz:'An old answer'};v.xt={[xq[0].k]:xq[0].t,zz:'A question since removed'};persist();return v.id},xq);
  await d.evaluate(i=>{location.hash='#obs-'+i},vid);await d.waitForTimeout(500);
  const pan=await d.textContent('#xq-ans');
  expect(/Other answers on the form/.test(pan)&&/A friend/.test(pan)&&/How did you hear/.test(pan),'profile: the answer with its question');
  expect(/since removed/.test(pan)&&/An old answer/.test(pan)&&/A question since removed/.test(pan),'profile: an answer to a removed question kept with its wording');
  await d.click('[data-act="xq-ans"]');await d.waitForTimeout(300);
  await d.fill(`#sheetform [name="xe_${xq[1].k}"]`,'not-an-email');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(200);
  expect(/valid email/.test(await d.textContent('#sheeterr')),'staff edit: email checked');
  await d.fill(`#sheetform [name="xe_${xq[1].k}"]`,'sup@example.com');await d.check(`#sheetform [name="xe_${xq[0].k}"][value="Website"]`,{force:true});await d.click('.sheet [data-act="save"]');await d.waitForTimeout(400);
  const rec=await d.evaluate(i=>obsList().find(v=>v.id===i),vid);
  expect(rec.x[xq[0].k]==='Website'&&rec.x[xq[1].k]==='sup@example.com'&&rec.x.zz==='An old answer'&&rec.xt[xq[1].k]===xq[1].t,'staff edit saved; the old answer kept');
  // list: filter and search
  await d.evaluate(()=>{location.hash='#observers'});await d.waitForTimeout(400);
  await d.evaluate(()=>{const b=document.querySelector('[data-obstab]');UI.obsTab=obsStage(obsList()[0]);render()});await d.waitForTimeout(300);
  expect(await d.$('#xq-f')!==null,'observers list: "Form answer" filter');
  const before=await d.$$eval('main tbody tr',x=>x.length);
  await d.selectOption('#xq-f',`${xq[0].k}|Website`);await d.waitForTimeout(300);
  const after=await d.$$eval('main tbody tr',x=>x.length);
  expect(after===1&&before>=1&&(await d.textContent('main tbody')).includes(rec.name),`filter: only the applicant who answered Website (${before} → ${after})`);
  await d.selectOption('#xq-f','');await d.fill('#obsq','sup@example.com');await d.waitForTimeout(300);
  expect(await d.$$eval('main tbody tr',x=>x.length)===1,'search finds an added answer');
  // Excel and the printed form
  const xs=await d.evaluate(()=>EXPORTS.observers().sheets.find(s=>s.name==='Form answers'));
  expect(xs&&xs.rows.length===2&&xs.rows[0].includes("Your supervisor's email")&&xs.rows[1].includes('Website'),'Excel: sheet "Form answers"');
  const pages=await d.evaluate(async i=>{const v=obsList().find(x=>x.id===i);const doc=await obsAppPdf(v,false);return doc.getNumberOfPages()},vid);
  const pages0=await d.evaluate(async()=>{const v=obsList().find(x=>x.id==='VXQ02');const doc=await obsAppPdf(v,false);return doc.getNumberOfPages()});
  expect(pages===2&&pages0===1,`printed application: a second page with the added answers (${pages}; without answers ${pages0})`);
  // PGT registration form questions, verification and profile
  await d.evaluate(()=>{location.hash='#xqedit-pgt'});await d.waitForTimeout(400);
  expect(/Joining letter/.test(await d.textContent('#xq-fixed')),'PGT editor lists its fixed questions');
  await d.click('#fe-bar [data-act="fe-copy"]');await d.waitForTimeout(200);await d.selectOption('#fe-src','std:tfs');await d.click('.sheet [data-act="save"]');await d.waitForTimeout(300);
  const nq=await d.evaluate(()=>UI.fd.qs.length);expect(nq>5,'copy questions from a standard set ('+nq+')');
  await d.click('#fe-bar [data-act="fe-none"]');await d.waitForTimeout(100);
  await d.click('.head [data-act="fe-save"]');await d.waitForTimeout(400);
  const pq=await d.evaluate(()=>DB.settings.forms.pgt.xq);expect(pq&&pq.length===nq&&!pq.some(q=>q.map),'PGT form questions saved');
  const pid=await d.evaluate(pq=>{const p=DB.pgts.find(x=>x.reg==='Pending')||(()=>{const q=DB.pgts[0];q.reg='Pending';return q})();const s=pq.find(q=>q.type==='scale');p.x={[s.k]:4};p.xt={[s.k]:s.t};persist();return p.id},pq);
  await d.evaluate(()=>{location.hash='#verify'});await d.waitForTimeout(400);
  expect(await d.$(`#xq-ans-${pid}`)!==null&&/4 \/ 5/.test(await d.textContent(`#xq-ans-${pid}`)),'Verification: the PGT\'s added answers');
  await d.evaluate(i=>{location.hash='#pgt-'+i},pid);await d.waitForTimeout(500);
  expect(await d.$('#xq-ans')!==null,'PGT profile: "Other answers on the form"');
  await d.evaluate(()=>{location.hash='#pgts'});await d.waitForTimeout(500);
  expect(await d.$('#xq-f')!==null,'PGT register: "Form answer" filter');
  const ps=await d.evaluate(()=>EXPORTS.pgts().sheets.find(s=>s.name==='Form answers'));expect(ps&&ps.rows.length===2,'PGT Excel: sheet "Form answers"');
  // phone
  await d.setViewportSize({width:390,height:844});await d.evaluate(()=>{location.hash='#xqedit-obs'});await d.waitForTimeout(500);
  expect(await d.evaluate(()=>document.documentElement.scrollWidth<=391),'phone: the editor fits');
  await d.evaluate(i=>{location.hash='#obs-'+i},vid);await d.waitForTimeout(500);
  expect(await d.evaluate(()=>document.documentElement.scrollWidth<=391),'phone: the profile fits');await d.screenshot({path:OUT+'form-extra-profile.png',fullPage:true});
  expect(!errs.length,'no page errors');await ctx.close()}

 /* ---------------- B) the online forms with the database ---------------- */
 const PG=process.env.PGURL;if(!PG){console.log('skipped part B: set PGURL');await b.close();return}
 const sql=(q,p)=>execFileSync('psql',[PG,'-q','-t','-A','-v','ON_ERROR_STOP=1','-v','p='+(p||''),'-f','-'],{encoding:'utf8',input:q+';'}).trim();
 const site=path.join(OUT,'site-xq');fs.mkdirSync(site,{recursive:true});const ROOT=path.join(__dirname,'..','..');
 for(const f of ['index.html','register.html','xform.js'])fs.copyFileSync(path.join(ROOT,f),path.join(site,f));
 fs.writeFileSync(path.join(site,'config.js'),'window.DME_SUPABASE={url:"https://test.supabase.co",anonKey:"test-anon"};');fs.writeFileSync(path.join(site,'net.js'),'window.DME_PROXY="";');
 const had=sql("select count(*) from dme_records where coll='meta' and id='settings'")!=='0';
 const OQ=[{k:'hear',t:'How did you hear about us?',type:'mc',opts:['Website','A friend'],req:true,section:'More about you'},{k:'sup',t:'Supervisor email',type:'short',fmt:'email',section:'More about you'},{k:'grid1',t:'Clinical skills',type:'scale',min:1,max:5,grid:'g1',gridT:'Rate yourself',section:'More about you'},{k:'grid2',t:'Communication',type:'scale',min:1,max:5,grid:'g1',section:'More about you'}];
 const PQ=[{k:'hostel',t:'Do you need a hostel room?',type:'mc',opts:['Yes','No'],req:true,section:'Accommodation'},{k:'why',t:'Why?',type:'para',section:'Accommodation',show:[{k:'hostel',v:['Yes']}],req:true}];
 const setXq=(o,p)=>{if(!had)sql("insert into dme_records(coll,id,ord,data) values('meta','settings',0,'{}'::jsonb) on conflict do nothing");
  sql(`update dme_records set data=jsonb_set(jsonb_set(coalesce(data,'{}')||jsonb_build_object('forms',coalesce(data->'forms','{}')),'{forms,obs}',coalesce(data#>'{forms,obs}','{}')||jsonb_build_object('xq',:'p'::jsonb->'o')),'{forms,pgt}',coalesce(data#>'{forms,pgt}','{}')||jsonb_build_object('xq',:'p'::jsonb->'p')) where coll='meta' and id='settings'`,JSON.stringify({o,p}))};
 const restore=()=>{if(!had)sql("delete from dme_records where coll='meta' and id='settings'");else sql("update dme_records set data=data #- '{forms,obs,xq}' #- '{forms,pgt,xq}' where coll='meta' and id='settings'")};
 let no26=false;
 try{setXq(OQ,PQ);
  const ctx=await b.newContext({viewport:{width:420,height:900},acceptDownloads:true});for(const[k,v] of Object.entries(R))await ctx.route('**/'+k,r=>r.fulfill({path:N+v,contentType:'application/javascript'}));
  await ctx.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));const calls=[];
  await ctx.route('https://test.supabase.co/**',async r=>{const u=new URL(r.request().url()),m=r.request().method(),H={'content-type':'application/json','access-control-allow-origin':'*'};
   if(m==='OPTIONS')return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
   const fn=u.pathname.replace('/rest/v1/rpc/','');
   if(fn==='dme_public_lists')return r.fulfill({status:200,headers:H,body:sql('select dme_public_lists()')||'{}'});
   if(['dme_submit_obs','dme_submit_obs_x','dme_submit_pgt','dme_submit_pgt_x'].includes(fn)){calls.push(fn);
    if(no26&&fn.endsWith('_x'))return r.fulfill({status:404,headers:H,body:JSON.stringify({code:'PGRST202',message:`Could not find the function public.${fn}(p) in the schema cache`})});
    return r.fulfill({status:200,headers:H,body:sql(`select ${fn}((:'p'::jsonb)->'p')`,r.request().postData())})}
   if(u.pathname.startsWith('/storage/v1/object/dme-uploads/'))return r.fulfill({status:200,headers:H,body:JSON.stringify({Key:'x',Id:'x'})});
   return r.fulfill({status:200,headers:H,body:'{}'})});
  const p=await ctx.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
  sql("delete from dme_records where coll='visitors' and data->>'cnic' in ('37405-1234577-7','37405-1234576-6')");
  const fill=async(c)=>{await p.goto('file://'+site+'/index.html?obs=1');await p.waitForTimeout(2200);
   await p.fill('#obsform [name=name]','Bilal Ahmed');await p.fill('#obsform [name=father]','Ahmed Raza');await p.selectOption('#obsform [name=gender]','Male');await p.fill('#obsform [name=cnic]',c);await p.fill('#obsform [name=mobile]','03001112233');await p.fill('#obsform [name=email]','b@example.com');
   await p.selectOption('#obsform [name=cat]',{index:1});await p.fill('#obsform [name=degree]','MBBS');await p.fill('#obsform [name=inst]','A made-up college');await p.fill('#obsform [name=yearStudy]','2025');await p.fill('#obsform [name=status2]','House job');await p.selectOption('#obsform [name=unit]',{index:2});await p.fill('#obsform [name=reqStart]',await p.evaluate(()=>bioAdd(iso(TODAY),21)));await p.fill('#obsform [name=reason]','To observe cardiac care.');
   await p.setInputFiles('#obsform [name=photoDoc]',FIX+'blank.jpg');await p.setInputFiles('#obsform [name=cnicDoc]',FIX+'blank.jpg');await p.selectOption('#obsform [name=attached]','0');await p.setInputFiles('#obsform [name=degreeDoc]',FIX+'blank.jpg');await p.check('#op-decl')};
  await fill('3740512345777');
  expect(await p.$('#obs-xq')!==null&&/More about you/.test(await p.textContent('#obs-xq'))&&await p.$$eval('#obs-xq .qgt tbody tr',x=>x.length)===2,'observership form: added section, questions and rating table before the Declaration');
  await (await p.$('#obs-xq')).screenshot({path:OUT+'form-extra-obs-q.png'});
  await p.click('[data-act="op-submit"]');await p.waitForTimeout(200);expect(/How did you hear/.test(await p.textContent('#operr')),'a required added question is checked');
  await p.check('#obs-xq [value="A friend"]',{force:true});await p.fill('#obs-xq [name="x_sup"]','wrong');await p.click('[data-act="op-submit"]');await p.waitForTimeout(200);
  expect(/valid email/.test(await p.textContent('#operr')),'the email format is checked');
  await p.fill('#obs-xq [name="x_sup"]','sup@example.com');await p.check('#obs-xq [name="x_grid1"][value="4"]',{force:true});
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:30000}),p.click('[data-act="op-submit"]')]);await p.waitForTimeout(600);
  const row=JSON.parse(sql("select data from dme_records where coll='visitors' and data->>'cnic'='37405-1234577-7'")||'null');
  expect(calls.includes('dme_submit_obs_x')&&row&&row.x&&row.x.hear==='A friend'&&row.x.sup==='sup@example.com'&&row.x.grid1===4&&!('grid2' in row.x)&&row.xt.hear==='How did you hear about us?','saved with the application: '+JSON.stringify(row&&{x:row.x,xt:row.xt}));
  {const fp=await dl.path();const buf=fs.readFileSync(fp).toString('latin1');const n=(buf.match(/\/Type\s*\/Page[^s]/g)||[]).length;expect(n===2,'applicant\'s application form has the added answers on a second page ('+n+' pages)')}
  // without 26: still sends
  no26=true;calls.length=0;await fill('3740512345766');await p.check('#obs-xq [value="Website"]',{force:true});
  await Promise.all([p.waitForEvent('download',{timeout:30000}),p.click('[data-act="op-submit"]')]);await p.waitForTimeout(500);
  const row2=JSON.parse(sql("select data from dme_records where coll='visitors' and data->>'cnic'='37405-1234576-6'")||'null');
  expect(calls.join()==='dme_submit_obs_x,dme_submit_obs'&&row2&&!row2.x,'26 not run: the form still sends (without the added answers)');no26=false;
  // PGT registration page
  sql("delete from dme_records where coll='pgts' and data->>'cnic'='37405-1234555-5'");calls.length=0;
  const S={v:2,step:5,name:'Hamza Tariq',father:'Tariq Mehmood',cnic:'37405-1234555-5',pmdc:'12345-P',mobile:'0300-1112233',email:'h@example.com',domicile:'Rawalpindi',dob:'1996-01-01',marital:'Single',religion:'Islam',sect:'',passport:'',otherNat:'',mobile2:'',resNo:'0515551234',curAddr:'House 1, Street 2, Rawalpindi',permAddr:'',sameAddr:true,bank:'A made-up bank',account:'12345678901',
   family:[{name:'Tariq Mehmood',rel:'Father',cnic:'',passport:'',age:'60',nat:''}],program:'FCPS',spec:'',sup:'other',supOther:'Dr. Made Up',start:'2025-01-01',dur:'4',comp:'2028-12-31',year:'1',duty:'RIC'};
  await p.goto('file://'+site+'/register.html');await p.waitForTimeout(1500);
  const spec=await p.evaluate(()=>SPECS.find(s=>DUR[s]&&DUR[s].FCPS));S.spec=spec;S.dur=String(await p.evaluate(s=>DUR[s].FCPS,spec));
  await p.evaluate(s=>{localStorage.setItem('ric-pgt-reg-v1',JSON.stringify(s))},S);await p.reload();await p.waitForTimeout(1800);
  for(const k of ['photo','cnic','pmdc','joining'])await p.setInputFiles(`[data-file="${k}"]`,FIX+'blank.jpg');
  await p.click('#next');await p.waitForTimeout(300);
  expect(await p.$('#xf')!==null&&/More questions/.test(await p.textContent('#xf'))&&/Accommodation/.test(await p.textContent('#xf')),'registration page: "More questions" on Check and submit');
  expect(await p.isHidden('#xf [name="x_why"]'),'a question shown only for some answers starts hidden');
  await p.check('#ok');await p.waitForTimeout(200);await p.click('[data-act="submit"]');await p.waitForTimeout(300);
  expect(/Do you need a hostel room/.test(await p.textContent('#xf-e')),'required added question checked');
  await p.check('#xf [name="x_hostel"][value="Yes"]');await p.waitForTimeout(200);
  expect(await p.isVisible('#xf [name="x_why"]'),'the follow-up question appears');
  await (await p.$('#xf')).screenshot({path:OUT+'form-extra-register-q.png'});
  await p.click('[data-act="submit"]');await p.waitForTimeout(300);expect(/Why/.test(await p.textContent('#xf-e')),'the follow-up is required when shown');
  await p.fill('#xf [name="x_why"]','My family lives in Lahore.');
  await p.reload();await p.waitForTimeout(1800);
  await p.evaluate(()=>{S.step=5;render()});for(const k of ['photo','cnic','pmdc','joining'])await p.setInputFiles(`[data-file="${k}"]`,FIX+'blank.jpg');await p.click('#next');await p.waitForTimeout(300);  // files are not kept after a reload
  expect(await p.isChecked('#xf [name="x_hostel"][value="Yes"]')&&(await p.inputValue('#xf [name="x_why"]'))==='My family lives in Lahore.','answers kept on the phone after a reload');
  if(!(await p.isChecked('#ok')))await p.check('#ok');await p.waitForTimeout(200);
  await p.click('[data-act="submit"]');await p.waitForTimeout(2000);
  const prow=JSON.parse(sql("select data from dme_records where coll='pgts' and data->>'cnic'='37405-1234555-5'")||'null');
  expect(calls.includes('dme_submit_pgt_x')&&prow&&prow.reg==='Pending'&&prow.x&&prow.x.hostel==='Yes'&&prow.x.why==='My family lives in Lahore.'&&prow.xt.why==='Why?','PGT registration saved with the added answers: '+JSON.stringify(prow&&prow.x));
  expect(/Registration received/.test(await p.textContent('#app')),'registration received');
  await p.screenshot({path:OUT+'form-extra-register.png',fullPage:true});
  sql("delete from dme_records where coll='pgts' and data->>'cnic'='37405-1234555-5'");sql("delete from dme_records where coll='visitors' and data->>'cnic' in ('37405-1234577-7','37405-1234576-6')");
  await ctx.close()}
 catch(e){console.log('ERR',e.message)}
 finally{restore()}
 await b.close()})();
