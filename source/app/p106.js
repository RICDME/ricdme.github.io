/* =====================================================================
   P106 · CPC ROSTER
   The monthly Institute clinicopathological conference (SOP RIC/EDU/CPC-01),
   as the Director wants it run: one PGT a month presents the whole case,
   with the departments involved giving brief points. Only PGTs in their
   final year present; every PGT is given a month in their own final year,
   before completion (the exam), so juniors are placed ahead.
   Records in DB.cpc (own collection; no SQL):
     {id,d,pid,fid (mentor; the PGT's supervisor by default),lead (department),
      mod (committee member id),extra,lock,st,case,rev,inv,held,off,chk,log,at,by}
   st: rostered → proposed → (back) → approved → held; "off" = not held.
   Settings DB.settings.cpc {time,venue,before (months before completion),
     com:[{id,fid|name,mobile,chair}]} — the CPC committee (chair and members);
   the moderator of each CPC is one of them.
   The roster: last Saturday of each month (any date can be changed);
   cpcPlan() fills the months: earliest completion first, a different
   department from the month before when that does not make anyone late,
   and an extra CPC (the Saturday before) in a month when someone would
   otherwise miss. Months that are locked, have a case, or are past are kept.
   Invitations and requests go through the WhatsApp page (msgSet); an
   invitation card can be downloaded. The PGT profile shows the CPC.
   Not here (on purpose): marks, QR attendance, QA action points.
   ===================================================================== */
if(typeof ARR_COLLS!=="undefined"&&!ARR_COLLS.includes("cpc"))ARR_COLLS.push("cpc");
const CPC_DEF={time:"09:00",venue:"Auditorium, RIC",before:1,com:[]};
const cpcCfg=()=>({...CPC_DEF,...((DB.settings&&DB.settings.cpc)||{})});
const cpcAll=()=>{if(!Array.isArray(DB.cpc))DB.cpc=[];return DB.cpc};
const cpcGet=id=>cpcAll().find(x=>x.id===id);
const cpcPgt=x=>x&&x.pid?DB.pgts.find(p=>p.id===x.pid)||null:null;
const cpcCom=()=>(cpcCfg().com||[]).filter(m=>m&&(m.fid||m.name));
const cpcMem=id=>cpcCom().find(m=>m.id===id)||null;
const cpcMemName=m=>m?(m.fid?facName(facById(m.fid)):m.name||""):"";
const cpcMemMob=m=>m?(m.fid?(facById(m.fid)||{}).mobile||"":m.mobile||""):"";
const cpcChair=()=>cpcCom().find(m=>m.chair)||null;
const cpcMentor=x=>x&&x.fid?facById(x.fid)||null:null;
const cpcCur=p=>CUR.get(p.id)||cur(p);
const cpcComp=p=>cpcCur(p).comp||null;
/* the last day the PGT can present: some months before completion (the exam) */
const cpcDue=p=>{const c=cpcComp(p);if(!c)return null;const b=Math.max(0,+cpcCfg().before||0);return b?iso(addM(c,-b)):cpcAdd(c,-1)};
/* the final year starts twelve months before completion */
const cpcFrom=p=>{const c=cpcComp(p);return c?iso(addM(c,-12)):null};
const cpcAdd=(D,n)=>{const d=P(D);d.setDate(d.getDate()+n);return iso(d)};
function cpcLastSat(ym){const[y,m]=ym.split("-").map(Number),d=new Date(y,m,0);d.setDate(d.getDate()-((d.getDay()+1)%7));return iso(d)}
/* every Saturday of a month, in order */
function cpcSats(ym){const L=[];for(let D=cpcLastSat(ym);D.slice(0,7)===ym;D=cpcAdd(D,-7))L.unshift(D);return L}
const cpcLong=D=>D?P(D).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):"—";
const cpcMon=D=>D?P(D).toLocaleDateString("en-GB",{month:"long",year:"numeric"}):"";
const cpcTime=t=>{if(!/^\d{1,2}:\d{2}$/.test(t||""))return t||"";const[h,m]=t.split(":").map(Number);return`${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"am":"pm"}`};
const cpcDays=D=>days(P(D),TODAY);
const CPC_ST={rostered:["Rostered","p-done"],proposed:["Case sent: waiting for the committee","p-pend"],back:["Case sent back","p-bad"],approved:["Case approved","p-ric"],held:["Presented","p-ric"],off:["Not held","p-done"]};
const cpcSt=x=>CPC_ST[x.st]||CPC_ST.rostered;
const cpcLive=x=>x&&x.st!=="off";
const CPC_WHY=[["a","Passed through four or more departments"],["b","Clear teaching point (diagnosis, timing of intervention, guideline)"],["c","Delay, complication, unexpected outcome or near miss"],["d","Common condition needing one RIC approach"]];
const CPC_DEPTS=["Emergency Department","OPD","Cardiology","Paediatric Cardiology","Diagnostic Cardiology","Radiology","Pathology and Laboratory","Cath Lab / Electrophysiology","Cardiac Surgery","Cardiac Anaesthesia and ICU","Cardiac Rehabilitation","Preventive Cardiology","Nursing","Pharmacy"];
function cpcLog(x,what){x.log=x.log||[];x.log.unshift({at:new Date().toISOString(),by:ME,what});log(`CPC ${cpcMon(x.d)}: ${what}`,"cpcm-"+x.id)}
const cpcName=p=>p?"Dr. "+p.name:"—";
const cpcHas=pid=>cpcAll().some(x=>x.pid===pid&&cpcLive(x));
const cpcDone=pid=>cpcAll().find(x=>x.pid===pid&&x.st==="held")||null;

/* where the PGT will be on that day (leave, rotation, left) */
function cpcAway(p,D){const c=cpcCur(p);
 if(c.departed&&(!c.statusDate||c.statusDate<=D))return c.status||"Left training";if(c.pk==="pause")return"Training paused";
 const lv=(DB.leaves||[]).find(l=>l.pid===p.id&&l.start<=D&&l.end>=D);if(lv)return`${lv.type||""} leave until ${fd(lv.end)}`.trim();
 if(c.rotational&&c.rotStart&&D>=c.rotStart&&D<(c.preRet||c.ret||"9999"))return"On rotation";
 if(typeof trOf==="function"&&trOf(p.id).some(r=>r.out&&r.start<=D&&(!r.end||r.end>=D)))return"On rotation (post-IMM)";
 if(c.comp&&D>=c.comp)return"Training completed by then";return null}
/* PGTs still to be given a CPC: in training, completion ahead, not presented or on the roster */
function cpcPool(skip){const has=new Set((skip||cpcAll()).filter(cpcLive).map(x=>x.pid)),t=iso(TODAY);
 return verified().filter(p=>{const c=cpcCur(p);return c.active&&c.pk!=="pause"&&c.comp&&c.comp>t&&!has.has(p.id)})}
/* the first date a new CPC can be planned for: three weeks ahead (the SOP's T-21) */
const cpcFirst=()=>cpcAdd(iso(TODAY),21);

/* ---------- planning the roster ---------- */
function cpcPlan(){const t=iso(TODAY),start=cpcFirst(),all=cpcAll();
 const keep=all.filter(x=>x.lock||x.st!=="rostered"||x.d<start),pool=cpcPool(keep),
  L=pool.map(p=>({p,from:cpcFrom(p),due:cpcDue(p),comp:cpcComp(p)})).filter(o=>o.due).sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:a.p.name.localeCompare(b.p.name));
 const byM=new Map();keep.filter(cpcLive).forEach(x=>{const m=x.d.slice(0,7);byM.set(m,(byM.get(m)||[]).concat(x))});
 const out=[],M=cpcCom(),lastMod=keep.filter(x=>x.mod).sort((a,b)=>a.d<b.d?-1:1).pop();let mi=lastMod?Math.max(0,M.findIndex(m=>m.id===lastMod.mod)+1):0;
 const end=L.reduce((a,o)=>o.due>a?o.due:a,start).slice(0,7);let left=L.slice(),prev=null;
 const mk=(o,D,extra)=>({id:uid("CPC"),d:D,pid:o.p.id,fid:(cpcCur(o.p).sup||{}).id||"",lead:o.p.spec||"",mod:"",extra:!!extra,lock:false,st:"rostered",chk:{},log:[],at:new Date().toISOString(),by:ME});
 for(let m=start.slice(0,7),n=0;m<=end&&n<120;m=mAdd(m,1),n++){const have=byM.get(m)||[];
  if(have.length){const h=have[have.length-1],hp=cpcPgt(h);prev=h.lead||(hp&&hp.spec)||prev;continue}
  const D=cpcLastSat(m);if(D<start)continue;
  const can=left.filter(o=>o.from<=D&&D<=o.due&&D<o.comp&&!cpcAway(o.p,D));if(!can.length){prev=null;continue}
  let pick=can[0];if(prev&&pick.p.spec===prev){const nx=cpcLastSat(mAdd(m,1));if(pick.due>=nx){const alt=can.find(o=>o.p.spec!==prev);if(alt)pick=alt}}
  out.push(mk(pick,D));left=left.filter(o=>o!==pick);prev=pick.p.spec;byM.set(m,[out[out.length-1]])}
 /* someone would miss: an extra CPC on another Saturday of a month (the Saturday before the last, then earlier),
    in the latest month that still fits, so every PGT presents before completion */
 let extra=0;const miss=[];
 left.forEach(o=>{let put=false;for(let m=o.due.slice(0,7);!put&&m>=start.slice(0,7)&&m>=String(o.from).slice(0,7);m=mAdd(m,-1)){const have=byM.get(m)||[];
   for(const D of cpcSats(m).slice(0,-1).reverse()){if(D<start||D<o.from||D>o.due||D>=o.comp||have.some(x=>x.d===D)||cpcAway(o.p,D))continue;const e=mk(o,D,true);out.push(e);byM.set(m,have.concat(e));extra++;put=true;break}}
  if(!put)miss.push(o.p)});
 out.sort((a,b)=>a.d<b.d?-1:1).forEach(x=>{if(M.length){x.mod=M[mi%M.length].id;mi++}});
 DB.cpc=keep.concat(out);return{n:out.length,extra,miss}}

/* ---------- the roster page ---------- */
UI.cpcF=UI.cpcF||"up";
function cpcNext(){const t=iso(TODAY);return cpcAll().filter(x=>cpcLive(x)&&x.st!=="held"&&x.d>=t).sort((a,b)=>a.d<b.d?-1:1)[0]||null}
function cpcMissing(){const first=cpcFirst(),used=new Set(cpcAll().filter(cpcLive).map(x=>x.d));
 const free=o=>{const a=o.from>first?o.from:first,b=o.due<o.comp?o.due:cpcAdd(o.comp,-1);for(let m=a.slice(0,7);m<=b.slice(0,7);m=mAdd(m,1))for(const D of cpcSats(m))if(D>=a&&D<=b&&!used.has(D)&&!cpcAway(o.p,D))return true;return false};
 return cpcPool().map(p=>({p,due:cpcDue(p),from:cpcFrom(p),comp:cpcComp(p)})).filter(o=>o.due).sort((a,b)=>a.due<b.due?-1:1).map(o=>({...o,late:o.due<first||!free(o)}))}
function cpcRowHtml(x,can){const p=cpcPgt(x),f=cpcMentor(x),m=cpcMem(x.mod),[sl,sc]=cpcSt(x),c=p?cpcCur(p):{},sup=p&&c.sup&&f&&c.sup.id===f.id,aw=p&&x.st!=="held"&&x.st!=="off"?cpcAway(p,x.d):null;
 return`<tr class="click" data-cpc="${x.id}"><td><a href="#cpcm-${x.id}"><b>${fd(x.d)}</b></a><div class="subt">${P(x.d).toLocaleDateString("en-GB",{weekday:"long"})}${x.extra?' · <span class="cpc-tag">Extra CPC</span>':""}${x.lock?' · <span class="cpc-tag">Fixed</span>':""}</div></td>
 <td>${p?`<a href="#pgt-${p.id}">${esc(cpcName(p))}</a><div class="subt">${esc(p.spec||"")} · ${esc(p.program||"")}${c.comp?` · completes ${fd(c.comp)}`:""}</div>`:'<span class="subt">No PGT</span>'}${aw?`<div class="d-red" style="font-size:12.5px">${esc(aw)}</div>`:""}</td>
 <td>${f?esc(facName(f)):'<span class="d-amber">None</span>'}${f?`<div class="subt">${sup?"Supervisor":"Mentor (not the supervisor)"}</div>`:""}</td><td>${esc(x.lead||"")}</td><td>${m?esc(cpcMemName(m)):'<span class="subt">—</span>'}</td>
 <td class="wrapcell">${x.case&&x.case.title?esc(x.case.title):'<span class="subt">Not chosen yet</span>'}</td><td><span class="pill ${sc}">${sl}</span>${x.inv&&x.st!=="held"?'<div class="subt">Invited</div>':""}</td></tr>`}
function vCpc(){const C=cpcCfg(),can=!isViewer(),t=iso(TODAY),A=cpcAll().slice().sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0),F=UI.cpcF;
 const L=A.filter(x=>F==="all"?true:F==="past"?x.d<t||x.st==="held":x.d>=t&&x.st!=="held"),nx=cpcNext(),miss=cpcMissing(),late=miss.filter(o=>o.late),y=t.slice(0,4);
 const held=A.filter(x=>x.st==="held"&&x.d.startsWith(y)).length,ch=cpcChair(),M=cpcCom();
 const yrs=[...new Set(L.map(x=>x.d.slice(0,4)))];
 return`<div class="head"><div><h2>CPC roster</h2><p>Monthly clinicopathological conference: one final-year PGT presents the whole case with the departments involved. Usually the last Saturday of the month, ${esc(cpcTime(C.time))}, ${esc(C.venue)}.</p></div>
 <div class="actions">${can?`<button class="btn primary" data-act="cpc-plan">Plan the roster</button><button class="btn" data-act="cpc-add">Add a CPC</button>`:""}${can?`<button class="btn" data-act="cpc-send">Send the roster on WhatsApp</button>`:""}<button class="btn" data-act="cpc-print">Print</button>${xbtn("cpc")}${can?`<button class="btn" data-act="cpc-set">Committee and settings</button>`:""}</div></div>
 <div class="kpis small"><a class="kpi" href="${nx?"#cpcm-"+nx.id:"#cpc"}" id="cpc-next"><span class="n">${nx?fd(nx.d):"—"}</span><span class="l">Next CPC</span>${nx?`<span class="sub">${esc(cpcName(cpcPgt(nx)))}</span>`:""}</a>
  <div class="kpi"><span class="n" id="cpc-n-up">${A.filter(x=>x.d>=t&&cpcLive(x)&&x.st!=="held").length}</span><span class="l">On the roster</span></div>
  <div class="kpi"><span class="n" id="cpc-n-held">${held}</span><span class="l">Presented in ${y}</span></div>
  <div class="kpi"><span class="n" id="cpc-n-miss">${miss.length}</span><span class="l">PGTs not on the roster</span></div></div>
 ${!M.length?`<div class="flag warn" id="cpc-nocom">The CPC committee is not set yet. ${can?`<button class="btn small" data-act="cpc-set">Set the committee</button>`:""}</div>`:`<p class="subt" style="margin:0" id="cpc-com">CPC committee: ${ch?`<b>${esc(cpcMemName(ch))}</b> (chair)${M.length>1?", ":""}`:""}${M.filter(m=>m!==ch).map(m=>esc(cpcMemName(m))).join(", ")}. The moderator of each CPC is one of them.</p>`}
 ${(()=>{const n=new Set(A.filter(x=>cpcLive(x)&&x.extra&&x.d>=t).map(x=>x.d.slice(0,7))).size;return n?`<p class="subt" style="margin:0" id="cpc-extra">${n} month${n===1?" has":"s have"} more than one CPC (on another Saturday) so that every PGT presents before completion.</p>`:""})()}
 ${late.length?`<div class="flag" id="cpc-late" style="border-left:4px solid var(--bad)"><b>${late.length} PGT${late.length===1?"":"s"} cannot be given a CPC before completion</b> (too soon for three weeks' notice, or every free Saturday before then is taken): ${late.map(o=>`<a href="#pgt-${o.p.id}">${esc(cpcName(o.p))}</a> (by ${fd(o.due)})`).join(", ")}. ${can?"Use “Add a CPC” to give them a date.":""}</div>`:""}
 ${miss.length>late.length?`<details class="panel" id="cpc-miss"><summary><b>${miss.length-late.length} PGT${miss.length-late.length===1?" is":"s are"} not on the roster yet</b> <span class="subt">· ${can?"“Plan the roster” places them in their final year":"they will be placed in their final year"}</span></summary><div class="tblwrap"><table><thead><tr><th>PGT</th><th>Department</th><th>Final year from</th><th>Present by</th></tr></thead><tbody>
  ${miss.filter(o=>!o.late).map(o=>`<tr><td><a href="#pgt-${o.p.id}">${esc(cpcName(o.p))}</a></td><td>${esc(o.p.spec||"")}</td><td>${fd(o.from)}</td><td>${fd(o.due)}</td></tr>`).join("")}</tbody></table></div></details>`:""}
 <div class="panel flush"><div class="head" style="padding:14px 16px 0;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Roster</h3><div class="chips">${[["up","Coming up"],["past","Past"],["all","All"]].map(([k,l])=>`<button class="chip" data-cpcf="${k}" aria-pressed="${F===k}">${l}</button>`).join("")}</div></div>
 <div class="tblwrap"><table id="cpc-tbl"><thead><tr><th>Date</th><th>PGT presenting</th><th>Mentor</th><th>Lead department</th><th>Moderator</th><th>Case</th><th>Stage</th></tr></thead><tbody>
 ${L.length?yrs.map(yr=>`${yrs.length>1?`<tr class="fb-sec"><td colspan="7"><b>${yr}</b></td></tr>`:""}${L.filter(x=>x.d.startsWith(yr)).map(x=>cpcRowHtml(x,can)).join("")}`).join(""):`<tr><td colspan="7" class="subt">${F==="up"?(can?"Nothing on the roster yet. Press “Plan the roster”.":"Nothing on the roster yet."):"None."}</td></tr>`}</tbody></table></div></div>`}
EXPORTS.cpc=()=>({file:`CPC roster ${iso(TODAY)}`,sheets:[sheetFrom("Roster",cpcAll().slice().sort((a,b)=>a.d<b.d?-1:1).map(x=>{const p=cpcPgt(x),f=cpcMentor(x),m=cpcMem(x.mod);
 return{"Date":x.d,"Day":P(x.d).toLocaleDateString("en-GB",{weekday:"long"}),"PGT":p?cpcName(p):"","Department":p?p.spec||"":"","Programme":p?p.program||"":"","Completion":p?cpcComp(p)||"":"","Mentor":f?facName(f):"","Lead department":x.lead||"","Moderator":m?cpcMemName(m):"","Case":x.case&&x.case.title||"","Stage":cpcSt(x)[0],"Extra CPC":x.extra?"Yes":""}}))]});
function cpcPrint(){const t=iso(TODAY),L=cpcAll().filter(x=>cpcLive(x)&&(x.d>=t||x.st==="held")).sort((a,b)=>a.d<b.d?-1:1),C=cpcCfg(),ch=cpcChair(),w=window.open("","_blank");if(!w)return toast("Allow pop-ups to print");
 const img=typeof DMET_EMBLEM!=="undefined"&&DMET_EMBLEM?`<img src="${DMET_EMBLEM}" alt="" style="height:54px">`:"";
 w.document.write(`<!doctype html><meta charset="utf-8"><title>CPC roster</title><style>body{font:12px Arial,sans-serif;margin:22px;color:#111}h1{font-size:16px;margin:0}p{margin:3px 0 10px;color:#333}table{border-collapse:collapse;width:100%}th,td{border:1px solid #555;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eee}.hd{display:flex;gap:12px;align-items:center;margin-bottom:8px}.s{color:#666}@page{size:A4 landscape;margin:12mm}</style>
 <div class="hd">${img}<div><h1>Rawalpindi Institute of Cardiology · Department of Medical Education and Training</h1><p>CPC roster · ${esc(cpcTime(C.time))}, ${esc(C.venue)}${ch?` · Committee chair: ${esc(cpcMemName(ch))}`:""} · printed ${fd(t)}</p></div></div>
 <table><thead><tr><th>Date</th><th>PGT presenting</th><th>Department</th><th>Mentor</th><th>Lead department</th><th>Moderator</th><th>Case</th></tr></thead><tbody>${L.map(x=>{const p=cpcPgt(x),f=cpcMentor(x),m=cpcMem(x.mod);return`<tr><td>${cpcLong(x.d)}${x.st==="held"?' <span class="s">(presented)</span>':""}</td><td>${esc(cpcName(p))}</td><td>${esc(p?p.spec:"")}</td><td>${esc(f?facName(f):"")}</td><td>${esc(x.lead||"")}</td><td>${esc(m?cpcMemName(m):"")}</td><td>${esc(x.case&&x.case.title||"")}</td></tr>`}).join("")}</tbody></table><script>print()<\/script>`);w.document.close()}

/* ---------- one CPC ---------- */
const CPC_CHK=[["t21",-21,"Case chosen by the PGT and mentor, sent to the DME&T office"],["t18",-18,"Case approved by the CPC committee; moderator named"],["t14",-14,"Departments involved told; each names who gives its points"],["t7",-7,"Departments' points and images given to the PGT"],["t5",-5,"One presentation ready, with the patient's timeline"],["t3",-3,"Rehearsal against the clock with the mentor"],["t2",-2,"Final presentation with the DME&T office; invitations sent"],["t0",0,"CPC held"],["t7p",7,"Minutes circulated to the heads of department"]];
function cpcChkDone(x,k){if(k==="t21")return!!(x.case&&x.case.title)&&x.st!=="rostered";if(k==="t18")return(x.st==="approved"||x.st==="held")&&!!x.mod;if(k==="t2")return!!x.inv&&!!(x.chk||{}).t2;if(k==="t0")return x.st==="held";return!!(x.chk||{})[k]}
function cpcFacts(x){const p=cpcPgt(x),f=cpcMentor(x),m=cpcMem(x.mod),C=cpcCfg(),c=p?cpcCur(p):{},aw=p&&x.st!=="held"?cpcAway(p,x.d):null;
 const row=(l,v)=>`<div><span class="subt">${l}</span><div>${v}</div></div>`;
 return`<div class="cpc-facts">${row("Date",`<b>${cpcLong(x.d)}</b>, ${esc(cpcTime(C.time))}`)}${row("Venue",esc(C.venue))}
 ${row("PGT presenting",p?`<a href="#pgt-${p.id}">${esc(cpcName(p))}</a> <span class="subt">${esc(p.spec||"")} · ${esc(p.program||"")}${c.comp?` · completes ${fd(c.comp)}`:""}</span>${aw?`<div class="d-red">${esc(aw)} on that day</div>`:""}`:'<span class="d-red">No PGT</span>')}
 ${row("Mentor",f?`${esc(facName(f))}${c.sup&&c.sup.id===f.id?' <span class="subt">(supervisor)</span>':""}`:'<span class="d-amber">None</span>')}${row("Lead department",esc(x.lead||"—"))}
 ${row("Moderator",m?esc(cpcMemName(m)):'<span class="subt">Not named yet</span>')}</div>`}
function vCpcm(){const x=cpcGet(route.id);if(!x)return`<div class="panel empty">This CPC was not found. <a href="#cpc">Back to the CPC roster</a></div>`;
 const can=!isViewer(),p=cpcPgt(x),[sl,sc]=cpcSt(x),k=x.case||{},t=iso(TODAY);
 const steps=[["Rostered",true],["Case sent",x.st!=="rostered"],["Approved",x.st==="approved"||x.st==="held"],["Invited",!!x.inv],["Presented",x.st==="held"]];
 const caseH=k.title?`<dl class="cpc-dl"><dt>Case title</dt><dd><b>${esc(k.title)}</b></dd>${k.dx?`<dt>Diagnosis</dt><dd>${esc(k.dx)} <span class="subt">(not in the invitation)</span></dd>`:""}
  <dt>Admission and discharge</dt><dd>${k.adm||k.dis?`${k.adm?fd(k.adm):"—"} to ${k.dis?fd(k.dis):"—"}`:'<span class="subt">Not given</span>'}${k.adm&&k.adm<iso(addM(x.d,-12))?' <span class="d-red">more than 12 months before the CPC</span>':""}</dd>
  <dt>Why this case</dt><dd>${(k.why||[]).map(w=>esc((CPC_WHY.find(z=>z[0]===w)||[0,w])[1])).join("; ")||"—"}</dd>
  <dt>Learning objectives</dt><dd>${(k.obj||[]).filter(Boolean).length?`<ol style="margin:0;padding-left:18px">${k.obj.filter(Boolean).map(o=>`<li>${esc(o)}</li>`).join("")}</ol>`:"—"}</dd>
  <dt>Departments involved</dt><dd>${(k.depts||[]).length?esc(k.depts.join(", ")):"—"}</dd>
  <dt>Inquiry or proceedings pending</dt><dd>${k.pend==="Yes"?'<b class="d-red">Yes: this case cannot be used until they are over</b>':esc(k.pend||"—")}</dd></dl>`:`<p class="subt" style="margin:0">No case yet. The PGT and mentor choose it together and send it at least three weeks before (by ${fd(cpcAdd(x.d,-21))}).</p>`;
 const rev=x.rev?`<div class="flag ${x.rev.ok?"ok":""}" id="cpc-rev" style="margin:0">${x.rev.ok?"Approved":"Sent back"} by ${esc(x.rev.who||"the committee")} on ${fd(x.rev.on)}${x.rev.note?`: ${esc(x.rev.note)}`:""}</div>`:"";
 const chk=CPC_CHK.map(([key,off,l])=>{const due=cpcAdd(x.d,off),dn=cpcChkDone(x,key),auto=["t21","t18","t0"].includes(key),late=!dn&&due<t&&x.st!=="off";
  return`<li class="${dn?"dn":late?"late":""}"><label><input type="checkbox" data-cpck="${key}" ${dn?"checked":""} ${auto||!can||x.st==="off"?"disabled":""}> ${esc(l)}${key==="t2"&&!x.inv?' <span class="subt">(invitations not sent yet)</span>':""}</label><span class="subt">${off===0?"CPC day":(off<0?"T−"+(-off):"T+"+off)} · ${fd(due)}${late?' · <b class="d-red">late</b>':""}</span></li>`}).join("");
 return`<p style="margin:0 0 6px"><a href="#cpc">← CPC roster</a></p>
 <div class="head"><div><h2>CPC · ${esc(cpcMon(x.d))} <span class="pill ${sc}">${sl}</span>${x.extra?' <span class="cpc-tag">Extra CPC</span>':""}</h2><p>${p?`Presented by ${esc(cpcName(p))}`:"No PGT yet"}${x.case&&x.case.title?` · ${esc(x.case.title)}`:""}</p></div>
 <div class="actions">${can&&x.st!=="held"&&x.st!=="off"?`<button class="btn" data-act="cpc-edit" data-id="${x.id}">Change</button>`:""}${can?`<button class="btn" data-act="cpc-card" data-id="${x.id}">Invitation card</button>`:""}</div></div>
 <ol class="cpc-steps" id="cpc-steps">${steps.map(([l,d],i)=>`<li class="${d?"dn":""}"><span>${i+1}</span>${l}</li>`).join("")}</ol>
 <div class="panel" style="display:grid;gap:10px">${cpcFacts(x)}</div>
 <div class="panel" id="cpc-case" style="display:grid;gap:10px"><div class="toolbar" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">The case</h3><span class="actions">
  ${can&&x.st!=="held"&&x.st!=="off"?`<button class="btn small ${k.title?"":"primary"}" data-act="cpc-case" data-id="${x.id}">${k.title?"Change the case":"Enter the case"}</button>${x.st==="rostered"||x.st==="back"?`<button class="btn small" data-act="cpc-ask" data-id="${x.id}">Ask the PGT and mentor on WhatsApp</button>`:""}`:""}
  ${can&&x.st==="proposed"?`<button class="btn small primary" data-act="cpc-rev" data-ok="1" data-id="${x.id}">Approve</button><button class="btn small" data-act="cpc-rev" data-ok="0" data-id="${x.id}">Send back</button>`:""}</span></div>${caseH}${rev}</div>
 <div class="panel" id="cpc-inv" style="display:grid;gap:8px"><div class="toolbar" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Invitations</h3><span class="actions">${can&&x.st!=="off"&&x.st!=="held"?`<button class="btn small ${x.st==="approved"&&!x.inv?"primary":""}" data-act="cpc-inv" data-id="${x.id}">${x.inv?"Send again or a reminder":"Send invitations"}</button>`:""}${can?`<button class="btn small" data-act="cpc-card" data-id="${x.id}">Invitation card</button>`:""}</span></div>
  <p class="subt" style="margin:0">${x.inv?`Last sent ${fdt(x.inv.at)} (${esc(x.inv.kind||"invitation")}) to ${x.inv.n} ${x.inv.n===1?"person":"people"}.`:x.st==="approved"?"Not sent yet. Send them about a week before.":"Send them once the case is approved."} Messages go one by one from the WhatsApp page.</p></div>
 <div class="panel" id="cpc-chk" style="display:grid;gap:8px"><h3 style="margin:0">Preparation (SOP timeline)</h3><ul class="cpc-chk">${chk}</ul></div>
 ${can?`<div class="panel" id="cpc-end" style="display:grid;gap:8px"><h3 style="margin:0">On the day</h3>${x.st==="held"?`<p style="margin:0">Presented on ${fd(x.held&&x.held.on||x.d)}${x.held&&x.held.note?`: ${esc(x.held.note)}`:""}. It shows on the PGT's profile.</p><p style="margin:0"><button class="btn small" data-act="cpc-unheld" data-id="${x.id}">Not presented after all</button></p>`
  :x.st==="off"?`<p style="margin:0">Not held${x.off&&x.off.why?`: ${esc(x.off.why)}`:""}. ${p&&!cpcHas(p.id)?"The PGT can be planned again.":""}</p><p style="margin:0"><button class="btn small" data-act="cpc-reopen" data-id="${x.id}">Put it back on the roster</button></p>`
  :`<p class="subt" style="margin:0">${x.d>t?`In ${cpcDays(x.d)} day${cpcDays(x.d)===1?"":"s"}.`:"The date has passed."} Mark it once it is held.</p><p style="margin:0;display:flex;gap:8px;flex-wrap:wrap"><button class="btn small ${x.d<=t?"primary":""}" data-act="cpc-held" data-id="${x.id}">Mark as presented</button><button class="btn small" data-act="cpc-off" data-id="${x.id}">Not held</button>${x.st==="rostered"&&!x.case?`<button class="btn small" data-act="cpc-del" data-id="${x.id}">Remove from the roster</button>`:""}</p>`}</div>`:""}
 <div class="panel flush"><h3>History</h3><ul class="cm">${(x.log||[]).map(l=>`<li><span class="subt">${fdt(l.at)} · ${esc(l.by||"")}</span> ${esc(l.what)}</li>`).join("")||'<li class="subt">Nothing yet.</li>'}</ul></div>`}

/* ---------- forms ---------- */
const cpcFacOpts=sel=>`<option value="">Choose…</option>`+(DB.faculty||[]).filter(f=>f.active!==false).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(f=>`<option value="${f.id}" ${sel===f.id?"selected":""}>${esc(facName(f))}${f.spec?` · ${esc(f.spec)}`:""}</option>`).join("");
function cpcPgtOpts(sel,D){const t=iso(TODAY),L=verified().filter(p=>{const c=cpcCur(p);return p.id===sel||(c.active&&c.comp&&c.comp>t)}).map(p=>({p,from:cpcFrom(p),due:cpcDue(p)}))
  .sort((a,b)=>(a.due||"9999")<(b.due||"9999")?-1:1);
 const lab=o=>{const fy=o.from&&D&&o.from<=D&&D<=(o.due||"");return`${cpcName(o.p)} · ${o.p.spec||""} · completes ${fd(cpcComp(o.p))}${D?fy?" · final year":o.from>D?" · not yet final year":" · after the last date":""}${cpcHas(o.p.id)&&o.p.id!==sel?" · already on the roster":""}${cpcDone(o.p.id)?" · presented":""}`};
 return`<option value="">Choose a PGT…</option>${L.map(o=>`<option value="${o.p.id}" ${o.p.id===sel?"selected":""}>${esc(lab(o))}</option>`).join("")}`}
function sheetCpcEdit(x){const isNew=!x,C=cpcCom(),D0=x?x.d:(()=>{const used=new Set(cpcAll().filter(cpcLive).map(y=>y.d.slice(0,7)));let m=cpcFirst().slice(0,7);for(let i=0;i<60&&used.has(m);i++)m=mAdd(m,1);const d=cpcLastSat(m);return d<cpcFirst()?cpcLastSat(mAdd(m,1)):d})();
 x=x||{d:D0,pid:"",fid:"",lead:"",mod:""};
 openSheet(isNew?"Add a CPC":`CPC · ${cpcMon(x.d)}`,`<label class="f"><span class="req">Date</span><input type="date" name="d" id="cpc-d" value="${esc(x.d)}"><span class="h" id="cpc-dnote">${P(x.d).getDay()===6?"Saturday":"Not a Saturday"}</span></label>
 <label class="f"><span class="req">PGT presenting</span><select name="pid" id="cpc-pid">${cpcPgtOpts(x.pid,x.d)}</select></label>
 <label class="f">Mentor <span class="h">the PGT's supervisor unless you choose someone else</span><select name="fid" id="cpc-fid">${cpcFacOpts(x.fid)}</select></label>
 <label class="f">Lead department<select name="lead" id="cpc-lead">${opt(["",...new Set([...(typeof specNames==="function"?specNames():[]),...CPC_DEPTS,...(x.lead?[x.lead]:[])])],x.lead||"")}</select></label>
 <label class="f">Moderator <span class="h">from the CPC committee</span><select name="mod">${opt([["","Not named yet"],...C.map(m=>[m.id,cpcMemName(m)+(m.chair?" (chair)":"")])],x.mod||"")}</select></label>
 <p class="subt" style="margin:0">A CPC you add or change here stays as it is when the roster is planned again.</p>`,()=>{
  const er=s=>{document.getElementById("sheeterr").textContent=s;return false},d=fv("d"),pid=fv("pid");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return er("Choose the date.");if(!pid)return er("Choose the PGT presenting.");
  const p=DB.pgts.find(z=>z.id===pid),dup=cpcAll().find(y=>y.pid===pid&&cpcLive(y)&&y!==cpcGet(x.id));if(dup)return er(`${cpcName(p)} is already on the roster (${fd(dup.d)}). Change that one instead.`);
  if(p&&cpcComp(p)&&d>=cpcComp(p))return er(`${cpcName(p)} completes training on ${fd(cpcComp(p))}: choose an earlier date.`);
  const y=isNew?{id:uid("CPC"),st:"rostered",chk:{},log:[],at:new Date().toISOString(),by:ME}:cpcGet(x.id),was={d:y.d,pid:y.pid,fid:y.fid,mod:y.mod,lead:y.lead};
  Object.assign(y,{d,pid,fid:fv("fid")||(p?(cpcCur(p).sup||{}).id||"":""),lead:fv("lead")||(p?p.spec||"":""),mod:fv("mod"),lock:true,extra:isNew?cpcAll().some(z=>cpcLive(z)&&z.d.slice(0,7)===d.slice(0,7)):y.extra});
  if(isNew){cpcAll().push(y);cpcLog(y,`Added to the roster: ${cpcName(p)} on ${fd(d)}`)}
  else{const ch=[];if(was.d!==d)ch.push(`date ${fd(was.d)} → ${fd(d)}`);if(was.pid!==pid)ch.push(`PGT ${cpcName(cpcPgt({pid:was.pid}))} → ${cpcName(p)}`);if(was.fid!==y.fid)ch.push(`mentor ${facName(facById(was.fid))} → ${facName(facById(y.fid))}`);if(was.mod!==y.mod)ch.push(`moderator ${cpcMemName(cpcMem(was.mod))||"none"} → ${cpcMemName(cpcMem(y.mod))||"none"}`);if(was.lead!==y.lead)ch.push(`lead department ${was.lead||"none"} → ${y.lead}`);cpcLog(y,"Changed: "+(ch.join("; ")||"nothing"))}
  toast("Saved");if(isNew)setTimeout(()=>go("cpcm-"+y.id),0)},isNew?"Add":"Save")}
document.addEventListener("change",e=>{const t=e.target;if(!t)return;
 if(t.id==="cpc-pid"){const p=DB.pgts.find(z=>z.id===t.value),f=document.getElementById("cpc-fid"),l=document.getElementById("cpc-lead");if(!p)return;const s=cpcCur(p).sup;if(f&&s)f.value=s.id;if(l&&p.spec&&[...l.options].some(o=>o.value===p.spec))l.value=p.spec}
 if(t.id==="cpc-d"){const n=document.getElementById("cpc-dnote"),s=document.getElementById("cpc-pid");if(n)n.textContent=t.value&&P(t.value).getDay()===6?"Saturday":"Not a Saturday";if(s&&t.value){const v=s.value;s.innerHTML=cpcPgtOpts(v,t.value);s.value=v}}});
function sheetCpcCase(x){const k=x.case||{},o=k.obj||[],D=[...new Set([...CPC_DEPTS,...(k.depts||[])])];
 openSheet(`The case · CPC ${cpcMon(x.d)}`,`<p class="subt" style="margin:0">No patient name, MR number, CNIC or photograph of the face anywhere (SOP 9.4).</p>
 <label class="f"><span class="req">Case title</span><input name="title" value="${esc(k.title||"")}" placeholder="e.g. A young adult with fever and breathlessness"><span class="h">Without the diagnosis if it is kept back until the CPC</span></label>
 <label class="f">Diagnosis <span class="h">optional; not put in the invitation</span><input name="dx" value="${esc(k.dx||"")}"></label>
 <div class="grid2"><label class="f">Admitted<input type="date" name="adm" value="${esc(k.adm||"")}"></label><label class="f">Discharged<input type="date" name="dis" value="${esc(k.dis||"")}"></label></div>
 <fieldset class="pfsec" style="min-width:0"><legend class="req">Why this case (at least one)</legend>${CPC_WHY.map(([v,l])=>`<label class="check2"><input type="checkbox" name="why" value="${v}" ${(k.why||[]).includes(v)?"checked":""}> ${esc(l)}</label>`).join("")}</fieldset>
 <fieldset class="pfsec" style="min-width:0;display:grid;gap:6px"><legend>Learning objectives (up to three)</legend>${[0,1,2].map(i=>`<input name="obj${i}" value="${esc(o[i]||"")}" aria-label="Objective ${i+1}">`).join("")}</fieldset>
 <fieldset class="pfsec" style="min-width:0"><legend>Departments involved <span class="h">they give brief points</span></legend><div class="cpc-depts">${D.map(d=>`<label class="check2"><input type="checkbox" name="dep" value="${esc(d)}" ${(k.depts||[]).includes(d)?"checked":""}> ${esc(d)}</label>`).join("")}</div><input name="depx" placeholder="Other departments, separated by commas" aria-label="Other departments"></fieldset>
 <label class="f"><span class="req">Is an inquiry, litigation or disciplinary case pending on it?</span><select name="pend">${opt(["","No","Yes"],k.pend||"")}</select></label>`,()=>{
  const er=s=>{document.getElementById("sheeterr").textContent=s;return false},title=fv("title"),why=[...document.querySelectorAll('#sheetform [name="why"]:checked')].map(i=>i.value);
  if(title.length<4)return er("Write the case title.");if(!why.length)return er("Tick why this case was chosen.");if(!fv("pend"))return er("Say whether any inquiry or proceedings are pending.");
  if(fv("adm")&&fv("dis")&&fv("dis")<fv("adm"))return er("The discharge date is before the admission date.");
  const depts=[...document.querySelectorAll('#sheetform [name="dep"]:checked')].map(i=>i.value).concat(fv("depx").split(",").map(s=>s.trim()).filter(Boolean));
  const was=!!(x.case&&x.case.title);x.case={title,dx:fv("dx"),adm:fv("adm"),dis:fv("dis"),why,obj:[0,1,2].map(i=>fv("obj"+i)).filter(Boolean),depts:[...new Set(depts)],pend:fv("pend")};
  if(x.st==="rostered"||x.st==="back"){x.st="proposed";delete x.rev}
  cpcLog(x,`${was?"Case changed":"Case sent"}: ${title}${x.case.pend==="Yes"?" (proceedings pending)":""}`);toast(x.st==="proposed"?"Saved: waiting for the committee":"Saved")},"Save")}
function sheetCpcRev(x,ok){const C=cpcCom(),pend=x.case&&x.case.pend==="Yes";
 if(ok&&pend)return toast("This case has proceedings pending: it cannot be approved (SOP 6.2)");
 openSheet(ok?"Approve the case":"Send the case back",`<p style="margin:0"><b>${esc(x.case&&x.case.title||"")}</b></p>
 <label class="f"><span class="req">Decided by</span><select name="who">${opt([["","Choose…"],...C.map(m=>[m.id,cpcMemName(m)+(m.chair?" (chair)":"")]),["__c","The CPC committee"]],(cpcChair()||{}).id||"")}</select></label>
 ${ok?`<label class="f">Moderator<select name="mod">${opt([["","Not named yet"],...C.map(m=>[m.id,cpcMemName(m)])],x.mod||"")}</select></label>`:""}
 <label class="f">${ok?'Note <span class="h">optional</span>':'<span class="req">What should change</span>'}<textarea name="note" rows="3"></textarea></label>`,()=>{
  const er=s=>{document.getElementById("sheeterr").textContent=s;return false},w=fv("who"),note=fv("note");if(!w)return er("Choose who decided.");if(!ok&&note.length<3)return er("Write what should change.");
  const who=w==="__c"?"The CPC committee":cpcMemName(cpcMem(w));x.rev={ok:!!ok,who,mid:w==="__c"?"":w,on:iso(TODAY),note,by:ME};
  if(ok){x.st="approved";if(fv("mod"))x.mod=fv("mod")}else x.st="back";cpcLog(x,`${ok?"Case approved":"Case sent back"} by ${who}${note?`: ${note}`:""}`);toast(ok?"Approved":"Sent back")},ok?"Approve":"Send back")}
function sheetCpcHeld(x){openSheet("Mark as presented",`<p style="margin:0">${esc(cpcName(cpcPgt(x)))} presented the CPC.</p><label class="f">Held on<input type="date" name="on" value="${esc(x.d<=iso(TODAY)?x.d:iso(TODAY))}"></label><label class="f">Note <span class="h">optional</span><input name="note"></label>`,()=>{
  x.held={on:fv("on")||x.d,note:fv("note"),by:ME,at:new Date().toISOString()};x.st="held";x.chk=x.chk||{};cpcLog(x,`Presented on ${fd(x.held.on)}`);toast("Marked as presented")},"Mark as presented")}
function sheetCpcOff(x){openSheet("Not held",`<label class="f"><span class="req">Why</span><select name="why">${opt(["","Postponed","PGT not available","Case not ready","Institute holiday or event","Other"],"")}</select></label><label class="f">Note <span class="h">optional</span><input name="note"></label>
 <p class="subt" style="margin:0">The PGT goes back on the list to be planned again. To move it to another date instead, use “Change”.</p>`,()=>{if(!fv("why")){document.getElementById("sheeterr").textContent="Choose why.";return false}
  x.off={why:[fv("why"),fv("note")].filter(Boolean).join(": "),on:iso(TODAY),by:ME,from:x.st};x.st="off";cpcLog(x,`Not held: ${x.off.why}`);toast("Saved")},"Save")}
/* committee and settings */
const cpcMemRow=m=>{const id=m.id||uid("CM"),other=!m.fid&&!!m.name;return`<div class="cpc-mrow" data-mid="${id}"><label class="check2" style="white-space:nowrap"><input type="radio" name="chair" value="${id}" ${m.chair?"checked":""}> Chair</label>
 <select data-mf aria-label="Faculty member">${cpcFacOpts(m.fid||"")}<option value="__other" ${other?"selected":""}>Someone not on the faculty list</option></select>
 <input data-mn placeholder="Name" value="${esc(m.name||"")}" aria-label="Name" ${other?"":"hidden"}><input data-mm placeholder="WhatsApp number" value="${esc(m.mobile||"")}" inputmode="tel" aria-label="WhatsApp number" ${other?"":"hidden"}>
 <button type="button" class="btn small" data-act="cpc-mrem" aria-label="Remove">Remove</button></div>`};
function sheetCpcSet(){const C=cpcCfg();
 openSheet("CPC committee and settings",`<fieldset class="pfsec" style="min-width:0;display:grid;gap:8px"><legend>CPC committee</legend><p class="subt" style="margin:0">The chair and members approve the cases; the moderator of each CPC is one of them.</p>
 <div id="cpc-mlist" style="display:grid;gap:8px">${(C.com||[]).map(cpcMemRow).join("")}</div><button type="button" class="btn small" data-act="cpc-madd" style="justify-self:start">Add a member</button></fieldset>
 <div class="grid2"><label class="f">Usual time<input type="time" name="time" value="${esc(C.time)}"></label><label class="f">Venue<input name="venue" value="${esc(C.venue)}"></label></div>
 <label class="f">Present at least<select name="before">${opt([["0","before completion"],["1","1 month before completion"],["2","2 months before completion"],["3","3 months before completion"]],String(C.before))}</select><span class="h">The roster places each PGT in their final year, before this date</span></label>`,()=>{
  const er=s=>{document.getElementById("sheeterr").textContent=s;return false},ch=(document.querySelector('#sheetform [name="chair"]:checked')||{}).value,com=[];
  for(const r of document.querySelectorAll("#cpc-mlist .cpc-mrow")){const f=r.querySelector("[data-mf]").value,n=r.querySelector("[data-mn]").value.trim(),mb=r.querySelector("[data-mm]").value.trim(),id=r.dataset.mid;
   if(f&&f!=="__other")com.push({id,fid:f,chair:ch===id});else if(f==="__other"&&n)com.push({id,name:n,mobile:mb,chair:ch===id});else if(f==="__other")return er("Write the name of the member who is not on the faculty list.")}
  if(new Set(com.filter(m=>m.fid).map(m=>m.fid)).size<com.filter(m=>m.fid).length)return er("The same person is listed twice.");
  if(com.length&&!com.some(m=>m.chair))com[0].chair=true;
  DB.settings.cpc={...C,com,time:fv("time")||C.time,venue:fv("venue")||C.venue,before:+fv("before")||0};log("CPC committee and settings changed","cpc");toast("Saved")})}
/* WhatsApp: the case request, the roster, invitations */
const cpcInvLine=x=>{const p=cpcPgt(x),f=cpcMentor(x),m=cpcMem(x.mod),C=cpcCfg();
 return[`Date: ${cpcLong(x.d)}, ${cpcTime(C.time)}`,`Venue: ${C.venue}`,x.case&&x.case.title?`Case: ${x.case.title}`:"",p?`Presented by: Dr. ${p.name} (${p.spec||"PGT"})`:"",f?`Mentor: ${facName(f)}`:"",x.lead?`Lead department: ${x.lead}`:"",m?`Moderator: ${cpcMemName(m)}`:"",x.case&&(x.case.depts||[]).length?`With: ${x.case.depts.join(", ")}`:""].filter(Boolean).join("\n")};
const CPC_MSG={
 inv:x=>`Dear {name},\nYou are invited to the Institute Clinicopathological Conference (CPC).\n${cpcInvLine(x)}\nAttendance is compulsory for PGTs, fellows and medical officers of clinical departments.\nDepartment of Medical Education and Training, RIC`,
 rem:x=>`Dear {name},\nReminder: the CPC is tomorrow.\n${cpcInvLine(x)}\nDepartment of Medical Education and Training, RIC`,
 today:x=>`Dear {name},\nThe CPC is today at ${cpcTime(cpcCfg().time)}, ${cpcCfg().venue}.\n${x.case&&x.case.title?`Case: ${x.case.title}\n`:""}Department of Medical Education and Training, RIC`};
const cpcRecP=(p,v)=>{const r=recPgt(p);r.vars={...r.vars,...v};return r},cpcRecF=(f,v)=>{const r=recFac(f);r.vars={...r.vars,...v};return r};
function cpcRecM(m,v){if(m.fid){const f=facById(m.fid);return f?cpcRecF(f,v):null}return{key:"cm:"+m.id,kind:"CPC committee",name:m.name,mobile:m.mobile||"",href:"cpc",sub:"CPC committee",vars:{name:m.name,first:m.name,pgtid:"",roll:"",specialty:"",programme:"",supervisor:"",year:"",...v}}}
function cpcDedupe(R){const seen=new Set();return R.filter(Boolean).filter(r=>{const k=waNum(r.mobile)||r.key;if(seen.has(k))return false;seen.add(k);return true})}
function cpcAsk(x){const p=cpcPgt(x),f=cpcMentor(x),by=fd(cpcAdd(x.d,-21));if(!p)return toast("Choose the PGT first");
 UI.msg.text=`Dear {name},\nDr. ${p.name} presents the CPC on ${cpcLong(x.d)}${f?`, with ${facName(f)} as mentor`:""}. Please choose the case together and send these to the DME&T office by ${by}:\n1. Case title (without the diagnosis if it is kept back)\n2. Admission and discharge dates (within the last 12 months)\n3. Why this case: went through 4 or more departments, a clear teaching point, a delay or complication, or a common condition\n4. Up to three learning objectives\n5. The departments involved\n6. Whether any inquiry or proceedings are pending on it\nNo patient name, MR number, CNIC or face photograph.\nDepartment of Medical Education and Training, RIC`;
 cpcLog(x,"Case asked for on WhatsApp");persist();msgSet(cpcDedupe([cpcRecP(p,{}),f?cpcRecF(f,{}):null]),"cpc")}
function cpcSendRoster(){const t=iso(TODAY),L=cpcAll().filter(x=>cpcLive(x)&&x.st!=="held"&&x.d>=t).sort((a,b)=>a.d<b.d?-1:1);if(!L.length)return toast("Nothing on the roster to send");
 const R=[];L.forEach(x=>{const p=cpcPgt(x),f=cpcMentor(x);if(p)R.push(cpcRecP(p,{cpcline:`You present the CPC on ${cpcLong(x.d)}.${f?` Your mentor is ${facName(f)}.`:""}`}));if(f&&p)R.push(cpcRecF(f,{cpcline:`You are the mentor of Dr. ${p.name}, who presents the CPC on ${cpcLong(x.d)}.`}))});
 UI.msg.text=`Dear {name},\nThe CPC roster has been made. {cpcline}\nThe PGT and mentor choose the case together and send it to the DME&T office at least three weeks before.\nDepartment of Medical Education and Training, RIC`;
 log("CPC roster sent on WhatsApp","cpc");persist();msgSet(cpcDedupe(R),"cpc")}
function sheetCpcInv(x){const C=cpcCom(),fac=(DB.faculty||[]).filter(f=>f.active!==false),pg=surPop().filter(p=>cpcCur(p).pk!=="rot"),kind0=x.d===cpcAdd(iso(TODAY),1)?"rem":x.d===iso(TODAY)?"today":"inv";
 openSheet("Invitations",`<fieldset class="pfsec" style="min-width:0"><legend>Send to</legend>
 <label class="check2"><input type="checkbox" name="g" value="pm" checked> The PGT presenting and the mentor</label>
 <label class="check2"><input type="checkbox" name="g" value="com" checked> CPC committee (${C.length})</label>
 <label class="check2"><input type="checkbox" name="g" value="fac"> All faculty (${fac.length})</label>
 <label class="check2"><input type="checkbox" name="g" value="pgt"> All PGTs at RIC (${pg.length}; not those on rotation)</label>
 <label class="f" style="margin-top:6px">Others <span class="h">one per line: name, WhatsApp number (heads of department, NSCC Samli)</span><textarea name="others" rows="3" placeholder="Dr. A Example, 03001234567"></textarea></label></fieldset>
 <label class="f">Message<select name="kind" id="cpc-kind">${opt([["inv","Invitation"],["rem","Reminder (the day before)"],["today","On the day"]],kind0)}</select></label>
 <label class="f"><textarea name="text" id="cpc-text" rows="11">${esc(CPC_MSG[kind0](x))}</textarea><span class="h">{name} becomes each person's name</span></label>`,()=>{
  const er=s=>{document.getElementById("sheeterr").textContent=s;return false},G=new Set([...document.querySelectorAll('#sheetform [name="g"]:checked')].map(i=>i.value)),R=[],p=cpcPgt(x),f=cpcMentor(x);
  if(G.has("pm")){if(p)R.push(cpcRecP(p,{}));if(f)R.push(cpcRecF(f,{}))}
  if(G.has("com"))C.forEach(m=>R.push(cpcRecM(m,{})));if(G.has("fac"))fac.forEach(f=>R.push(cpcRecF(f,{})));if(G.has("pgt"))pg.forEach(q=>R.push(cpcRecP(q,{})));
  fv("others").split(/\n+/).map(l=>l.trim()).filter(Boolean).forEach((l,i)=>{const m=l.match(/^(.*?)[,;\t]\s*([+\d][\d\s-]{8,})$/);if(m)R.push({key:"o:"+i,kind:"Invited",name:m[1].trim(),mobile:m[2].replace(/[\s-]/g,""),href:"cpcm-"+x.id,sub:"CPC",vars:{name:m[1].trim(),first:m[1].trim()}})});
  const L=cpcDedupe(R);if(!L.length)return er("Choose who to send it to.");const text=fv("text");if(text.length<10)return er("Write the message.");
  const kind=fv("kind");x.inv={at:new Date().toISOString(),by:ME,n:L.length,kind:{inv:"invitation",rem:"reminder",today:"on the day"}[kind]};cpcLog(x,`${x.inv.kind[0].toUpperCase()+x.inv.kind.slice(1)} sent to ${L.length} on WhatsApp`);
  UI.msg.text=text;setTimeout(()=>msgSet(L,"cpc"),0)},"Open on the WhatsApp page")}
document.addEventListener("change",e=>{if(e.target.id!=="cpc-kind")return;const x=cpcGet(route.id),t=document.getElementById("cpc-text");if(x&&t)t.value=CPC_MSG[e.target.value](x)});
/* invitation card: a picture to share in WhatsApp groups */
function cpcCard(x){const C=cpcCfg(),p=cpcPgt(x),f=cpcMentor(x),m=cpcMem(x.mod),W=1080,H=1350,cv=document.createElement("canvas");cv.width=W;cv.height=H;const g=cv.getContext("2d");
 const ric=document.querySelector('img[alt="RIC logo"]'),em=typeof DMET_IMG!=="undefined"?DMET_IMG:null;
 g.fillStyle="#fff";g.fillRect(0,0,W,H);g.fillStyle="#7a1f2b";g.fillRect(0,0,W,16);g.fillRect(0,H-16,W,16);
 const draw=(im,x0,y0,h)=>{try{if(im&&im.complete&&im.naturalWidth){const w=im.naturalWidth/im.naturalHeight*h;g.drawImage(im,x0==="r"?W-70-w:x0,y0,w,h)}}catch(e){}};draw(ric,70,60,130);draw(em,"r",56,140);
 const ctr=(t,y,font,col)=>{g.font=font;g.fillStyle=col||"#1b1b1b";g.textAlign="center";g.fillText(t,W/2,y)};
 const wrap=(t,y,font,col,lh,maxW)=>{g.font=font;const w=String(t).split(/\s+/),L=[];let s="";w.forEach(z=>{const n=s?s+" "+z:z;if(g.measureText(n).width>maxW&&s){L.push(s);s=z}else s=n});if(s)L.push(s);L.forEach((l,i)=>ctr(l,y+i*lh,font,col));return y+L.length*lh};
 ctr("Rawalpindi Institute of Cardiology",250,"600 34px Arial","#333");ctr("Department of Medical Education and Training",296,"28px Arial","#555");
 ctr("CLINICOPATHOLOGICAL CONFERENCE",400,"bold 50px Arial","#7a1f2b");ctr("You are invited",458,"italic 32px Georgia","#555");
 let y=560;if(x.case&&x.case.title)y=wrap(x.case.title,y,"bold 46px Georgia","#1b1b1b",58,W-200)+20;
 g.strokeStyle="#c9a227";g.lineWidth=3;g.beginPath();g.moveTo(240,y);g.lineTo(W-240,y);g.stroke();y+=70;
 ctr(cpcLong(x.d),y,"bold 40px Arial","#1b1b1b");y+=52;ctr(`${cpcTime(C.time)} · ${C.venue}`,y,"34px Arial","#333");y+=90;
 [[p?"Presented by":"",p?`Dr. ${p.name}${p.spec?` (${p.spec})`:""}`:""],[f?"Mentor":"",f?facName(f):""],[x.lead?"Lead department":"",x.lead||""],[m?"Moderator":"",m?cpcMemName(m):""]].filter(r=>r[0]).forEach(([l,v])=>{ctr(l,y,"26px Arial","#777");y=wrap(v,y+44,"bold 34px Arial","#1b1b1b",42,W-160)+28});
 if(x.case&&(x.case.depts||[]).length&&y<H-160)wrap("With "+x.case.depts.join(", "),y+10,"26px Arial","#555",34,W-200);
 ctr("Attendance is compulsory for PGTs, fellows and medical officers of clinical departments.",H-60,"22px Arial","#666");
 cv.toBlob(b=>{if(!b)return toast("Could not make the picture");const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=`CPC invitation ${x.d}.png`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)},"image/png");
 cpcLog(x,"Invitation card downloaded");persist()}

/* ---------- clicks ---------- */
document.addEventListener("click",e=>{const t=e.target.closest("[data-cpcf],[data-cpc],[data-act^='cpc-'],[data-cpck]");if(!t||!DB||document.body.classList.contains("public"))return;
 if(t.dataset.cpcf){UI.cpcF=t.dataset.cpcf;return render()}
 if(t.dataset.cpck)return;
 const a=t.dataset.act;if(!a&&t.dataset.cpc){if(e.target.closest("a"))return;e.preventDefault();return go("cpcm-"+t.dataset.cpc)}
 if(!a)return;e.preventDefault();e.stopImmediatePropagation();
 if(a==="cpc-print")return cpcPrint();
 if(isViewer())return;
 if(a==="cpc-madd"){const L=document.getElementById("cpc-mlist");if(L)L.insertAdjacentHTML("beforeend",cpcMemRow({}));return}
 if(a==="cpc-mrem"){const r=t.closest(".cpc-mrow");if(r)r.remove();return}
 if(a==="cpc-set")return sheetCpcSet();
 if(a==="cpc-add")return sheetCpcEdit(null);
 if(a==="cpc-send")return cpcSendRoster();
 if(a==="cpc-plan"){if(!verified().length)return toast("No PGTs yet");const r=cpcPlan();log(`CPC roster planned: ${r.n} placed${r.extra?`, ${r.extra} extra`:""}${r.miss.length?`, ${r.miss.length} could not be placed`:""}`,"cpc");persist();render();
  return toast(`${r.n} PGT${r.n===1?"":"s"} placed${r.extra?` (${r.extra} extra CPC${r.extra===1?"":"s"})`:""}${r.miss.length?`. ${r.miss.length} could not be placed before completion: add a CPC for them`:""}`)}
 const x=cpcGet(t.dataset.id);if(!x)return;
 if(a==="cpc-edit")return sheetCpcEdit(x);if(a==="cpc-case")return sheetCpcCase(x);if(a==="cpc-ask")return cpcAsk(x);
 if(a==="cpc-rev")return sheetCpcRev(x,t.dataset.ok==="1");if(a==="cpc-inv")return sheetCpcInv(x);if(a==="cpc-card")return cpcCard(x);
 if(a==="cpc-held")return sheetCpcHeld(x);if(a==="cpc-off")return sheetCpcOff(x);
 if(a==="cpc-unheld"){x.st=x.case&&x.rev&&x.rev.ok?"approved":x.case?"proposed":"rostered";delete x.held;cpcLog(x,"Marked as not presented");persist();return render()}
 if(a==="cpc-reopen"){if(cpcAll().some(y=>y!==x&&y.pid===x.pid&&cpcLive(y)))return toast("This PGT is already on the roster again");x.st=(x.off&&x.off.from)||"rostered";delete x.off;cpcLog(x,"Put back on the roster");persist();return render()}
 if(a==="cpc-del"){if(!RM_ARM(t,"Tap again to remove it from the roster"))return;DB.cpc=cpcAll().filter(y=>y!==x);log(`CPC ${cpcMon(x.d)} removed from the roster (${cpcName(cpcPgt(x))})`,"cpc");persist();toast("Removed");return go("cpc")}},true);
document.addEventListener("change",e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.cpck||isViewer())return;const x=cpcGet(route.id);if(!x)return;x.chk=x.chk||{};
 const l=(CPC_CHK.find(c=>c[0]===t.dataset.cpck)||[])[2]||"";if(t.checked)x.chk[t.dataset.cpck]=iso(TODAY);else delete x.chk[t.dataset.cpck];cpcLog(x,`${t.checked?"Done":"Not done"}: ${l}`);persist();render()});
document.addEventListener("change",e=>{const s=e.target.closest&&e.target.closest("[data-mf]");if(!s)return;const r=s.closest(".cpc-mrow"),o=s.value==="__other";r.querySelector("[data-mn]").hidden=!o;r.querySelector("[data-mm]").hidden=!o;if(o)r.querySelector("[data-mn]").focus()});

/* ---------- PGT profile ---------- */
function cpcPgtHtml(p){const L=cpcAll().filter(x=>x.pid===p.id).sort((a,b)=>a.d<b.d?-1:1),c=cpcCur(p),t=iso(TODAY);
 const fy=c.comp&&c.active?cpcFrom(p):null;if(!L.length&&!(c.active&&c.comp&&c.comp>t&&fy&&fy<=cpcAdd(t,90)))return"";
 const done=L.find(x=>x.st==="held"),on=L.find(x=>cpcLive(x)&&x.st!=="held");
 const line=x=>{const f=cpcMentor(x);return`<li><a href="#cpcm-${x.id}">${fd(x.d)}</a> · <span class="pill ${cpcSt(x)[1]}">${cpcSt(x)[0]}</span>${x.case&&x.case.title?` · ${esc(x.case.title)}`:""}${f?` <span class="subt">· mentor ${esc(facName(f))}</span>`:""}</li>`};
 const head=done?`<p style="margin:0" id="pgt-cpc-st"><b class="d-ok">Presented</b> on ${fd(done.held&&done.held.on||done.d)}${done.case&&done.case.title?`: ${esc(done.case.title)}`:""}.</p>`
  :on?`<p style="margin:0" id="pgt-cpc-st">Scheduled for <b>${cpcLong(on.d)}</b>${on.d<t?' <span class="d-red">(date passed; not marked as presented)</span>':""}.</p>`
  :`<p style="margin:0" id="pgt-cpc-st"><span class="d-amber">Not on the CPC roster yet.</span> Final year from ${fd(fy)}; present by ${fd(cpcDue(p))}.</p>`;
 return`<div class="panel" id="pgt-cpc" style="display:grid;gap:6px"><h3 style="margin:0">CPC</h3>${head}${L.length?`<ul class="cm" style="margin:0">${L.map(line).join("")}</ul>`:""}</div>`}
{const _v=vPgt;vPgt=function(){const h=_v.apply(this,arguments),p=DB.pgts.find(x=>x.id===route.id);if(!p||h.includes('id="pgt-cpc"'))return h;let s="";try{s=cpcPgtHtml(p)}catch(e){}if(!s)return h;
 const k='<div class="panel"><h3>Personal</h3>';return h.includes(k)?h.replace(k,s+k):h+s}}
{const _g=pgtGlance;pgtGlance=function(p){const h=_g.apply(this,arguments);if(!h||!p)return h;const L=cpcAll().filter(x=>x.pid===p.id),done=L.find(x=>x.st==="held"),on=L.find(x=>cpcLive(x)&&x.st!=="held"),c=cpcCur(p);
 if(!done&&!on&&!(c.active&&c.comp&&c.comp>iso(TODAY)&&cpcFrom(p)<=iso(TODAY)))return h;
 const tile=`<button type="button" class="gl-t" data-glsec="CPC"><span class="gl-l">CPC</span><span class="gl-v">${done?"Presented":on?fd(on.d):"Not scheduled"}</span><span class="gl-s">${done?fd(done.held&&done.held.on||done.d):on?esc(cpcSt(on)[0]):`Present by ${fd(cpcDue(p))}`}</span></button>`;
 return h.replace(/<\/div>$/,tile+"</div>")}}

/* ---------- dashboard: needs attention ---------- */
{const _e=extraAttn;extraAttn=function(){const o=_e();try{const t=iso(TODAY),L=cpcAll().filter(x=>cpcLive(x)&&x.st!=="held"),nm=a=>a.slice(0,3).map(x=>`${fd(x.d)} ${cpcName(cpcPgt(x))}`).join(", ");
 const noCase=L.filter(x=>x.d>=t&&!["approved"].includes(x.st)&&cpcDays(x.d)<=21),noInv=L.filter(x=>x.d>=t&&x.st==="approved"&&!x.inv&&cpcDays(x.d)<=7),past=L.filter(x=>x.d<t),late=cpcMissing().filter(o=>o.late);
 if(noCase.length)o.push([noCase.length,"pend",`CPC${noCase.length>1?"s":""} within 3 weeks without an approved case`,nm(noCase),"cpc"]);
 if(noInv.length)o.push([noInv.length,"pend",`CPC invitation${noInv.length>1?"s":""} to send`,nm(noInv),"cpc"]);
 if(past.length)o.push([past.length,"pause",`CPC${past.length>1?"s":""} not marked as presented`,nm(past),"cpc"]);
 if(late.length)o.push([late.length,"pause",`PGT${late.length>1?"s":""} completing before a CPC can be given`,late.slice(0,3).map(z=>cpcName(z.p)).join(", "),"cpc"])}catch(e){}return o}}

/* ---------- menu ---------- */
{const i=NAVG.findIndex(n=>n[1]==="cpc");const e=i>=0?NAVG.splice(i,1)[0]:null;const at=NAVG.findIndex(n=>n[1]==="orientation"),ex=NAVG.findIndex(n=>n[1]==="expol"),j=at>=0?at:ex;
 const item=[j>=0?NAVG[j][0]:"Teaching and assessment","cpc",e?e[2]:"CPC roster"];if(j>=0)NAVG.splice(j+1,0,item);else NAVG.push(item)}
if(typeof NAV_ICON==="object"&&NAV_ICON&&typeof _ic==="function")NAV_ICON.cpc=_ic('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><circle cx="12" cy="14.5" r="2.2"/><path d="M8.8 18.6a3.6 3.6 0 0 1 6.4 0"/>');
if(typeof HC_LIST==="object"&&HC_LIST)HC_LIST.cpc="vCpc";
if(typeof VIEW_ACTS!=="undefined")VIEW_ACTS.add("cpc-print");

if(!document.getElementById("p106-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p106-css">
.cpc-tag{display:inline-block;font-size:11.5px;padding:0 6px;border-radius:999px;background:var(--soft,#f2eee9);color:var(--ink2,#555);border:1px solid var(--line)}
.cpc-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:12px}
.cpc-steps{list-style:none;margin:0 0 12px;padding:0;display:flex;gap:6px;flex-wrap:wrap}
.cpc-steps li{display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid var(--line);font-size:13px;color:var(--ink2,#555)}
.cpc-steps li span{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--line);font-size:11.5px;font-weight:700}
.cpc-steps li.dn{border-color:var(--ok);color:var(--ink)}.cpc-steps li.dn span{background:var(--ok);color:#fff}
.cpc-dl{display:grid;grid-template-columns:minmax(0,190px) minmax(0,1fr);gap:6px 14px;margin:0}.cpc-dl dt{color:var(--ink2,#666);font-size:13px}.cpc-dl dd{margin:0}
@media(max-width:600px){.cpc-dl{grid-template-columns:minmax(0,1fr)}.cpc-dl dd{margin-bottom:6px}}
.cpc-chk{list-style:none;margin:0;padding:0;display:grid;gap:6px}.cpc-chk li{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid var(--line)}
.cpc-chk li.dn label{color:var(--ink2,#666)}.cpc-chk li.late label{color:var(--bad)}
.cpc-mrow{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px;align-items:center}.cpc-mrow input[data-mn],.cpc-mrow input[data-mm]{grid-column:1/-1}
.cpc-depts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:2px 10px}
</style>`);
