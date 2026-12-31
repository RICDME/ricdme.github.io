/* =====================================================================
   P112 · QUESTIONS ADDED TO THE OBSERVERSHIP AND PGT REGISTRATION FORMS
   The office adds its own questions to the two fixed online forms with the form builder (p111), page
   #xqedit-obs / #xqedit-pgt (Settings → Online forms, and "Questions on the form" on Observership).
   The questions the app needs stay as they are (listed, locked); the added ones are kept in the form
   settings (DB.settings.forms.obs.xq, forms.pgt.xq), which both forms already read (dme_public_lists).
   - Observership form (?obs=1): the added questions before the Declaration (#obs-xq); answers checked
     (obsXOk, a rep in build.py) and sent with dme_submit_obs_x (obsSubmitRpc, a rep); until
     sql/26_form_extra_answers.sql is run the form sends without them.
   - PGT registration page (register.html + hosting/xform.js): "More questions" on Check and submit;
     dme_submit_pgt_x.
   - Answers on the record: x {key: answer}, xt {key: the question's wording when answered}.
     Shown on the observer's and the PGT's profile and on Verification ("Other answers on the form",
     #xq-ans; staff can add or correct them, sheetXqEdit), on a second page of the printed observership
     application, as a sheet "Form answers" in the Excel downloads, in the lists' search, and as a
     "Form answer" filter on both lists (#xq-f, UI.xqF). A removed or reworded question keeps its old
     answers with the wording they were given under.
   ===================================================================== */
const XQ_KINDS={obs:{name:"Observership application form",back:"observers",backL:"Observership",perm:"observers"},pgt:{name:"PGT registration form",back:"settings",backL:"Settings",perm:"pgts"}};
const XQ_FIXED={
 obs:[["Personal and contact details",["Title","Full name","Father's name","Gender","CNIC","Contact number","Email address"]],["Educational details",["You are a","Degree programme","Institution or university","Year of study or passing","Current semester or status"]],
  ["Observership details",["Department applied for","Duration requested","Reason or purpose"]],["Documents",["Photograph","CNIC (front, back)","At an institute now?","Institute ID card and letter, or the degree"]],["Declaration",["Declaration"]]],
 pgt:[["Personal details",["Full name","Father's name","Date of birth","Marital status","CNIC","Religion and sect","Domicile","PMDC number","Passport, other nationality"]],["Contact, address and bank",["Mobile numbers","Email","Residence or guardian's number","Current and permanent address","Bank and account"]],
  ["Family information",["Parents, spouse and children"]],["Training details",["Programme","Specialty","Supervisor","Start date","Duration","Expected completion"]],["Current posting",["At RIC, on rotation or training frozen"]],["Documents",["Photo","CNIC","PMDC","Joining letter","Passport (if any)"]],["Check and submit",["Declaration"]]]};
const xqClean=qs=>(Array.isArray(qs)?qs:[]).filter(q=>q&&q.k&&!PB_KINDS.has(q.type));
/* the form's added questions: from the settings; on the public observership page from the settings the form loaded */
const xqOf=k=>{let c=null;try{c=formCfg(k)}catch(e){}if(k==="obs"&&!(c&&Array.isArray(c.xq)&&c.xq.length)&&typeof OBSPUB!=="undefined"&&OBSPUB.cfg)c=OBSPUB.cfg;return xqClean(c&&c.xq)};
/* option lists like @faculty need the app's records; on a public page they may be missing */
const xqSafe=qs=>qs.map(q=>(q.opts||[]).some(o=>OPT_TOKENS[o])?{...q,opts:(q.opts||[]).flatMap(o=>{if(!OPT_TOKENS[o])return[o];try{return OPT_TOKENS[o][1]()||[]}catch(e){return[]}})}:q);
const xqCan=k=>!isViewer()&&(isAdmin()||canSee("settings")||canSee(XQ_KINDS[k].perm));

/* ---------- answers on a record ---------- */
function xqAns(rec,kind){const x=rec&&rec.x;if(!x||typeof x!=="object")return[];const qs=xqOf(kind),xt=rec.xt||{},out=[];
 qs.forEach(q=>{if(!qEmpty(x[q.k]))out.push({k:q.k,t:q.t||xt[q.k]||"Question",q,v:x[q.k],sec:q.section||""})});
 Object.keys(x).forEach(k=>{if(!qs.some(q=>q.k===k)&&!qEmpty(x[k]))out.push({k,t:xt[k]||"Question",v:x[k],old:true,sec:""})});return out}
const xqVal=a=>a.q?qText(a.q,a.v):Array.isArray(a.v)?a.v.join("; "):String(a.v??"");
const xqText=(rec,kind)=>xqAns(rec,kind).map(xqVal).join(" ");
const xqRec=(kind,id)=>kind==="obs"?(typeof visList==="function"?visList().find(v=>v.id===id):null):DB.pgts.find(p=>p.id===id);
function xqPanel(rec,kind,edit=true){const A=xqAns(rec,kind),qs=xqOf(kind);if(!A.length&&!qs.length)return"";const can=edit&&xqCan(kind)&&qs.length;
 const secs=[...new Set(A.map(a=>a.old?"\u0000":a.sec))],grp=s=>A.filter(a=>(a.old?"\u0000":a.sec)===s);
 const dl=L=>`<dl class="kv xq-kv">${L.map(a=>`<dt>${esc(a.t)}</dt><dd>${a.q?qShow(a.q,a.v):esc(xqVal(a))}</dd>`).join("")}</dl>`;
 return`<div class="panel" id="xq-ans" data-xqk="${kind}" style="display:grid;gap:8px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1 1 auto">Other answers on the form</h3>${can?`<button class="btn small" data-act="xq-ans" data-k="${kind}" data-id="${esc(rec.id)}">${A.length?"Edit answers":"Add answers"}</button>`:""}</div>
 ${A.length?secs.map(s=>`${s==="\u0000"?`<p class="subt" style="margin:4px 0 0">Questions since removed from the form</p>`:secs.length>1&&s?`<p style="margin:4px 0 0;font-weight:600">${esc(s)}</p>`:""}${dl(grp(s))}`).join("")
  :`<p class="subt" style="margin:0">No answers to the questions added to the form${rec.src==="form"||kind==="pgt"?". Sent before they were added, or left blank.":"."}</p>`}</div>`}
function sheetXqAns(kind,id){const rec=xqRec(kind,id);if(!rec)return toast("Not found");const qs=xqSafe(xqOf(kind));if(!qs.length)return toast("No questions have been added to this form");
 const nm=kind==="obs"?visName(rec):"Dr. "+(rec.name||"");
 openSheet("Answers to the added questions",`<p class="subt" style="margin:0">${esc(nm)} · ${esc(XQ_KINDS[kind].name)}. Required questions can be left blank here.</p>${formHtml(qs,rec.x||{},"xe_")}`,()=>{
  const r=formRead(document.getElementById("sheetform"),qs,"xe_"),bad=r.missing.filter(m=>!m.k&&!/^and \d+ more$/.test(m.t||""));if(bad.length)return fail(bad.map(m=>m.t).join("; "));
  const x={...(rec.x&&typeof rec.x==="object"?rec.x:{})},xt={...(rec.xt||{})};
  qs.forEach(q=>{const v=r.vals[q.k];if(qEmpty(v)){delete x[q.k];delete xt[q.k]}else{x[q.k]=v;xt[q.k]=q.t}});rec.x=x;rec.xt=xt;
  log(`Answers to the added form questions changed: ${nm}`,(kind==="obs"?"obs-":"pgt-")+rec.id);toast("Answers saved");setTimeout(render,0);return true},"Save answers")}

/* ---------- the editor page (#xqedit-obs, #xqedit-pgt): the form builder of p111 ---------- */
function vXqEdit(){const k=route.id,K=XQ_KINDS[k];if(!K)return`<div class="panel empty">This form was not found. <a href="#settings">Back to Settings</a></div>`;
 if(!xqCan(k))return`<div class="panel empty">Only DME&T staff who can save can change the questions. <a href="#${K.back}">Back</a></div>`;
 if(!UI.fd||UI.fd.kind!=="xq"||UI.fd.id!==k)UI.fd={id:k,kind:"xq",qs:JSON.parse(JSON.stringify(xqOf(k)))};
 const n=k==="obs"?obsList().filter(v=>v.x&&Object.keys(v.x).length).length:DB.pgts.filter(p=>p.x&&Object.keys(p.x).length).length;
 return feWrap(`<p style="margin:0 0 6px"><a href="#${K.back}">← ${esc(K.backL)}</a></p>
 <div class="head"><div><h2>Questions on the ${esc(K.name.replace(/ form$/,""))} form</h2><p>Add your own questions and sections. They appear on the online form ${k==="obs"?"before the Declaration":"on the last step, “Check and submit”, before the declaration"}. The questions the app needs stay as they are.</p></div><div class="actions"><button class="btn primary" data-act="fe-save">Save questions</button></div></div>
 ${n?`<div class="flag warn">${n} ${k==="obs"?"applicant":"PGT"}${n===1?" has":"s have"} answered added questions. Answers to a question you remove are kept with the wording they were given under.</div>`:""}
 <details class="panel xq-fixed" id="xq-fixed"><summary><b>Questions the app needs</b> <span class="subt">· ${XQ_FIXED[k].reduce((a,s)=>a+s[1].length,0)} questions, cannot be changed here</span></summary>
  <div style="display:grid;gap:8px;margin-top:10px">${XQ_FIXED[k].map(([s,L])=>`<div><div class="subt" style="font-weight:600">${esc(s)}</div><div class="chips" style="margin-top:4px">${L.map(t=>`<span class="pill p-done">${esc(t)}</span>`).join("")}</div></div>`).join("")}
  <p class="subt" style="margin:0">These are used for the ${k==="obs"?"challan, stages and attendance":"PGT register, supervisor, rotations and verification"}, and the database checks each of them. Their wording is set in the app.</p></div></details>
 <h3 style="margin:16px 0 8px">Your added questions</h3>
 ${UI.fd.qs.length?"":`<div class="flag info" style="margin-bottom:10px">No questions added yet. Use “Add question” or “Copy questions from…”.</div>`}
 <datalist id="fe-secs"></datalist><div class="qcards"></div>
 <div class="actions"><button class="btn primary" data-act="fe-add">Add question</button><button class="btn" data-act="fe-save">Save questions</button></div>`)}
document.addEventListener("click",e=>{if(typeof route==="undefined"||route.v!=="xqedit")return;const b=e.target.closest('[data-act^="fe-"]');if(!b||!UI.fd||UI.fd.kind!=="xq")return;
 const a=b.dataset.act,k=UI.fd.id;if(a!=="fe-save"&&a!=="fe-reset"){e.preventDefault();e.stopImmediatePropagation();return formEditAction(a,b)}
 e.preventDefault();e.stopImmediatePropagation();if(a==="fe-reset")return;
 readFormDraft();const qs=UI.fd.qs;const bad=qs.findIndex(q=>!String(q.t||"").trim()&&!(q.grid&&q.gridT));if(bad>=0)return toast(`Question ${bad+1} has no text`);
 const few=qs.findIndex(q=>["mc","dd"].includes(q.type)&&(q.opts||[]).length<2&&!q.other);if(few>=0)return toast(`Question ${few+1} needs at least two options`);
 const badC=qs.findIndex((q,j)=>(q.show||[]).some(c=>!(c.v||[]).length||qs.findIndex(x=>x.k===c.k)>=j));if(badC>=0)return toast(`Question ${badC+1}: tick at least one answer in “Show only when”, and keep the question it depends on above it`);
 qs.forEach(q=>{if(!CHOICE.has(q.type)&&!["short","list"].includes(q.type))q.opts=[];if(q.type==="scale"&&+q.max<=+q.min)q.max=+q.min+1;if(q.show&&!q.show.length)delete q.show;delete q.map});
 const F=DB.settings.forms=DB.settings.forms||{};F[k]={...(F[k]||{}),xq:JSON.parse(JSON.stringify(qs))};
 log(`${XQ_KINDS[k].name}: added questions changed (${qs.length})`,"settings");UI.fd=null;persist();toast(qs.length?"Questions saved. They show on the online form now.":"Added questions removed");go(XQ_KINDS[k].back)},true);
document.addEventListener("click",e=>{const b=e.target.closest('[data-act="xq-ans"]');if(!b)return;e.preventDefault();sheetXqAns(b.dataset.k,b.dataset.id)});

/* ---------- the observership form (?obs=1) ---------- */
const obsXq=()=>xqSafe(xqClean(obsPubCfg().xq));
{const _r=obsPubRender;obsPubRender=function(done){const out=_r.apply(this,arguments);if(done)return out;
 const fm=document.getElementById("obsform"),qs=obsXq();if(!fm||!qs.length||fm.querySelector("#obs-xq"))return out;
 const dec=[...fm.querySelectorAll("fieldset.pfsec")].find(f=>/Declaration/i.test(f.querySelector("legend")?.textContent||""));
 const h=`<div id="obs-xq" style="display:grid;gap:12px">${formHtml(qs,OBSPUB.xv||{},"x_")}</div>`;if(dec)dec.insertAdjacentHTML("beforebegin",h);else fm.insertAdjacentHTML("beforeend",h);return out}}
function obsXOk(fm,bad){const qs=obsXq(),el=document.getElementById("obs-xq");if(!qs.length||!el)return true;const r=formRead(el,qs,"x_");OBSPUB.xv=r.vals;
 if(r.missing.length){bad("Please answer: "+r.missing.map(m=>m.t).join("; ")+".");return false}return true}
async function obsSubmitRpc(p){const qs=obsXq(),xv=OBSPUB.xv||{},x={};qs.forEach(q=>{if(!qEmpty(xv[q.k]))x[q.k]=xv[q.k]});
 if(Object.keys(x).length||p.reqStart){const r=await SYNC.sb.rpc("dme_submit_obs_x",{p:Object.keys(x).length?{...p,x}:p});const er=r.error;
  if(!(er&&/dme_submit_obs_x|PGRST202|function/i.test(`${er.code||""} ${er.message||""}`))){if(r.data&&r.data.ok&&Object.keys(x).length){p.x=x;p.xt=Object.fromEntries(qs.filter(q=>x[q.k]!=null).map(q=>[q.k,q.t]))}return r}}
 return SYNC.sb.rpc("dme_submit_obs",{p})}

/* ---------- the printed observership application: added answers on a second page ---------- */
{const _d=obsDrawApp;obsDrawApp=function(d,v,cfg){const out=_d.apply(this,arguments);try{const A=xqAns(v,"obs");if(!A.length)return out;
 d.addPage();const W=210,L=20,R=190,BL=[47,84,150];let y=18;const f1=obsFirst(v);
 const T=(t,x,yy,o={})=>{d.setFont("times",o.b?"bold":o.i?"italic":"normal");d.setFontSize(o.s||11);d.setTextColor(...(o.c||[20,20,20]));d.text(t,x,yy,{align:o.a||"left"})};
 T("OBSERVERSHIP APPLICATION FORM",W/2,y,{b:1,s:14,a:"center"});y+=6;T("Additional information",W/2,y,{b:1,s:12,a:"center",c:BL});y+=6;
 T(`${visName(v)}${f1&&f1.challan?` · Application no. ${f1.challan}`:""}`,W/2,y,{s:10.5,a:"center",c:[90,90,90]});y+=9;
 let sec=null;A.forEach(a=>{const s=a.old?"Other answers":a.sec;
  if(s&&s!==sec){if(y>268){d.addPage();y=18}d.setFillColor(222,231,243);d.rect(L,y-4.5,R-L,6.4,"F");T(s,L+1.5,y,{b:1,c:BL});y+=8}sec=s;
  d.setFont("times","bold");d.setFontSize(10.5);const qL=d.splitTextToSize(a.t,R-L);d.setFont("times","normal");const vL=d.splitTextToSize(xqVal(a),R-L-5);
  if(y+(qL.length+vL.length)*4.8+3>285){d.addPage();y=18}T(qL,L,y,{b:1,s:10.5});y+=qL.length*4.8;T(vL,L+5,y,{s:10.5});y+=vL.length*4.8+3})}catch(x){console.error(x)}return out}}

/* ---------- profiles and verification ---------- */
function xqInsert(h,panel){if(!panel)return h;const t=document.createElement("template");t.innerHTML=h;const R=t.content;
 const hist=[...R.querySelectorAll(".panel, details.hist-fold")].find(p=>/^History/i.test((p.querySelector("h3,summary")?.textContent||"").trim()));
 if(hist)hist.insertAdjacentHTML("beforebegin",panel);else{const all=R.querySelectorAll(".panel");const last=all[all.length-1];if(last)last.insertAdjacentHTML("afterend",panel);else R.append(document.createRange().createContextualFragment(panel))}
 const d=document.createElement("div");d.append(R);return d.innerHTML}
{const _v=vObs;vObs=function(){const h=_v.apply(this,arguments),v=obsList().find(x=>x.id===route.id);if(!v||h.includes('id="xq-ans"'))return h;return xqInsert(h,xqPanel(v,"obs"))}}
{const _v=vPgt;vPgt=function(){const h=_v.apply(this,arguments),p=DB.pgts.find(x=>x.id===route.id);if(!p||h.includes('id="xq-ans"'))return h;const s=xqPanel(p,"pgt");if(!s)return h;
 const k='<div class="panel"><h3>Personal</h3>';return h.includes(k)?h.replace(k,s+k):xqInsert(h,s)}}
{const _v=vVerify;vVerify=function(){const h=_v.apply(this,arguments);if(!xqOf("pgt").length&&!DB.pgts.some(p=>p.reg==="Pending"&&p.x))return h;const t=document.createElement("template");t.innerHTML=h;
 t.content.querySelectorAll('[data-act="verify"][data-id]').forEach(b=>{const p=DB.pgts.find(x=>x.id===b.dataset.id),card=b.closest(".panel");if(!p||!card)return;const s=xqPanel(p,"pgt");if(!s)return;
  card.insertAdjacentHTML("beforeend",s.replace('class="panel" id="xq-ans"','class="xq-in" id="xq-ans-'+esc(p.id)+'"'))});
 const d=document.createElement("div");d.append(t.content);return d.innerHTML}}

/* ---------- Excel: a sheet "Form answers" ---------- */
function xqSheet(kind,recs,lab){const R=recs.filter(r=>xqAns(r,kind).length);if(!R.length)return null;const cols=[],seen=new Set();
 R.forEach(r=>xqAns(r,kind).forEach(a=>{if(!seen.has(a.k)){seen.add(a.k);cols.push(a)}}));const qs=xqOf(kind);cols.sort((a,b)=>{const i=qs.findIndex(q=>q.k===a.k),j=qs.findIndex(q=>q.k===b.k);return(i<0?1e4:i)-(j<0?1e4:j)});
 return{name:"Form answers",rows:[[...lab.map(l=>l[0]),...cols.map(c=>c.t)],...R.map(r=>{const A=xqAns(r,kind);return[...lab.map(l=>l[1](r)),...cols.map(c=>{const a=A.find(x=>x.k===c.k);return a?xqVal(a):""})]})]}}
{const _x=EXPORTS.observers;if(_x)EXPORTS.observers=(...a)=>{const o=_x(...a);try{const s=xqSheet("obs",obsList(),[["Name",v=>visName(v)],["Application no.",v=>(obsFirst(v)||{}).challan||""],["Department",v=>v.unit||""]]);if(s)o.sheets.push(s)}catch(e){console.error(e)}return o}}
{const _x=EXPORTS.pgts;if(_x)EXPORTS.pgts=(...a)=>{const o=_x(...a);try{const s=xqSheet("pgt",DB.pgts,[["Name",p=>"Dr. "+(p.name||"")],["PGT ID",p=>p.code||""],["Specialty",p=>p.spec||""],["Registration",p=>p.reg||""]]);if(s)o.sheets.push(s)}catch(e){console.error(e)}return o}}

/* ---------- lists: a "Form answer" filter (multiple choice, dropdown, checkboxes, Yes / No) ---------- */
UI.xqF=UI.xqF||{};
const xqChoices=k=>xqOf(k).filter(q=>CHOICE.has(q.type)&&!(q.opts||[]).some(o=>OPT_TOKENS[o]));
function xqPass(kind,rec){const f=UI.xqF[kind];if(!f)return true;const i=f.indexOf("|"),k=f.slice(0,i),want=f.slice(i+1),v=rec&&rec.x?rec.x[k]:"";
 if(want==="__none")return qEmpty(v);return condVal(v,[want])}
function xqFilterSel(kind){const Q=xqChoices(kind);if(!Q.length)return"";const cur=UI.xqF[kind]||"";
 return`<label class="f inline xq-fl"><span>Form answer</span><select id="xq-f" data-xqk="${kind}" aria-label="Filter by an answer on the form"><option value="">All</option>${Q.map(q=>`<optgroup label="${esc((q.t||"").slice(0,60))}">${[...q.opts,...(q.other?["Other"]:[])].map(o=>`<option value="${esc(q.k+"|"+o)}" ${cur===q.k+"|"+o?"selected":""}>${esc(o)}</option>`).join("")}<option value="${esc(q.k+"|__none")}" ${cur===q.k+"|__none"?"selected":""}>No answer</option></optgroup>`).join("")}</select></label>`}
{const _v=vObservers;vObservers=function(){const h=_v.apply(this,arguments),s=xqFilterSel("obs");if(!s)return h;const m=h.match(/<input[^>]*id="obsq"[^>]*>/);return m?h.replace(m[0],m[0]+s):h}}
{const _v=vPgts;vPgts=function(){const h=_v.apply(this,arguments),s=xqFilterSel("pgt");if(!s)return h;const m=h.match(/<input[^>]*id="q"[^>]*>/);return m?h.replace(m[0],m[0]+s):h}}
document.addEventListener("change",e=>{const t=e.target;if(t.id!=="xq-f")return;UI.xqF[t.dataset.xqk]=t.value;render()});

/* ---------- Settings → Online forms, and the Observership page ---------- */
{const _p=stFormsPanel;stFormsPanel=function(){const h=_p.apply(this,arguments),t=document.createElement("template");t.innerHTML=h;const R=t.content;
 const add=(el,k)=>{if(!el)return;const n=xqOf(k).length;el.insertAdjacentHTML("beforeend",`<a class="btn small" href="#xqedit-${k}" data-xq="${k}">Questions${n?` · ${n} added`:""}</a>`)};
 add(R.querySelector('[data-act="form-edit"][data-k="pgt"]')?.parentElement,"pgt");add(R.querySelector('[data-act="st-obscfg"]')?.parentElement,"obs");
 const p=R.querySelector("p.subt");if(p)p.insertAdjacentText("beforeend"," Questions adds your own questions to the PGT registration and observership forms.");
 const d=document.createElement("div");d.append(R);return d.innerHTML}}
{const _v=vObservers;vObservers=function(){const h=_v.apply(this,arguments),k='<button class="btn" data-act="obs-cfg">Fees, times and form</button>';
 return xqCan("obs")&&h.includes(k)?h.replace(k,k+`<a class="btn" href="#xqedit-obs">Questions on the form</a>`):h}}

if(!document.getElementById("p112-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p112-css">
.xq-fixed summary{cursor:pointer}.xq-fixed .chips{display:flex;flex-wrap:wrap;gap:6px}
.xq-in{display:grid;gap:6px;border-top:1px solid var(--line);padding-top:10px}.xq-in h3{font-size:15px}
.xq-kv dd{white-space:pre-line}.xq-fl{display:inline-flex;gap:6px;align-items:center}.xq-fl select{max-width:260px}
</style>`);
