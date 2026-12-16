/* ---------- Daily attendance review (p109; no new SQL: dme_brev_get / dme_brev_submit from 18) ----------
   Replaces the weekly review (the Director's choice, Dec 2026). Each morning the office reviews the day before:
   - PGT attendance → "Daily review" (`UI.bioView="week"`, day `UI.brD`, default yesterday): each department with the
     PGTs who did not punch in on a duty day (absent by the morning check-in); "Make and send" / "Send to all
     departments" make one review per department and day (`DB.biorev`, `v:4`, `from=to=day`, rows = absent PGTs only)
     and open the WhatsApp page with the focal person's link (`{link}`).
   - The focal person (link `?brev=<id>.<key>`) answers one question per PGT: "Was the PGT post-call?" Yes / No
     (`ans["pid|day"]={w:"Post-call day off"|"Absent",pc}`), with an optional note and their name.
   - The office opens the review (`#brev-<id>`), can change an answer (`r.ovr`), and approves (`brd-apply`): Yes =
     post-call day off (`DB.bioduty` k `pc`, not counted as a duty day), No = confirmed absent (k `ab`).
   - When every department with absent PGTs that day is approved, "Daily report" (`#brd-rep`) prints or downloads
     the day's report (`brdPrint`, `EXPORTS.brd`): summary, absent (confirmed), late, post-call (approved), on leave.
   Older weekly reviews stay readable under "Earlier weekly reviews" (`#brd-old`). */
const BRD_PC="Post-call day off";
const brdYest=()=>bioAdd(iso(TODAY),-1);
UI.brD=UI.brD||brdYest();
const brdLong=d=>P(d).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
const brdFind=(spec,D)=>brevList().find(r=>r.v===4&&r.spec===spec&&r.from===D);
const brdIs=r=>!!r&&r.v===4;
/* all departments, whatever filter is set on the page */
function brdAll(fn){const s=[UI.bioSp,UI.bioQ,UI.bioWh];UI.bioSp="";UI.bioQ="";UI.bioWh="";try{return fn()}finally{[UI.bioSp,UI.bioQ,UI.bioWh]=s}}
/* PGTs with no morning punch on a duty day */
function brdAbsent(spec,D){return bioDay(D).rows.filter(r=>r.p&&r.p.spec===spec&&r.st==="Absent").map(r=>({pid:r.p.id,n:r.p.name,no:r.no||"",c:!!(r.bdRec&&r.bdRec.k==="ab")})).sort((a,b)=>a.n.localeCompare(b.n))}
const brdPcList=(spec,D)=>bioDay(D).rows.filter(r=>r.p&&r.p.spec===spec&&r.why===BRD_PC).map(r=>({pid:r.p.id,n:r.p.name,no:r.no||"",rec:bdRec(r.p.id,D)}));
function brdState(r,nAbs){if(!r)return nAbs?["Not sent","p-done"]:["No absence","p-ric"];if(r.applied)return["Approved","p-ric"];if(r.ansAt)return["To approve","p-pend"];return[r.sentAt?"Waiting for the department":"Not sent","p-pause"]}
/* a department still needs a review that day: absent PGTs and no approved review */
const brdPending=(spec,D)=>{const r=brdFind(spec,D);return!brdOff(D)&&!(r&&r.applied)&&brdAbsent(spec,D).some(o=>!o.c)};
function brdMake(spec,D){const r={id:uid("BR"),key:brevKey(),v:4,spec,from:D,to:D,rows:brdAbsent(spec,D).filter(o=>!o.c).map(o=>({pid:o.pid,n:o.n,no:o.no,days:[{d:D,s:"Absent",i:"",o:"",w:"",x:""}]})),
 focal:{...(brevFocal()[spec]||{})},ans:{},at:new Date().toISOString(),by:ME,log:[]};
 brevList().push(r);brevLog(r,`Daily review made for ${fd(D)} (${r.rows.length} absent)`);persist();return r}
const brdText=D=>`Dear {name},\nThe fingerprint machine shows no morning punch on ${brdLong(D)} for some {specialty} PGTs. For each one, please tell us whether they were post-call:\n{link}\nPlease send it today.\nDME&T office, RIC`;
function brdRec(r){const f=r.focal&&r.focal.mobile?r.focal:(brevFocal()[r.spec]||{});if(!f.mobile)return null;
 return{key:"bf:"+r.spec,kind:"Focal person",name:f.name||"Focal person",mobile:f.mobile,href:"brev-"+r.id,sub:r.spec,vars:{name:f.name||"",first:f.name||"",pgtid:"",roll:"",specialty:r.spec,programme:"",supervisor:"",year:"",link:brevLink(r)}}}
function brdSend(L,D){const recs=[],miss=[];L.forEach(r=>{const x=brdRec(r);if(!x){miss.push(r.spec);return}recs.push(x);r.sentAt=new Date().toISOString();brevLog(r,`Link sent to ${x.name}`)});persist();
 if(!recs.length){toast(`Add the focal person's mobile number first (${miss.join(", ")})`);return sheetBrevFocal()}
 if(miss.length)toast(`No focal person's number for ${miss.join(", ")}: add it under Focal persons`);
 UI.msg.text=brdText(D);msgSet(recs,"brev")}
{const _s=brevSend;brevSend=function(r){if(!brdIs(r))return _s(r);brdSend([r],r.from)}}

/* ---------- the Daily review tab ---------- */
function brdRange(){const y=brdYest(),D=UI.brD;return[D<bioAdd(y,-6)?D:bioAdd(y,-6),D>y?D:y]}
function brdDue(){const y=brdYest(),out=[];for(let i=0;i<7;i++){const D=bioAdd(y,-i);if(D===UI.brD||brdOff(D))continue;const n=brdSpecs().filter(s=>brdPending(s,D)).length;if(n)out.push([D,n])}return out}
function brdReady(D){return brdSpecs().every(s=>!brdPending(s,D))}
{const _h=brevHtml;brevHtml=function(){if(UI.brWeekly)return`<p style="margin:0" id="brd-back"><a href="#bio" data-brwk="0">← Daily review</a></p>`+_h();const D=UI.brD,can=!isViewer(),[a,b]=brdRange(),F=brevFocal(),y=brdYest();
 const bar=`<div class="panel" style="display:grid;gap:10px" id="brd"><div class="toolbar" style="flex-wrap:wrap;gap:8px"><h3 style="margin:0">Daily review</h3>
  <span class="dstep"><button class="btn small" data-brd="-1" aria-label="Day before">‹</button><b id="brd-day">${brdLong(D)}</b><button class="btn small" data-brd="1" aria-label="Next day" ${D>=y?"disabled":""}>›</button></span>${D!==y?`<button class="btn small" data-brd="0">Yesterday</button>`:""}
  ${can?`<button class="btn small" data-act="brev-focal">Focal persons</button>`:""}</div>
  <p class="subt" style="margin:0">Each morning, every department's focal person sees the PGTs who did not punch in the day before and says whether each was <b>post-call</b>. You approve the answers: post-call is not counted, the others are confirmed absent. Then the day's report can be downloaded.</p></div>`;
 if(!bioHave(a,b))return bar+`<div class="panel"><p class="subt" style="margin:0">${BIO.err?esc(BIO.err):"Loading punches…"}</p></div>`;
 return brdAll(()=>{const S=brdSpecs(),rows=S.map(s=>{const L=brdAbsent(s,D),r=brdFind(s,D);return{s,L,r,n:r?(r.rows||[]).length:L.filter(o=>!o.c).length}}),toMake=rows.filter(x=>!x.r&&x.n);
  const due=brdDue(),ready=brdReady(D),wait=rows.filter(x=>brdPending(x.s,D));
  const tbl=`<div class="panel flush"><div class="toolbar" style="padding:12px 14px 0;flex-wrap:wrap;gap:8px"><h3 style="margin:0;flex:1 1 auto">Departments</h3>${can&&toMake.length?`<button class="btn small primary" data-act="brd-all">Send to ${toMake.length} department${toMake.length===1?"":"s"}</button>`:""}</div>
  <div class="tblwrap"><table id="brd-tbl"><thead><tr><th>Department</th><th>Focal person</th><th class="num">No punch</th><th>Status</th><th></th></tr></thead><tbody>
  ${rows.map(({s,L,r,n})=>{const f=F[s]||{},[st,pc]=brdState(r,n),pcN=r&&r.applied?r.applied.pc||0:0;
   return`<tr data-brdspec="${esc(s)}"><td>${esc(s)}</td><td>${f.name?esc(f.name)+(f.mobile?`<div class="subt">${esc(f.mobile)}</div>`:""):`<span class="subt">not set</span>`}</td><td class="num">${n||0}</td>
    <td><span class="pill ${pc}">${st}</span>${r&&r.ansAt&&!r.applied?`<div class="subt">by ${esc(r.ansBy||"")}, ${sfAtTxt(r.ansAt)}</div>`:""}${r&&r.applied?`<div class="subt">${pcN} post-call, ${r.applied.abs||0} absent</div>`:""}</td>
    <td class="actions">${r?`<a class="btn small${r.ansAt&&!r.applied?" primary":""}" href="#brev-${r.id}">${r.ansAt&&!r.applied?"Approve":"Open"}</a>${can&&!r.applied&&!r.ansAt?`<button class="btn small" data-act="brev-send" data-id="${r.id}">WhatsApp</button>`:""}`:can&&n?`<button class="btn small" data-act="brd-make" data-spec="${esc(s)}">Make and send</button>`:""}</td></tr>`}).join("")||`<tr><td colspan="5" class="subt">No departments with PGTs in training.</td></tr>`}</tbody></table></div></div>`;
  const rep=`<div class="panel" id="brd-rep" style="display:grid;gap:8px"><h3 style="margin:0">Daily report · ${fd(D)}</h3>
   ${ready?`<p style="margin:0">${rows.some(x=>x.r)?"Every department's review is approved.":"No absence to review this day."} The report is ready.</p><div class="actions" style="justify-content:flex-start"><button class="btn primary" data-act="brd-print">Print or save as PDF</button>${xbtn("brd","Download Excel")}</div>`
   :`<p class="subt" style="margin:0">The report can be downloaded once every department with absent PGTs is approved. Waiting for: ${wait.map(x=>`<b>${esc(x.s)}</b> (${esc(brdState(x.r,x.n)[0].toLowerCase())})`).join(", ")}.</p>`}</div>`;
  const dueH=due.length?`<div class="flag" id="brd-due" style="margin:0">Days not finished: ${due.map(([d,n])=>`<a href="#bio" data-brdgo="${d}">${brevDayTxt(d)}</a> (${n} department${n===1?"":"s"})`).join(", ")}.</div>`:"";
  return bar+dueH+tbl+rep+brdOldHtml()})}}
function brdOldHtml(){const L=brevList().filter(r=>!brdIs(r)).sort((a,b)=>b.from.localeCompare(a.from)||a.spec.localeCompare(b.spec));if(!L.length)return"";
 return`<details class="panel" id="brd-old"><summary style="cursor:pointer;font-weight:700">Earlier weekly reviews · ${L.length}</summary><p class="subt" style="margin:8px 0 0">Kept for the record. <a href="#bio" data-brwk="1">Open the weekly review page</a></p><div class="tblwrap" style="margin-top:8px"><table><thead><tr><th>Week</th><th>Department</th><th>Status</th><th></th></tr></thead><tbody>
 ${L.slice(0,60).map(r=>{const[st,pc]=brevState(r);return`<tr><td>${brevWeekTxt(r.from,r.to)}</td><td>${esc(r.spec)}</td><td><span class="pill ${pc}">${st}</span></td><td><a class="btn small" href="#brev-${r.id}">Open</a></td></tr>`}).join("")}</tbody></table></div></details>`}
{const v=BIO_VIEWS.find(x=>x[0]==="week");if(v)v[1]="Daily review"}
if(typeof VIEW_ACTS!=="undefined")VIEW_ACTS.add("brd-print");
document.addEventListener("click",e=>{const t=e.target.closest("[data-brd],[data-brdgo],[data-brwk],[data-act^='brd-']");if(!t||!DB||document.body.classList.contains("public"))return;
 if(t.dataset.brwk!=null){e.preventDefault();UI.brWeekly=t.dataset.brwk==="1";return render()}
 if(t.dataset.brd!=null){e.preventDefault();const n=+t.dataset.brd,y=brdYest();UI.brD=n===0?y:bioAdd(UI.brD,n);if(UI.brD>y)UI.brD=y;return render()}
 if(t.dataset.brdgo){e.preventDefault();UI.brD=t.dataset.brdgo;UI.brWeekly=false;UI.bioView="week";if(route.v!=="bio")location.hash="#bio";return render()}
 const a=t.dataset.act;if(a==="brd-print"){e.preventDefault();return brdPrint(UI.brD)}
 if(isViewer())return;e.preventDefault();
 if(a==="brd-make"){const r=brdFind(t.dataset.spec,UI.brD)||brdMake(t.dataset.spec,UI.brD);return brdSend([r],UI.brD)}
 if(a==="brd-all"){const D=UI.brD;const L=brdAll(()=>brdSpecs().filter(s=>!brdFind(s,D)&&brdAbsent(s,D).some(o=>!o.c)).map(s=>brdMake(s,D)));if(!L.length)return toast("Nothing to send");return brdSend(L,D)}
 const r=brevGet(t.dataset.id||route.id);if(!r)return;
 if(a==="brd-apply"){const x=brdApply(r);toast(`Approved: ${x.pc} post-call, ${x.abs} absent`);return render()}
 if(a==="brd-reopen"){brdReopen(r);return render()}
 if(a==="brd-refresh"){UI.brD=r.from;if(!bioHave(...brdRange()))return toast("Loading punches… press again in a moment");
  const now=brdAll(()=>brdAbsent(r.spec,r.from).filter(o=>!o.c)),had=new Set((r.rows||[]).map(o=>o.pid));r.rows=now.map(o=>({pid:o.pid,n:o.n,no:o.no,days:[{d:r.from,s:"Absent",i:"",o:"",w:"",x:""}]}));
  brevLog(r,`Refreshed from the machine (${now.length} absent${now.some(o=>!had.has(o.pid))?", list changed":""})`);persist();toast("Refreshed");return render()}},true);

/* ---------- the office's page for one daily review: change an answer, approve ---------- */
const brdChoice=(r,key)=>{const o=(r.ovr||{})[key],a=(r.ans||{})[key];return(o&&o.w)||(a&&a.w)||""};
{const _v=vBrev;vBrev=function(){const r=brevGet(route.id);if(!brdIs(r))return _v();UI.bioView="week";
 const can=!isViewer(),open=can&&!r.applied,A=r.ans||{},O=r.ovr||{},[st,pc]=brdState(r,(r.rows||[]).length),D=r.from;
 const body=(r.rows||[]).map(o=>{const key=o.pid+"|"+D,a=A[key]||{},ov=O[key],w=brdChoice(r,key),rec=bdRec(o.pid,D);
  return`<tr data-brdrow="${esc(key)}"><td><a href="#pgt-${o.pid}">Dr. ${esc(o.n)}</a>${o.no?`<div class="subt">No. ${esc(o.no)}</div>`:""}</td>
   <td>${a.w?`<b class="${a.w==="Absent"?"d-red":""}">${a.w===BRD_PC?"Yes, post-call":"No"}</b>${a.n?`<div class="subt">${esc(a.n)}</div>`:""}`:`<span class="subt">${r.ansAt?"no answer":"—"}</span>`}</td>
   <td>${open?`<select data-brdo="${esc(key)}" aria-label="Decision"><option value="">Not decided (stays absent)</option><option value="${BRD_PC}" ${w===BRD_PC?"selected":""}>Post-call day off</option><option value="Absent" ${w==="Absent"?"selected":""}>Absent</option></select>${ov&&a.w&&ov.w!==a.w?`<div class="subt">Changed by ${esc(ov.by||"the office")}</div>`:""}`
    :rec&&rec.rev===r.id?`<b class="${rec.k==="ab"?"d-red":""}">${esc(rec.n||"")}</b>`:w?esc(w===BRD_PC?"Post-call day off":w):`<span class="subt">not decided</span>`}</td></tr>`}).join("");
 return`<p style="margin:0 0 6px"><a href="#bio" data-brdgo="${D}">← Daily review</a></p>
 <div class="head"><div><h2>${esc(r.spec)}: ${brdLong(D)} <span class="pill ${pc}">${st}</span></h2><p>${r.focal&&r.focal.name?`Focal person: ${esc(r.focal.name)}. `:""}${r.ansAt?`Answered by ${esc(r.ansBy||"")} on ${sfAtTxt(r.ansAt)}.`:r.sentAt?`Link sent ${fdt(r.sentAt)}; no answer yet.`:"Link not sent yet."}</p></div>
 <div class="actions">${open?`<button class="btn" data-act="brev-send" data-id="${r.id}">Send on WhatsApp</button><button class="btn" data-act="brev-copy" data-id="${r.id}">Copy link</button>${!r.ansAt?`<button class="btn" data-act="brd-refresh" data-id="${r.id}">Refresh from the machine</button>`:""}`:""}<a class="btn" href="#brevpre-${r.id}">What the department sees</a>${open&&(r.rows||[]).length?`<button class="btn primary" data-act="brd-apply" data-id="${r.id}">Approve</button>`:""}${can&&(r.applied||r.closed)?`<button class="btn" data-act="brd-reopen" data-id="${r.id}">Open again</button>`:""}${can?`<button class="btn danger" data-act="brvx-del" data-id="${r.id}">Delete review</button>`:""}</div></div>
 ${r.applied?`<div class="flag ok" id="brd-done">Approved on ${fdt(r.applied.at)} by ${esc(r.applied.by)}: ${r.applied.pc||0} post-call, ${r.applied.abs||0} absent${r.applied.open?`, ${r.applied.open} not decided (still absent)`:""}. <a href="#bio" data-brdgo="${D}">Daily report</a></div>`:""}
 ${(A.note)?`<div class="flag info"><b>Note from the department:</b> ${esc(A.note)}</div>`:""}
 <p class="subt" style="margin:0 0 8px">PGTs with no morning punch on ${brdLong(D)}. ${open?"Post-call days are not counted; the others are recorded as absent when you approve. You can change an answer before approving.":""}</p>
 <div class="panel flush"><div class="tblwrap"><table id="brd-rtbl"><thead><tr><th>PGT</th><th>Department says: post-call?</th><th>Decision</th></tr></thead><tbody>${body||`<tr><td colspan="3" class="subt">No absent PGTs.</td></tr>`}</tbody></table></div></div>`}}
document.addEventListener("change",e=>{const t=e.target.closest("[data-brdo]");if(!t||!DB||isViewer())return;const r=brevGet(route.id);if(!brdIs(r)||r.applied)return;
 const k=t.dataset.brdo,a=(r.ans||{})[k]||{};r.ovr=r.ovr||{};if(t.value&&t.value!==a.w)r.ovr[k]={w:t.value,by:ME,at:new Date().toISOString()};else delete r.ovr[k];persist()});
function brdApply(r){let pc=0,abs=0,open=0;const D=r.from;
 (r.rows||[]).forEach(o=>{const key=o.pid+"|"+D,w=brdChoice(r,key),a=(r.ans||{})[key]||{},rec=bdRec(o.pid,D);
  if(!w){open++;return}if(rec&&rec.rev!==r.id&&rec.k!==(w===BRD_PC?"pc":"ab"))return;
  const note=[a.n,`answered by ${r.ansBy||"the department"}`].filter(Boolean).join("; ");
  if(w===BRD_PC){bdSet(o.pid,D,"pc",BRD_PC,{src:"rev",rev:r.id,note});pc++}else{bdSet(o.pid,D,"ab","Absent",{src:"rev",rev:r.id,note});abs++}});
 r.applied={at:new Date().toISOString(),by:ME,pc,abs,open,n:pc};r.closed=true;brevLog(r,`Approved: ${pc} post-call, ${abs} absent${open?`, ${open} not decided`:""}`);persist();return{pc,abs,open}}
/* opening again takes back what this review recorded */
function brdReopen(r){const L=bdList();for(let i=L.length-1;i>=0;i--)if(L[i]&&L[i].rev===r.id&&L[i].src==="rev")L.splice(i,1);BD_IX.n=-1;
 r.closed=false;delete r.applied;brevLog(r,"Opened again (approval taken back)");persist()}

/* ---------- the focal person's page ---------- */
{const _p=brevPubRender;brevPubRender=function(){const R=BRPUB.r;if(!R||BRPUB.done||R.closed||R.v!==4)return _p();
 const head=formHead(null,"Daily attendance review",`${esc(R.spec)} · ${brdLong(R.from)}`),A=R.ans||{},D=R.from;
 const cards=(R.rows||[]).map(o=>{const a=A[o.pid+"|"+D]||{},v=a.w===BRD_PC?"y":a.w==="Absent"?"n":"";
  return`<fieldset class="pfsec brd-pgt" style="min-width:0;display:grid;gap:8px" data-pid="${esc(o.pid)}"><legend>Dr. ${esc(o.n)}</legend>
   <span class="req">Was Dr. ${esc(o.n)} post-call on ${brevDayTxt(D)}?</span>
   <div class="brd-yn"><label><input type="radio" name="pc|${esc(o.pid)}" value="y" ${v==="y"?"checked":""}> Yes, post-call</label><label><input type="radio" name="pc|${esc(o.pid)}" value="n" ${v==="n"?"checked":""}> No</label></div>
   <input name="n|${esc(o.pid)}" value="${esc(a.n||"")}" placeholder="Note (optional)" aria-label="Note"></fieldset>`}).join("");
 brevShell(`<form class="panel fbform" id="brdform" novalidate>${head}
  <div class="flag info" style="display:grid;gap:4px"><span>The fingerprint machine shows <b>no morning punch</b> on ${brdLong(D)} for the PGTs below. For each one, tell us whether they were <b>post-call</b> (off after a night or 24-hour duty). If not, they will be marked absent.</span><span>${(R.rows||[]).length} PGT${(R.rows||[]).length===1?"":"s"} to review.</span></div>
  ${R.ansAt?`<p class="subt" style="margin:0">Sent by ${esc(R.ansBy||"")} on ${sfAtTxt(R.ansAt)}. You can change it and send it again.</p>`:""}
  ${cards||`<div class="flag ok">No absence that day. Nothing to review.</div>`}
  <label class="f">Anything else <span class="h">optional</span><textarea name="note" rows="2">${esc(A.note||"")}</textarea></label>
  <label class="f"><span class="req">Your name</span><input name="by" value="${esc(R.ansBy||"")}" placeholder="Dr. …"></label>
  <div class="err" id="breverr" role="alert">${esc(BRPUB.msg||"")}</div><button class="btn primary" type="button" data-act="brdp-go" style="justify-self:start;font-size:17px;padding:11px 22px">Send to the DME&T office</button></form>`)}}
document.addEventListener("click",async e=>{const b=e.target.closest('[data-act="brdp-go"]');if(!b)return;e.preventDefault();const fm=document.getElementById("brdform");if(!fm)return;
 const er=t=>{BRPUB.msg=t;document.getElementById("breverr").textContent=t},R=BRPUB.r,D=R.from,ans={};let miss=null;
 (R.rows||[]).forEach(o=>{const c=fm.querySelector(`input[name="pc|${CSS.escape(o.pid)}"]:checked`),n=(fm.querySelector(`input[name="n|${CSS.escape(o.pid)}"]`)||{}).value||"";
  if(!c){if(!miss)miss=o;return}ans[o.pid+"|"+D]={w:c.value==="y"?BRD_PC:"Absent",pc:c.value==="y",...(n.trim()?{n:n.trim()}:{})}});
 const note=(fm.note.value||"").trim();if(note)ans.note=note;
 if(miss)return er(`Answer Yes or No for every PGT (first: Dr. ${miss.n}).`);
 const by=(fm.by.value||"").trim();if(by.length<3)return er("Write your name.");
 b.disabled=true;b.textContent="Sending…";let x=null;try{x=await brevApi("dme_brev_submit",{p_id:BRPUB.id,p_key:BRPUB.key,p_by:by,p_ans:ans})}catch(z){}
 b.disabled=false;b.textContent="Send to the DME&T office";
 if(x&&x.ok){BRPUB.done=true;BRPUB.msg="";window.scrollTo(0,0);return brevPubRender()}
 if(x&&x.error==="closed"){BRPUB.r={...R,closed:true};return brevPubRender()}
 er(!x?"Could not send. Check the internet and press Send again; your answers are still here.":"Could not send ("+x.error+"). Please call the DME&T office.")});
{const _p=brevPubRender;brevPubRender=function(){const R=BRPUB.r;if(R&&R.v===4&&(BRPUB.done||R.closed)){const head=formHead(null,"Daily attendance review",`${esc(R.spec)} · ${brdLong(R.from)}`);
  return brevShell(BRPUB.done?`<div class="panel fbform" id="brev-thanks">${head}<div class="flag ok" style="display:grid;gap:6px;text-align:center;padding:22px"><b style="font-size:21px">Thank you</b><span>Your answers are with the DME&T office for approval. You can open the link again to change them until the office approves.</span></div></div>`
   :`<div class="panel fbform">${head}<p>The DME&T office has approved this review. Thank you.</p></div>`)}return _p()}}

/* ---------- the day's report: print / PDF and Excel ---------- */
function brdGroups(D){return brdAll(()=>mcGroups(D,D))}
function brdPcAll(D){return brdAll(()=>brdSpecs().map(s=>({s,L:brdPcList(s,D)})).filter(x=>x.L.length))}
function brdWho(D){return brdSpecs().map(s=>brdFind(s,D)).filter(r=>r&&r.applied).map(r=>`${r.spec}: ${r.ansBy?`answered by ${r.ansBy}, `:""}approved by ${String(r.applied.by||"").replace(/@.*/,"")} ${fdt(r.applied.at)}`)}
function brdPrint(D){if(!brdReady(D))return toast("Approve every department first");const G=brdGroups(D),PC=brdPcAll(D),w=window.open("","_blank");if(!w){toast("Allow pop-ups to print");return}
 const img=typeof DMET_EMBLEM!=="undefined"&&DMET_EMBLEM?`<img src="${DMET_EMBLEM}" alt="" style="height:54px">`:"",pcOf=s=>(PC.find(x=>x.s===s)||{L:[]}).L;
 const secs=G.map(g=>{let h=mcSec(g,D,D,true,true);const L=pcOf(g.s);if(L.length)h=h.replace(/<\/div>$/,`<p class="mc-pc" style="margin:0"><b>Post-call day off (approved) · ${L.length}:</b> ${L.map(o=>"Dr. "+esc(o.n)).join(", ")}</p></div>`);return h}).join("")
  +PC.filter(x=>!G.some(g=>g.s===x.s)).map(x=>`<div class="panel"><h3>${esc(x.s)}</h3><p><b>Post-call day off (approved) · ${x.L.length}:</b> ${x.L.map(o=>"Dr. "+esc(o.n)).join(", ")}</p></div>`).join("");
 const who=brdWho(D);
 w.document.write(`<!doctype html><meta charset="utf-8"><title>PGT daily attendance ${D}</title><style>body{font:12px Arial,sans-serif;margin:22px;color:#111}h1{font-size:16px;margin:0}h2{font-size:14px;margin:4px 0 0}h3{font-size:14px;margin:16px 0 6px;border-bottom:2px solid #333;padding-bottom:3px}h4{font-size:12.5px;margin:8px 0 4px}p{margin:3px 0 8px;color:#333}table{border-collapse:collapse;width:100%;margin-bottom:6px}th,td{border:1px solid #555;padding:3px 6px;text-align:left;vertical-align:top}th{background:#eee}td.num,th.num{text-align:right}tr.tot td{font-weight:700;background:#f4f4f4}.mc-abs h4{color:#a40000}.mc-late h4{color:#8a5a00}.subt{color:#666;font-weight:400}.d-red{color:#a40000}.d-amb{color:#8a5a00}.hd{display:flex;gap:12px;align-items:center;margin-bottom:6px}.panel{break-inside:avoid-page}.who{font-size:11px;color:#444}@page{size:A4 portrait;margin:12mm}</style>
  <div class="hd">${img}<div><h1>Rawalpindi Institute of Cardiology · Department of Medical Education and Training</h1><h2>PGT daily attendance · ${brdLong(D)}</h2><p>Morning check-in, reviewed by the departments and approved by the DME&T office · printed ${fd(iso(TODAY))}</p></div></div>
  ${mcSumTable(G,true)}${secs}${who.length?`<p class="who"><b>Approval:</b> ${who.map(esc).join(" · ")}</p>`:""}<script>print()<\/script>`);w.document.close();log(`Daily attendance report printed for ${fd(D)}`,"bio")}
EXPORTS.brd=()=>{const D=UI.brD,G=brdGroups(D),PC=brdPcAll(D),each=[];G.forEach(g=>g.L.forEach(o=>each.push({o,s:g.s})));
 const sum=G.map(g=>{const x=g.sum,b=x.duty-x.exc,pc=(PC.find(y=>y.s===g.s)||{L:[]}).L.length;return{"Department":g.s,"On time if in by":mcBy(g.s),"PGTs on duty":x.n,"On time":x.ok,"Late":x.late,"Absent":x.abs,"Post-call (approved)":pc,"Excused":x.exc,"PGTs on leave":x.lv,"Came in %":mcPct(x.ok+x.late,b)??""}});
 const st=o=>o.abs.length?"Absent":o.late.length?"Late":o.exc.length?"Excused":o.lv.length?"On leave":"On time";
 return{file:`PGT daily attendance ${D}`,sheets:[sheetFrom("Summary",sum),
  sheetFrom("Absent",each.filter(z=>z.o.abs.length).map(({o,s})=>({"Department":s,"Machine no.":o.no,"Name":"Dr. "+o.p.name,"Confirmed":o.abs.some(x=>x.c)?"Yes":"No"}))),
  sheetFrom("Late",each.filter(z=>z.o.late.length).map(({o,s})=>({"Department":s,"Machine no.":o.no,"Name":"Dr. "+o.p.name,"In at":o.late[0].t,"Minutes late":o.late[0].m}))),
  sheetFrom("Post-call",PC.flatMap(x=>x.L.map(o=>({"Department":x.s,"Machine no.":o.no,"Name":"Dr. "+o.n,"Note":(o.rec&&o.rec.note)||""})))),
  sheetFrom("On leave",each.filter(z=>z.o.lv.length).map(({o,s})=>({"Department":s,"Machine no.":o.no,"Name":"Dr. "+o.p.name,"Leave":mcLeaves(o.p.id,D,D).join("; ")}))),
  sheetFrom("Each PGT",each.map(({o,s})=>({"Department":s,"Machine no.":o.no,"Name":"Dr. "+o.p.name,"Status":st(o),"In at":o.late[0]?o.late[0].t:""})))]}};

if(!document.getElementById("p109-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p109-css">
.brd-yn{display:flex;gap:10px;flex-wrap:wrap}.brd-yn label{display:flex;align-items:center;gap:8px;border:1px solid var(--line2);border-radius:10px;padding:10px 16px;font-size:16px;font-weight:600;cursor:pointer;min-width:9em}
.brd-yn label:has(input:checked){border-color:var(--brand);background:var(--sunk)}
#brd-rtbl select{min-width:14em}
</style>`);
/* a deleted daily review is named as one in Removed records */
{const _d=brevDel;brevDel=function(r,why){if(!brdIs(r))return _d(r,why);const L=brevList(),i=L.indexOf(r);if(i<0)return;L.splice(i,1);fbBinPut("brev",r,why,`Daily attendance review · ${r.spec}, ${fd(r.from)}`)}}
