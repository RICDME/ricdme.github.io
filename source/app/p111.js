/* =====================================================================
   P111 · FORM BUILDER (every question form, one way)
   One editor for every form made of questions: workshop registration,
   feedback and proposal (#rgedit- #fbedit- #pfedit-), training feedback
   (#tfedit-) and supervisors' feedback (#sfedit-). The views keep their
   heading and save buttons; the questions part is drawn here (feBody):
   - sections as blocks: title, description (saved as q.secD on the first
     question of the section), move up/down, delete, "Add question here",
     "Add section below"; an outline to jump between sections;
   - question cards that fold to one line (UI.fd.op, open by default for
     short forms), Expand all / Collapse all, move, duplicate, delete,
     "Section" select to move a question to another section;
   - question types: the old ones plus Yes / No (mc Yes, No), Email,
     Mobile number, CNIC (short with q.fmt), Rating grid (consecutive scale
     questions with the same q.grid; title q.gridT; drawn as one table);
     letter limit q.maxc, number limits q.lo / q.hi;
   - "Copy questions from…" another form or a standard set (fe-copy).
   Answers keep their keys and shapes, so results, exports and the database
   functions are unchanged. The form engine (formHtml, formRead, qCtrl) is
   extended here, so the public forms show the same. No SQL.
   ===================================================================== */
const FE_ROUTES=new Set(["fbedit","pfedit","rgedit","tfedit","sfedit","xqedit"]);
const FE_TYPES=[["short","Short answer"],["para","Paragraph"],["mc","Multiple choice"],["cb","Checkboxes"],["dd","Dropdown"],["yn","Yes / No"],["scale","Rating scale"],["grid","Rating grid (several statements, one scale)"],
 ["num","Number"],["date","Date"],["time","Time"],["email","Email address"],["mobile","Mobile number"],["cnic","CNIC"],["list","List, one per line"]];
const FE_PB=[["sched","Programme schedule (sessions with times)"],["roster","Faculty table"],["items","Items to procure, with costs"]];
const FE_FMT={email:"Email address",mobile:"Mobile number",cnic:"CNIC"};
const feIsYN=q=>q.type==="mc"&&!q.other&&(q.opts||[]).length===2&&q.opts[0]==="Yes"&&q.opts[1]==="No";
function feTypeOf(q){if(q.grid)return"grid";if(q.type==="short"&&FE_FMT[q.fmt])return q.fmt;if(feIsYN(q))return"yn";return q.type}
const feTypeLbl=q=>{const t=feTypeOf(q);return([...FE_TYPES,...FE_PB].find(x=>x[0]===t)||[t,t])[1]};
function feSetType(q,v){delete q.fmt;delete q.maxc;delete q.lo;delete q.hi;
 if(v==="yn"){q.type="mc";q.opts=["Yes","No"];q.other=false;return}
 if(FE_FMT[v]){q.type="short";q.fmt=v;q.opts=[];return}
 if(v==="grid"){q.type="scale";q.grid=uid("g");if(!(+q.max>+q.min)){q.min=1;q.max=5}return}
 q.type=v;if(CHOICE.has(v)&&(!(q.opts||[]).length||feIsYN(q)&&v!=="mc"))q.opts=feIsYN(q)?["Yes","No"]:["Option 1","Option 2"];
 if(v==="scale"&&!(+q.max>+q.min)){q.min=1;q.max=5}}
const feEscNl=s=>esc(s||"").replace(/\n/g,"<br>");

/* ---------- the form engine: section descriptions, rating grids, answer checks ---------- */
function feGridHtml(rows,vals,prefix,dis){const q=rows[0],d=dis?"disabled":"",n=[];for(let i=+q.min;i<=+q.max;i++)n.push(i);
 const sh=(q.show||[]).length?` data-show="${esc(JSON.stringify(q.show.map(c=>({n:prefix+c.k,v:c.v}))))}"`:"";
 return`<div class="q qrgrid"${sh} ${condMet(q,vals)?"":"hidden"}>${q.gridT?`<div class="qt"><span>${esc(q.gridT)}</span></div>`:""}${q.d?`<p class="qd">${esc(q.d)}</p>`:""}
 ${q.minL||q.maxL?`<p class="subt qg-key">${q.minL?`${q.min} = ${esc(q.minL)}`:""}${q.minL&&q.maxL?" · ":""}${q.maxL?`${q.max} = ${esc(q.maxL)}`:""}</p>`:""}
 <div class="qg-wrap"><table class="qgt" style="--n:${n.length}"><thead><tr><th><span class="sr-only">Statement</span></th>${n.map(i=>`<th>${i}</th>`).join("")}</tr></thead><tbody>
 ${rows.map(r=>`<tr><th scope="row"><span class="${r.req?"req":""}">${esc(r.t)}</span></th>${n.map(i=>`<td><label class="qg-c"><input type="radio" name="${prefix+r.k}" value="${i}" ${+vals[r.k]===i&&!qEmpty(vals[r.k])?"checked":""} ${d} aria-label="${esc(r.t)}: ${i}"><span class="qg-n">${i}</span></label></td>`).join("")}</tr>`).join("")}
 </tbody></table></div></div>`}
{const _f=formHtml;formHtml=function(qs,vals,prefix,dis){qs=qs||[];vals=vals||{};if(!qs.some(q=>q.secD||q.grid))return _f(qs,vals,prefix,dis);
 let h="",sec=null,open=false;
 for(let i=0;i<qs.length;i++){const q=qs[i];
  if(q.section!==sec){if(open)h+="</fieldset>";h+=`<fieldset class="pfsec">${q.section?`<legend>${esc(q.section)}</legend>`:""}${q.secD?`<p class="secd">${feEscNl(q.secD)}</p>`:""}`;open=true;sec=q.section}
  if(q.grid&&q.type==="scale"){const rows=[q];while(i+1<qs.length&&qs[i+1].grid===q.grid&&qs[i+1].section===sec&&qs[i+1].type==="scale")rows.push(qs[++i]);h+=feGridHtml(rows,vals,prefix,dis);continue}
  const sh=(q.show||[]).length?` data-show="${esc(JSON.stringify(q.show.map(c=>({n:prefix+c.k,v:c.v}))))}"`:"";
  h+=`<div class="q"${sh} ${condMet(q,vals)?"":"hidden"}><div class="qt"><span class="${q.req?"req":""}">${esc(q.t)}</span></div>${q.d?`<p class="qd">${esc(q.d)}</p>`:""}${qCtrl(q,vals[q.k],prefix+q.k,dis)}</div>`}
 return h+(open?"</fieldset>":"")}}
{const _c=qCtrl;qCtrl=function(q,v,name,dis){let h=_c(q,v,name,dis);
 if(q.type==="short"&&FE_FMT[q.fmt]){const a={email:'type="email" inputmode="email" autocomplete="email" placeholder="name@example.com"',mobile:'type="tel" inputmode="tel" autocomplete="tel" placeholder="03xx-xxxxxxx"',cnic:'inputmode="numeric" placeholder="xxxxx-xxxxxxx-x"'}[q.fmt];
  h=h.replace(`<input name="${name}"`,`<input ${a} name="${name}"`)}
 if((q.type==="short"||q.type==="para")&&+q.maxc>0)h=h.replace(/^<(input|textarea) /,`<$1 maxlength="${+q.maxc}" `);
 if(q.type==="num"){const lo=q.lo!=null&&q.lo!==""?` min="${+q.lo}"`:"",hi=q.hi!=null&&q.hi!==""?` max="${+q.hi}"`:"";if(lo||hi)h=h.replace('type="number"',`type="number"${lo}${hi}`)}
 return h}}
function feBad(q,v){if(qEmpty(v))return"";const s=String(v).trim();
 if(q.type==="short"&&q.fmt==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return`${q.t}: enter a valid email address`;
 if(q.type==="short"&&q.fmt==="mobile"&&!/^03\d{9}$/.test(s.replace(/[\s-]/g,"")))return`${q.t}: enter an 11-digit mobile number starting with 03`;
 if(q.type==="short"&&q.fmt==="cnic"&&!/^\d{13}$/.test(s.replace(/[\s-]/g,"")))return`${q.t}: enter the 13-digit CNIC`;
 if((q.type==="short"||q.type==="para")&&+q.maxc>0&&s.length>+q.maxc)return`${q.t}: ${+q.maxc} letters at most`;
 if(q.type==="num"){if(q.lo!=null&&q.lo!==""&&+v<+q.lo)return`${q.t}: ${+q.lo} or more`;if(q.hi!=null&&q.hi!==""&&+v>+q.hi)return`${q.t}: ${+q.hi} or less`}
 return""}
{const _r=formRead;formRead=function(root,qs,prefix){const o=_r(root,qs,prefix);(qs||[]).forEach(q=>{if(!condMet(q,o.vals))return;const m=feBad(q,o.vals[q.k]);if(m)o.missing.push({t:m})});return o}}

/* ---------- the editor's model: sections in order, questions grouped under them ---------- */
function feSecs(){const fd=UI.fd;if(!fd)return[];if(fd._qs!==fd.qs||!fd.secs){fd._qs=fd.qs;fd.secs=[];fd.op=null}
 fd.qs.forEach(q=>{const s=q.section||"",x=fd.secs.find(z=>z.t===s);if(!x)fd.secs.push({t:s,d:q.secD||""});else if(!x.d&&q.secD&&!x.seen)x.d=q.secD});fd.secs.forEach(x=>x.seen=1);
 if(!fd.secs.length)fd.secs.push({t:"",d:"",seen:1});return fd.secs}
function feNorm(){const S=feSecs(),qs=UI.fd.qs,out=[],done=new Set();
 S.forEach(s=>{qs.forEach(q=>{if((q.section||"")!==s.t||done.has(q))return;if(q.grid){qs.forEach(r=>{if(r.grid===q.grid&&!done.has(r)){r.section=q.section;out.push(r);done.add(r)}})}else{out.push(q);done.add(q)}})});
 qs.forEach(q=>{if(!done.has(q))out.push(q)});qs.splice(0,qs.length,...out);UI.fd._qs=qs}
/* units: one question, or the rows of one rating grid */
function feUnits(){feNorm();const qs=UI.fd.qs,U=[];for(let i=0;i<qs.length;i++){const q=qs[i];if(q.grid){const rows=[q];while(i+1<qs.length&&qs[i+1].grid===q.grid)rows.push(qs[++i]);U.push({i:qs.indexOf(q),rows,q})}else U.push({i,rows:[q],q})}return U}
function feOpen(k){const fd=UI.fd;if(!fd.op)fd.op={def:fd.qs.length<=12,k:{}};return k in fd.op.k?fd.op.k[k]:fd.op.def}
function feSetOpen(k,v){feOpen(k);UI.fd.op.k[k]=v}
const feKind=()=>UI.fd&&UI.fd.kind;

/* ---------- drawing the editor ---------- */
function feBody(){const S=feSecs(),U=feUnits(),nq=UI.fd.qs.length;let num=0;
 const bySec=S.map((s,si)=>({s,si,U:U.filter(u=>(u.q.section||"")===s.t)}));
 const card=u=>{const a=num+1;num+=u.rows.length;return feCard(u,u.rows.length>1?`${a}–${num}`:String(a))};
 return`<div class="fe-bar" id="fe-bar"><button class="btn primary" data-act="fe-add">Add question</button><button class="btn" data-act="fe-sadd">Add section</button><button class="btn" data-act="fe-copy">Copy questions from…</button>
  <span class="subt" style="flex:1 1 auto">${nq} question${nq===1?"":"s"} in ${S.length} section${S.length===1?"":"s"}</span><button class="btn link" data-act="fe-all">Expand all</button><button class="btn link" data-act="fe-none">Collapse all</button></div>
 ${S.length>1?`<nav class="fe-outline" aria-label="Sections">${bySec.map(({s,si,U})=>`<button class="chip" data-act="fe-jump" data-si="${si}">${esc(s.t||"No heading")} <span class="subt">${U.reduce((n,u)=>n+u.rows.length,0)}</span></button>`).join("")}</nav>`:""}
 <div id="fe-secs-list">${bySec.map(({s,si,U})=>`<section class="fe-sec" data-si="${si}" id="fe-s-${si}">
  <div class="fe-sh"><div class="fe-shtop"><span class="fe-sn">Section ${si+1} of ${S.length}</span><span class="qc-btns"><button class="btn link" data-act="fe-sup" data-si="${si}" ${si?"":"disabled"} aria-label="Move section up">↑</button><button class="btn link" data-act="fe-sdown" data-si="${si}" ${si<S.length-1?"":"disabled"} aria-label="Move section down">↓</button>${S.length>1?`<button class="btn link" data-act="fe-sdel" data-si="${si}">Delete section</button>`:""}</span></div>
   <input data-sf="t" value="${esc(s.t)}" placeholder="Section title${S.length>1?"":" (optional)"}" aria-label="Section ${si+1} title">
   <textarea data-sf="d" rows="${s.d?2:1}" placeholder="Description (optional): shown under the section title" aria-label="Section ${si+1} description">${esc(s.d)}</textarea></div>
  <div class="qcards">${U.map(card).join("")||`<p class="subt" style="margin:0">No questions in this section yet.</p>`}</div>
  <div class="fe-srow"><button class="btn small" data-act="fe-add" data-si="${si}">Add question here</button><button class="btn small" data-act="fe-sadd" data-si="${si}">Add section below</button></div></section>`).join("")}</div>`}
function feCard(u,no){const q=u.q,i=u.i,S=feSecs(),qs=UI.fd.qs,grid=u.rows.length>1||!!q.grid,open=feOpen(q.k),t=feTypeOf(q),pf=feKind()==="pf";
 const title=grid?(q.gridT||u.rows.map(r=>r.t).filter(Boolean).slice(0,2).join(" · ")||"Rating grid"):(q.t||"Untitled question");
 const meta=[feTypeLbl(q)+(grid?` · ${u.rows.length} statements`:""),q.req?"Required":"",(q.show||[]).length?"Shown only for some answers":"",q.map?"Used by the app":""].filter(Boolean).join(" · ");
 const ui=qs.indexOf(u.rows[u.rows.length-1]),last=ui>=qs.length-1;
 const hd=`<div class="fe-hd"><span class="code">${no}</span><button type="button" class="fe-tt" data-act="fe-open" data-k="${esc(q.k)}" aria-expanded="${open}"><span class="fe-ttx">${esc(title)}</span><span class="subt">${esc(meta)}</span></button>
  <span class="qc-btns"><button class="btn link" data-act="fe-up" data-i="${i}" ${i?"":"disabled"} aria-label="Move up">↑</button><button class="btn link" data-act="fe-down" data-i="${i}" ${last?"disabled":""} aria-label="Move down">↓</button><button class="btn link" data-act="fe-dup" data-i="${i}">Duplicate</button>${q.map?"":`<button class="btn link" data-act="fe-del" data-i="${i}">Delete</button>`}</span></div>`;
 if(!open)return`<div class="qcard fe-card fe-closed" data-qi="${i}" data-qk="${esc(q.k)}"${grid?` data-grid="${esc(q.grid)}"`:""}>${hd}</div>`;
 const types=[...FE_TYPES,...(pf||PB_KINDS.has(q.type)?FE_PB:[])];
 const typeSel=`<select data-qf="ftype" ${q.map?"disabled":""} aria-label="Question type">${types.map(([v,l])=>`<option value="${v}" ${v===t?"selected":""}>${esc(l)}</option>`).join("")}</select>`;
 const ch=CHOICE.has(q.type)&&t!=="yn";
 const scale=q.type==="scale"?`<div class="formgrid4"><label class="f">From<select data-qf="min">${opt(["0","1"],String(q.min))}</select></label><label class="f">To<select data-qf="max">${opt(["2","3","4","5","6","7","8","9","10"],String(q.max))}</select></label><label class="f">Label for lowest<input data-qf="minL" value="${esc(q.minL)}" placeholder="e.g. Poor"></label><label class="f">Label for highest<input data-qf="maxL" value="${esc(q.maxL)}" placeholder="e.g. Excellent"></label></div>`:"";
 const body=grid?`<label class="f">Title of the grid <span class="h">optional, shown above the table</span><input data-qf="gt" value="${esc(q.gridT||"")}" placeholder="e.g. Rate the following"></label>
   <div class="fe-row"><label class="f">Statements, one per line <span class="h">each is rated on the same scale</span><textarea data-qf="rows" rows="${Math.min(10,Math.max(3,u.rows.length+1))}">${esc(u.rows.map(r=>r.t).join("\n"))}</textarea></label><label class="f">Type${typeSel}</label></div>`
  :`<div class="fe-row"><label class="f">Question<input data-qf="t" value="${esc(q.t)}" placeholder="Question" aria-label="Question ${no}"></label><label class="f">Type${typeSel}</label></div>`;
 const extra=t==="list"?`<label class="check2"><input type="checkbox" data-qf="sugg" ${(q.opts||[]).includes("@faculty")?"checked":""}> Suggest faculty names while typing</label>`:t==="short"||t==="para"?`<div class="fe-row2">${t==="short"?`<label class="check2"><input type="checkbox" data-qf="sugg" ${(q.opts||[]).includes("@faculty")?"checked":""}> Suggest faculty names while typing</label>`:""}<label class="f inline">Longest answer<input type="number" min="0" data-qf="maxc" value="${esc(q.maxc??"")}" placeholder="no limit" style="width:110px"> letters</label></div>`
  :t==="num"?`<div class="fe-row2"><label class="f inline">Lowest<input type="number" data-qf="lo" value="${esc(q.lo??"")}" style="width:110px"></label><label class="f inline">Highest<input type="number" data-qf="hi" value="${esc(q.hi??"")}" style="width:110px"></label></div>`
  :FE_FMT[t]?`<p class="subt" style="margin:0">${t==="email"?"Checked as an email address.":t==="mobile"?"Checked as an 11-digit mobile number starting with 03.":"Checked as a 13-digit CNIC."}</p>`:t==="yn"?`<p class="subt" style="margin:0">Answers: Yes or No.</p>`:"";
 return`<div class="qcard fe-card" data-qi="${i}" data-qk="${esc(q.k)}"${grid?` data-grid="${esc(q.grid)}"`:""}>${hd}<div class="fe-body">
  ${body}<input data-qf="d" value="${esc(q.d)}" placeholder="Description or help text (optional)" aria-label="Description">
  ${ch?`<label class="f"><span class="h">Options, one per line. ${Object.entries(OPT_TOKENS).map(([k,v])=>`<code>${k}</code> = ${v[0].toLowerCase()}`).join(", ")}.</span><textarea data-qf="opts" rows="${Math.min(8,Math.max(3,(q.opts||[]).length+1))}">${esc((q.opts||[]).join("\n"))}</textarea></label>
   <label class="check2"><input type="checkbox" data-qf="other" ${q.other?"checked":""}> Add an “Other” option with a text box</label>`:""}
  ${scale}${extra}${q.map?"":condHtml(q,i)}
  <div class="qc-foot"><label class="f inline">Section<select data-qf="sec" aria-label="Section">${S.map((s,si)=>`<option value="${si}" ${(q.section||"")===s.t?"selected":""}>${esc(s.t||"No heading")}</option>`).join("")}</select></label>
   <label class="check2"><input type="checkbox" data-qf="req" ${q.req?"checked":""}> Required${(q.show||[]).length?" when shown":""}${grid?" (every statement)":""}</label>${q.map?'<span class="pill p-rot">Used by the app</span>':""}</div></div></div>`}

/* ---------- reading the editor (replaces the p10 version: same inputs, by question key) ---------- */
function readFormDraft(){if(!UI.fd)return;const qs=UI.fd.qs,S=feSecs();
 document.querySelectorAll(".fe-sec[data-si]").forEach(el=>{const s=S[+el.dataset.si];if(!s)return;const t=el.querySelector('[data-sf="t"]'),d=el.querySelector('[data-sf="d"]');
  if(t){const nt=t.value.trim();if(nt!==s.t){qs.forEach(q=>{if((q.section||"")===s.t)q.section=nt});s.t=nt}}if(d)s.d=d.value});
 document.querySelectorAll(".qcard[data-qk]").forEach(c=>{const g=f=>c.querySelector(`[data-qf="${f}"]`);if(!g("ftype")&&!g("t")&&!g("rows"))return;
  let q=qs.find(x=>x.k===c.dataset.qk);if(!q)return;const gid=c.dataset.grid||q.grid;let rows=gid?qs.filter(x=>x.grid===gid):[q];
  if(g("rows")){const L=g("rows").value.split("\n").map(s=>s.trim()).filter(Boolean);
   L.forEach((t,j)=>{if(rows[j])rows[j].t=t;else{const n={...JSON.parse(JSON.stringify(q)),k:uid("q"),t,map:0};delete n.gridT;delete n.secD;qs.splice(qs.indexOf(rows[rows.length-1])+1,0,n);rows.push(n)}});
   if(L.length&&rows.length>L.length){const gone=rows.slice(L.length);gone.forEach(r=>{qs.splice(qs.indexOf(r),1);qs.forEach(x=>{if(x.show){x.show=x.show.filter(c2=>c2.k!==r.k);if(!x.show.length)delete x.show}})});rows=rows.slice(0,L.length)}
   q=rows[0];if(g("gt"))q.gridT=g("gt").value.trim()}
  else if(g("t"))q.t=g("t").value;
  if(g("d"))q.d=g("d").value;
  if(g("opts"))q.opts=g("opts").value.split("\n").map(s=>s.trim()).filter(Boolean);if(g("other"))q.other=g("other").checked;
  if(g("min")){q.min=+g("min").value;q.max=+g("max").value;q.minL=g("minL").value;q.maxL=g("maxL").value}
  if(g("sugg"))q.opts=g("sugg").checked?["@faculty"]:[];
  const nv=(el)=>el&&el.value!==""?+el.value:undefined;if(g("maxc")){const v=nv(g("maxc"));if(v>0)q.maxc=v;else delete q.maxc}
  if(g("lo")){const v=nv(g("lo"));if(v!=null)q.lo=v;else delete q.lo}if(g("hi")){const v=nv(g("hi"));if(v!=null)q.hi=v;else delete q.hi}
  if(g("req"))q.req=g("req").checked;
  if(g("sec")){const s=S[+g("sec").value];if(s)q.section=s.t}
  const cs=[...c.querySelectorAll(".qcond")];if(cs.length||q.show)q.show=cs.map((el,j)=>{const k=el.querySelector('[data-qf="ck"]').value,old=(q.show||[])[j];const v=[...el.querySelectorAll('[data-qf="cv"]:checked')].map(x=>x.value);return{k,v:old&&old.k!==k?[]:v}});
  if(q.show&&!q.show.length&&!cs.length)delete q.show;
  rows.slice(1).forEach(r=>{["d","min","max","minL","maxL","req","section"].forEach(f=>r[f]=q[f]);if(q.show)r.show=JSON.parse(JSON.stringify(q.show));else delete r.show;delete r.gridT;delete r.secD});
  const ft=g("ftype");if(ft&&!q.map&&ft.value!==feTypeOf(q)){const v=ft.value;
   if(rows.length>1||q.grid){if(v!=="grid"){rows.forEach(r=>{delete r.grid;delete r.gridT;feSetType(r,v)})}}
   else feSetType(q,v);feSetOpen(q.k,true)}})}

/* the regDesc box on the workshop registration editor */
function feKeep(){const e=document.getElementById("fe-desc");if(e&&["rgedit","fbedit","pfedit"].includes(route.v)){const w=DB.workshops.find(x=>x.id===route.id);if(w)w.regDesc=e.value}}
/* before saving: order, section descriptions on the first question, grid titles on the first row */
function feFinish(){readFormDraft();const S=feSecs(),qs=UI.fd.qs;
 for(let j=S.length-1;j>=0;j--)if(!qs.some(q=>(q.section||"")===S[j].t)&&S.length>1)S.splice(j,1);
 feNorm();const first=new Set();qs.forEach(q=>{const s=q.section||"";if(!first.has(s)){first.add(s);const x=S.find(z=>z.t===s);if(x&&x.d.trim())q.secD=x.d.trim();else delete q.secD}else delete q.secD});
 const g1=new Set();qs.forEach(q=>{if(!q.grid){delete q.gridT;return}if(g1.has(q.grid))delete q.gridT;else{g1.add(q.grid);if(!q.gridT)delete q.gridT}});
 qs.forEach(q=>{if(q.grid&&qs.filter(x=>x.grid===q.grid).length<1)delete q.grid})}

/* ---------- copy questions from another form or a standard set ---------- */
function feSources(){const k=feKind(),L=[];const std=[["std:fb","Standard workshop feedback",()=>defFbQ()],["std:rg","Standard workshop registration",()=>defRgQ()],["std:pf","Standard workshop proposal",()=>defPfQ()],
  ["std:tfd","Standard training feedback (detailed)",()=>tfDetQ()],["std:tfs","Standard training feedback (short)",()=>tfShortQ()],["std:sfd","Standard supervisors' feedback (detailed)",()=>sfDetQ()],["std:sfs","Standard supervisors' feedback (short)",()=>sfShortQ()]];
 std.forEach(([id,l,f])=>{if(typeof f==="function")L.push({id,l,g:"Standard forms",get:()=>{try{return f()}catch(e){return[]}},kind:id.slice(4,6)})});
 (DB.workshops||[]).filter(w=>!w.example).forEach(w=>[["rgq","registration","rg"],["fbq","feedback","fb"],["pfq","proposal","pf"]].forEach(([key,l,kd])=>{if((w[key]||[]).length&&!(UI.fd.id===w.id&&kd===k))L.push({id:`ws:${w.id}:${key}`,l:`${w.title} · ${l}`,g:"Workshops",get:()=>w[key],kind:kd})}));
 (typeof tfList==="function"?tfList():[]).forEach(r=>{if((r.q||[]).length&&!(k==="tf"&&UI.fd.id===r.id))L.push({id:`tf:${r.id}`,l:r.title,g:"Training feedback rounds",get:()=>r.q,kind:"tf"})});
 (typeof sfList==="function"?sfList():[]).forEach(r=>{if((r.q||[]).length&&!(k==="sf"&&UI.fd.id===r.id))L.push({id:`sf:${r.id}`,l:r.title,g:"Supervisors' feedback rounds",get:()=>r.q,kind:"sf"})});
 return L}
function feCopyIn(src,mode){const k=feKind(),same=src.kind===k;let C=JSON.parse(JSON.stringify(src.get()||[]));if(k!=="pf")C=C.filter(q=>!PB_KINDS.has(q.type));
 if(mode==="replace"&&same){UI.fd.qs=C;return C.length}
 const map={},gm={};C.forEach(q=>{map[q.k]=uid("q")});C.forEach(q=>{q.k=map[q.k];q.map=0;if(q.grid)q.grid=gm[q.grid]||(gm[q.grid]=uid("g"));if(q.show){q.show=q.show.filter(c=>map[c.k]).map(c=>({...c,k:map[c.k]}));if(!q.show.length)delete q.show}});
 if(mode==="replace"){const keep=UI.fd.qs.filter(q=>q.map);UI.fd.qs=[...keep,...C]}else{UI.fd.qs.push(...C);UI.fd._qs=null}
 return C.length}
function sheetFeCopy(){const L=feSources();if(!L.length)return toast("No other forms to copy from");const G=[...new Set(L.map(x=>x.g))];
 openSheet("Copy questions from another form",`<label class="f">Copy from<select name="src" id="fe-src">${G.map(g=>`<optgroup label="${esc(g)}">${L.filter(x=>x.g===g).map(x=>`<option value="${esc(x.id)}">${esc(x.l)} (${(x.get()||[]).length})</option>`).join("")}</optgroup>`).join("")}</select></label>
 <div class="f"><span>How</span><label class="check2"><input type="radio" name="how" value="add" checked> Add them after the questions here</label><label class="check2"><input type="radio" name="how" value="replace"> Replace the questions here (they are removed)${feKind()==="pf"?" (questions used by the app are kept)":""}</label></div>
 <p class="subt" style="margin:0">Nothing is saved until you press Save on the form.</p>`,()=>{const s=L.find(x=>x.id===fv("src"));if(!s)return fail("Choose a form.");const how=document.querySelector('#sheetform [name="how"]:checked')?.value||"add";
  const n=feCopyIn(s,how);toast(`${n} question${n===1?"":"s"} copied. Press Save to keep them.`);setTimeout(render,0);return true},"Copy")}

/* ---------- actions (window capture: before the older editors' own handlers) ---------- */
function feUnitAt(i){return feUnits().find(u=>u.i===i)}
window.addEventListener("click",e=>{if(typeof route==="undefined"||!FE_ROUTES.has(route.v)||!UI.fd)return;const b=e.target.closest&&e.target.closest('[data-act^="fe-"]');if(!b)return;const a=b.dataset.act;
 if(a==="fe-save"){feKeep();feFinish();return}
 if(["fe-reset","fe-cadd","fe-cdel"].includes(a))return;
 if(!["fe-add","fe-del","fe-up","fe-down","fe-dup","fe-open","fe-all","fe-none","fe-sadd","fe-sup","fe-sdown","fe-sdel","fe-jump","fe-copy"].includes(a))return;
 e.preventDefault();e.stopImmediatePropagation();feKeep();readFormDraft();const qs=UI.fd.qs,S=feSecs();
 if(a==="fe-jump"){const el=document.getElementById("fe-s-"+b.dataset.si);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});return}
 if(a==="fe-copy")return sheetFeCopy();
 if(a==="fe-open"){feSetOpen(b.dataset.k,!feOpen(b.dataset.k));return render()}
 if(a==="fe-all"||a==="fe-none"){UI.fd.op={def:a==="fe-all",k:{}};return render()}
 if(a==="fe-add"){const si=b.dataset.si!=null?+b.dataset.si:S.length-1,s=S[si]||S[S.length-1];const q=Q(uid("q"),"","mc",{opts:["Option 1","Option 2"],section:s.t});qs.push(q);feSetOpen(q.k,true);feNorm();render();
  setTimeout(()=>{const c=document.querySelector(`.qcard[data-qk="${q.k}"] [data-qf="t"]`);if(c){c.focus();c.scrollIntoView({block:"center"})}},0);return}
 if(a==="fe-sadd"){const si=b.dataset.si!=null?+b.dataset.si:S.length-1;let n=S.length+1,t=`Section ${n}`;while(S.some(x=>x.t===t))t=`Section ${++n}`;S.splice(si+1,0,{t,d:"",seen:1});
  const q=Q(uid("q"),"","mc",{opts:["Option 1","Option 2"],section:t});qs.push(q);feSetOpen(q.k,true);feNorm();render();setTimeout(()=>{const el=document.querySelector(`#fe-s-${si+1} [data-sf="t"]`);if(el){el.focus();el.select();el.scrollIntoView({block:"center"})}},0);return}
 if(a==="fe-sup"||a==="fe-sdown"){const si=+b.dataset.si,j=a==="fe-sup"?si-1:si+1;if(j<0||j>=S.length)return;[S[si],S[j]]=[S[j],S[si]];feNorm();return render()}
 if(a==="fe-sdel"){const si=+b.dataset.si,s=S[si];if(!s||S.length<2)return;const Qs=qs.filter(q=>(q.section||"")===s.t);
  if(Qs.some(q=>q.map))return toast("This section has questions the app uses. Move them to another section first.");
  const del=()=>{const ks=new Set(Qs.map(q=>q.k));qs.splice(0,qs.length,...qs.filter(q=>!ks.has(q.k)));qs.forEach(q=>{if(q.show){q.show=q.show.filter(c=>!ks.has(c.k));if(!q.show.length)delete q.show}});const j=S.indexOf(s);if(j>=0)S.splice(j,1);UI.fd._qs=qs};
  if(!Qs.length){del();return render()}
  return openSheet("Delete section",`<p style="margin:0">This deletes the section <b>${esc(s.t||"No heading")}</b> and its <b>${Qs.length} question${Qs.length===1?"":"s"}</b>. Nothing is saved until you press Save on the form.</p>`,()=>{del();setTimeout(render,0);return true},"Delete section")}
 const i=+b.dataset.i,u=feUnitAt(i);if(!u)return render();const rows=u.rows,s0=u.q.section||"";
 if(a==="fe-del"){if(u.q.map)return;const ks=new Set(rows.map(r=>r.k));const keep=qs.filter(q=>!ks.has(q.k));qs.splice(0,qs.length,...keep);qs.forEach(q=>{if(q.show){q.show=q.show.filter(c=>!ks.has(c.k));if(!q.show.length)delete q.show}});return render()}
 if(a==="fe-dup"){const gm=u.q.grid?uid("g"):null,C=rows.map(r=>{const c={...JSON.parse(JSON.stringify(r)),k:uid("q"),map:0};if(gm)c.grid=gm;delete c.secD;return c});if(!gm)C[0].t=(C[0].t||"")+" (copy)";else if(C[0].gridT)C[0].gridT+=" (copy)";
  qs.splice(qs.indexOf(rows[rows.length-1])+1,0,...C);feSetOpen(C[0].k,true);return render()}
 if(a==="fe-up"||a==="fe-down"){const U=feUnits(),ix=U.findIndex(x=>x.i===i),same=U.filter(x=>(x.q.section||"")===s0),pos=same.findIndex(x=>x.i===i),si=S.findIndex(x=>x.t===s0);
  const take=()=>{rows.forEach(r=>qs.splice(qs.indexOf(r),1))};
  if(a==="fe-up"){if(pos>0){const prev=same[pos-1];take();qs.splice(qs.indexOf(prev.rows[0]),0,...rows)}else if(si>0){const ns=S[si-1].t;take();rows.forEach(r=>r.section=ns);const lastI=qs.map(q=>q.section||"").lastIndexOf(ns);qs.splice(lastI+1,0,...rows)}}
  else{if(pos<same.length-1){const nx=same[pos+1];take();qs.splice(qs.indexOf(nx.rows[nx.rows.length-1])+1,0,...rows)}else if(si<S.length-1){const ns=S[si+1].t;take();rows.forEach(r=>r.section=ns);const firstI=qs.findIndex(q=>(q.section||"")===ns);qs.splice(firstI<0?qs.length:firstI,0,...rows)}}
  void ix;feNorm();return render()}},true);
document.addEventListener("change",e=>{const t=e.target;if(!t.dataset||!UI.fd||typeof route==="undefined"||!FE_ROUTES.has(route.v))return;
 if(t.dataset.qf==="ftype"||t.dataset.qf==="sec"){feKeep();readFormDraft();feNorm();render()}});

/* ---------- the views: the questions part drawn by feBody ---------- */
function feWrap(h){if(!UI.fd)return h;const i=h.indexOf('<datalist id="fe-secs">'),j=h.lastIndexOf('<div class="actions"><button class="btn primary" data-act="fe-add">');if(i<0||j<0||j<i)return h;
 const tail=h.slice(j).replace(/<button class="btn primary" data-act="fe-add">[^<]*<\/button>/,"");return h.slice(0,i)+feBody()+tail}
{const _v=vFormEdit;vFormEdit=function(){return feWrap(_v.apply(this,arguments))}}
{const _v=vTfEdit;vTfEdit=function(){return feWrap(_v.apply(this,arguments))}}
{const _v=vSfEdit;vSfEdit=function(){return feWrap(_v.apply(this,arguments))}}

if(!document.getElementById("p111-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p111-css">
.fe-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}
.fe-outline{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.fe-outline .chip{cursor:pointer}
#fe-secs-list{display:grid;gap:16px}
.fe-sec{border:1px solid var(--line);border-top:4px solid var(--brand);border-radius:12px;background:var(--sunk);padding:12px;display:grid;gap:10px;min-width:0}
.fe-sh{display:grid;gap:6px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.fe-shtop{display:flex;align-items:center;gap:8px}.fe-sn{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.fe-sh input[data-sf="t"]{font-size:17px;font-weight:700;width:100%}.fe-sh textarea{width:100%;resize:vertical}
.fe-srow{display:flex;flex-wrap:wrap;gap:8px}
.fe-card{gap:10px}.fe-card.fe-closed{padding:10px 14px}
.fe-hd{display:flex;gap:10px;align-items:center;min-width:0}
.fe-tt{flex:1 1 auto;min-width:0;text-align:left;background:none;border:0;padding:2px 0;cursor:pointer;color:inherit;font:inherit}
.fe-ttx{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fe-tt .subt{display:block;font-size:12.5px}
.fe-body{display:grid;gap:10px}.fe-body>input,.fe-body textarea{width:100%}
.fe-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(160px,240px);gap:8px;align-items:end}.fe-row input,.fe-row select,.fe-row textarea{width:100%}
.fe-row2{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center}
.fe-body .qc-foot select{max-width:220px}
@media(max-width:600px){.fe-row{grid-template-columns:minmax(0,1fr)}.fe-hd{flex-wrap:wrap}.fe-hd .qc-btns{margin-left:auto}}
.pfsec .secd{margin:-2px 0 10px;color:var(--muted);white-space:normal}
.qg-wrap{overflow-x:auto}.qgt{border-collapse:collapse;width:100%;min-width:0}
.qgt th,.qgt td{position:static;background:none;letter-spacing:0;font-size:14px;color:var(--ink);padding:7px 4px;border-bottom:1px solid var(--line);text-align:center;font-weight:500}
.qgt thead th{font-size:13px;color:var(--muted)}.qgt tbody th{text-align:left;font-weight:500;padding-right:10px}
.qgt .qg-c{display:inline-flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;padding:4px}
.qgt .qg-c input{width:18px;height:18px;margin:0}.qgt .qg-n{display:none;font-size:12px;color:var(--muted)}
.qg-key{margin:0 0 4px}
@media(max-width:600px){.qgt thead{display:none}.qgt,.qgt tbody{display:block}.qgt tr{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));border-bottom:1px solid var(--line);padding:6px 0}
 .qgt tbody th{grid-column:1/-1;border:0;padding:2px 0 4px}.qgt td{border:0;padding:2px 0}.qgt .qg-n{display:block}}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
</style>`);
