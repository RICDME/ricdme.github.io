/* =====================================================================
   P129 · ATTENDANCE CHANGED BY HAND (no SQL)
   Staff can set a day themselves, whatever the machine, leave, duty or a
   review says; the punches are never touched and "Undo" goes back to them.
   - PGTs: a record of its own in DB.bioduty with d = "<day>*" (so the duty
     recorded for the day, and the daily review's answer, stay beside it):
     {id,pid,d:"2026-12-30*",k:"P|08:05|14:00",note,by,at}. k = status and
     the in and out times typed (blank = the machine's). The MS link sends
     only pid, d and k (28), so its figures agree and the reason stays here.
     Status: P present, L late, A absent, X excused, V on leave,
     C post-call day off, O day off.
   - Staff and others: DB.biostaff, the same with sid = the person's id.
   - Applied last, around bioDay (mnFix), so the day, week, month, report,
     trends, daily report, profile and MS link all use it. A PGT marked
     absent by hand is confirmed: the department is not asked again.
   - Buttons: "Change" and "Undo change" on the Day view, tap a day on the
     Week view, "Change a day" on the PGT profile (list of changes).
   ===================================================================== */
if(typeof ARR_COLLS!=="undefined"&&!ARR_COLLS.includes("biostaff"))ARR_COLLS.push("biostaff");
const MN_ST=[["P","Present"],["L","Late"],["A","Absent"],["X","Excused (not counted)"],["V","On leave"],["C","Post-call day off"],["O","Day off"]];
const mnLbl=k=>(MN_ST.find(x=>x[0]===k)||["",""])[1].replace(" (not counted)","");
const mnStaffL=()=>{if(!DB.biostaff)DB.biostaff=[];return DB.biostaff};
const mnSid=x=>String(x.id||"no"+x.no);
const mnRec=(pid,D)=>(DB.bioduty||[]).find(x=>x&&x.pid===pid&&x.d===D+"*"&&x.k)||null;
const mnSRec=(sid,D)=>(DB.biostaff||[]).find(x=>x&&x.sid===sid&&x.d===D&&x.k)||null;
const mnK=x=>{const[k,i,o]=String(x.k||"").split("|");return{k,i:i||"",o:o||""}};
const mnBy=x=>MSV.on||!x.by?"changed by the DME&T office":`changed by ${x.by}${x.note?`: ${x.note}`:""}`;
/* the times: what was typed, else the machine's */
function mnTimes(r,D,m){if(m.i)r.first=`${D} ${m.i}:00`;if(m.o){const next=r.first&&m.o<=r.first.slice(11,16);r.last=`${next?bioAdd(D,1):D} ${m.o}:00`;r.lastNext=!!next}
 if(r.first&&r.last&&r.last<=r.first){r.last="";r.lastNext=false}
 r.hrs=r.first&&r.last?Math.round((Date.parse(r.last.replace(" ","T"))-Date.parse(r.first.replace(" ","T")))/36e5*10)/10:null}
function mnFix(r,D,x){const m=mnK(x);if(!mnLbl(m.k))return;r.man=x;r.mst=r.st;r.mwhy=r.why||"";r.mfirst=r.first;r.mlast=r.last;
 r.why=null;r.ex=null;r.mcLate=0;r.miss=0;r.bdFlag=false;r.bdNotes=[];r.bdK="";r.notes=[mnBy(x)];
 if(m.k==="P"||m.k==="L")mnTimes(r,D,m);
 if(m.k==="P")r.st="Present";
 else if(m.k==="L"){r.st="Late";const s=mcOn()?mcStart(r.p.spec):bioCfg().start;if(r.first){r.mcLate=Math.max(0,bioMin(r.first.slice(11,16))-bioMin(s));if(r.mcLate)r.notes.unshift(`${r.mcLate} min after ${s}`)}}
 else if(m.k==="A"){r.st="Absent";r.notes.unshift("confirmed absent")}
 else if(m.k==="X"){r.st="Excused";r.ex={why:"Excused",note:"",man:true}}
 else{r.why=m.k==="V"?"On leave":m.k==="C"?BRD_PC:"Day off";r.st=r.first?"Came (not on duty)":"Not on duty"}}
{const _b=bioDay;bioDay=function(D){const R=_b(D);if(!R||R._mn===D)return R;R._mn=D;
 const M=new Map();(DB.bioduty||[]).forEach(x=>{if(x&&x.d===D+"*"&&x.k)M.set(x.pid,x)});if(M.size)(R.rows||[]).forEach(r=>{const x=r.p&&M.get(r.p.id);if(x)try{mnFix(r,D,x)}catch(e){console.error(e)}});
 (R.people||[]).forEach(r=>{const x=mnSRec(mnSid(r.x),D);if(!x)return;const m=mnK(x);if(!mnLbl(m.k))return;r.man=x;r.mst=r.st;r.mwhy=r.why||"";r.mfirst=r.first;r.mlast=r.last;r.note=mnBy(x);r.why="";
  if(m.k==="P"||m.k==="L"){mnTimes(r,D,m);r.st=mnLbl(m.k)}else if(m.k==="A")r.st="Absent";else{r.why=mnLbl(m.k);r.st=r.first?"Came (not on duty)":"Not on duty"}});
 return R}}
/* absent by hand = confirmed: not sent to the department again */
{const _a=brdAbsent;brdAbsent=function(spec,D){return _a(spec,D).map(o=>mnRec(o.pid,D)?{...o,c:true}:o)}}
/* the trends work a day out again when it was changed */
{const _s=trSig;trSig=function(){return _s()+"|"+(DB.bioduty||[]).filter(x=>x&&/\*$/.test(x.d||"")).map(x=>x.pid+x.d+x.k).join(",")}}

/* ---------- buttons ---------- */
function mnBtns(attr,man){return`<button class="btn small" data-act="mn-set" ${attr}>Change</button>${man?`<button class="btn small" data-act="mn-undo" ${attr}>Undo change</button>`:""}`}
const mnMach=(r,D)=>`${r.man?r.mst:r.st}${(r.man?r.mwhy:r.why)?` (${r.man?r.mwhy:r.why})`:""}${(a=>a?`, in ${bioHM(a)}`:", no punch")(r.man?r.mfirst:r.first)}${(b=>b?`, out ${bioHM(b)}`:"")(r.man?r.mlast:r.last)}`;
function mnRow(who,D){if(!D||!bioHave(D,D))return null;const R=bioDay(D);return who.p?R.rows.find(r=>r.p.id===who.p.id):(R.people||[]).find(r=>mnSid(r.x)===mnSid(who.x))}
function mnInfo(who,D){const r=mnRow(who,D);return r?`Without a change: ${esc(mnMach(r,D))}.`:"The punches of this day are not loaded here; you can still change it."}
function sheetMn(who,D0,pick){const nm=who.p?"Dr. "+who.p.name:who.x.name,rec=D=>who.p?mnRec(who.p.id,D):mnSRec(mnSid(who.x),D),x=rec(D0),m=x?mnK(x):{k:"",i:"",o:""},L=MN_ST.filter(s=>who.p||s[0]!=="C");
 openSheet(`Change attendance · ${nm}`,`${pick?`<label class="f">Day<input type="date" name="d" value="${D0}" max="${iso(TODAY)}"></label>`:`<p style="margin:0"><b>${brdLong(D0)}</b></p>`}
  <p class="subt" style="margin:0" id="mn-info">${mnInfo(who,D0)}</p>
  <label class="f"><span class="req">Attendance</span><select name="k"><option value="">Choose…</option>${L.map(([k,l])=>`<option value="${k}" ${m.k===k?"selected":""}>${l}</option>`).join("")}</select></label>
  <div class="grid2" id="mn-times" ${m.k==="P"||m.k==="L"?"":"hidden"}><label class="f">In at <span class="h">blank = as punched</span><input type="time" name="i" value="${esc(m.i)}"></label><label class="f">Out at <span class="h">blank = as punched</span><input type="time" name="o" value="${esc(m.o)}"></label></div>
  <label class="f">Reason <span class="h">optional; shown to the office only</span><input name="n" maxlength="200" value="${esc(x?x.note||"":"")}" placeholder="e.g. the machine did not read the finger"></label>
  <p class="subt" style="margin:0">This is used on every page, report and count. The machine's punches are kept, and you can undo the change later.</p>`,()=>{
  const D=pick?fv("d"):D0,k=fv("k");if(!D||D>iso(TODAY))return fail("Choose a day up to today.");if(!k)return fail("Choose the attendance.");
  const t=k==="P"||k==="L",i=t?fv("i"):"",o=t?fv("o"):"",r=mnRow(who,D);if(k==="L"&&!i&&!(r&&(r.man?r.mfirst:r.first)))return fail("Write the time they came in.");
  const list=who.p?bdList():mnStaffL(),old=rec(D),z=old||(who.p?{id:uid("BM"),pid:who.p.id,d:D+"*"}:{id:uid("BM"),sid:mnSid(who.x),d:D});
  Object.assign(z,{k:[k,i,o].join("|").replace(/\|+$/,""),note:fv("n"),by:ME,at:new Date().toISOString()});if(!old)list.push(z);BD_IX.n=-1;
  log(`Attendance changed by hand: ${nm}, ${fd(D)}: ${mnLbl(k)}${i?`, in ${i}`:""}${o?`, out ${o}`:""}${r?` (was ${r.man?r.mst:r.st})`:""}`,who.p?"pgt-"+who.p.id:"bio");toast("Attendance changed");return true},"Save");
 const f=document.getElementById("sheetform");if(!f)return;f.addEventListener("change",e=>{if(e.target.name==="k")document.getElementById("mn-times").hidden=!["P","L"].includes(e.target.value);
  if(e.target.name==="d"){document.getElementById("mn-info").textContent="";document.getElementById("mn-info").innerHTML=mnInfo(who,e.target.value)}})}
function mnUndo(who,D){if(who.p)DB.bioduty=bdList().filter(x=>!(x.pid===who.p.id&&x.d===D+"*"));else DB.biostaff=mnStaffL().filter(x=>!(x.sid===mnSid(who.x)&&x.d===D));BD_IX.n=-1;
 log(`Attendance change undone: ${who.p?"Dr. "+who.p.name:who.x.name}, ${fd(D)}`,who.p?"pgt-"+who.p.id:"bio");persist();toast("Back to the machine's record");render()}
document.addEventListener("click",e=>{const t=e.target.closest('[data-act="mn-set"],[data-act="mn-undo"]'),c=t?null:e.target.closest("#io-tbl td[data-io]");if(!t&&!c||!DB||isViewer())return;
 const id=t?t.dataset.id:c.dataset.io.split("|")[0],D=t?t.dataset.d||UI.bioD:c.dataset.io.split("|")[1],who=t&&t.dataset.sid?{x:bioPeople().find(x=>mnSid(x)===t.dataset.sid)}:{p:DB.pgts.find(p=>p.id===id)};if(!who.p&&!who.x||!D)return;
 e.preventDefault();if(t&&t.dataset.act==="mn-undo")return mnUndo(who,D);sheetMn(who,D,!!(t&&t.dataset.pick))});

/* the week: say that a day can be tapped */
{const _w=bioIoHtml;bioIoHtml=function(){const h=_w();return isViewer()?h:h.replace('<div class="chips">','<p class="subt" style="margin:0" id="mn-hint">To change a day by hand, tap it.</p><div class="chips">').replace('id="io-tbl"','id="io-tbl" class="mn-can"')}}
/* the PGT profile: change a day, and what was changed */
{const _p=bioProfileHtml;bioProfileHtml=function(p){let h=_p.apply(this,arguments);if(!p)return h;const can=!isViewer(),L=(DB.bioduty||[]).filter(x=>x&&x.pid===p.id&&/\*$/.test(x.d||"")&&x.k).sort((a,b)=>a.d<b.d?1:-1);
 if(!can&&!L.length)return h;const row=x=>{const m=mnK(x),D=x.d.slice(0,10);return`<li>${fd(D)}: <b>${esc(mnLbl(m.k))}</b>${m.i?`, in ${esc(m.i)}`:""}${m.o?`, out ${esc(m.o)}`:""} <span class="subt">${esc(mnBy(x))}</span>${can?` <button class="btn link" data-act="mn-set" data-id="${p.id}" data-d="${D}">Change</button> <button class="btn link" data-act="mn-undo" data-id="${p.id}" data-d="${D}">Undo</button>`:""}</li>`};
 const b=`<div id="pgt-man" style="margin:8px 0 0;display:grid;gap:6px">${L.length?`<details><summary>Changed by hand · ${L.length}</summary><ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:4px">${L.slice(0,60).map(row).join("")}</ul></details>`:""}${can?`<div><button class="btn small" data-act="mn-set" data-id="${p.id}" data-d="${iso(TODAY)}" data-pick="1">Change a day</button></div>`:""}</div>`;
 const i=h.lastIndexOf("</div>");return i<0?h:h.slice(0,i)+b+h.slice(i)}}
if(!document.getElementById("p129-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p129-css">#mn-times[hidden]{display:none}td:has(+ .mn-td) .subt{white-space:normal;max-width:15em}td.mn-td{white-space:normal;width:1%}td.mn-td .btn{margin:2px 4px 2px 0;white-space:nowrap}@media(min-width:701px){td.mn-td{min-width:218px}}#io-tbl.mn-can td[data-io]{cursor:pointer}#io-tbl.mn-can td[data-io]:hover{background:var(--sunk)}</style>`);
