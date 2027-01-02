/* =====================================================================
   P131 · TOPICS FOR THE EXECUTIVE DIRECTOR (menu "Executive Director", #edt)
   The Director's own list of what to discuss with the Executive Director,
   with the decision written beside each topic during the meeting.
   Only the Director sees it (`edMine`: the team member marked `me`, or with
   the Director's designation). On the live site the topics are NOT in
   dme_records (every staff screen loads those): they are in a table of their
   own, read and written only by the login that saved them (sql/30,
   dme_ed_list / dme_ed_save / dme_ed_del), so they are never in a backup,
   the activity log, search or Undo either. Keep it that way.
   Topic: {id, rev, t (title), n (details), urg, at, open,
           dec:[{on, out, txt, at}]}   out: one of ED_OUT or "again".
   "again" = discuss again: stays on the list with what was said.
   Prototype: DB.edLocal.
   ===================================================================== */
const ED={L:null,who:"",at:0,err:"",busy:false,tab:"open",q:"",nw:"",nurg:false,op:"",draft:{},msg:{}};
const ED_OUT={yes:["Approved","p-ric"],no:["Not approved","p-bad"],other:["Decision","p-rot"],again:["Discuss again","p-leave"]};
const edMine=()=>{try{if(typeof MSV!=="undefined"&&MSV.on)return false;const m=DB.staff.find(s=>s.name===ME);return!!m&&(!!m.me||/^Director of Medical Education/.test(m.desig||""))}catch(e){return false}};
const edOpen=()=>(ED.L||[]).filter(t=>t.open).sort((a,b)=>(b.urg?1:0)-(a.urg?1:0)||String(a.at||"").localeCompare(String(b.at||"")));
const edLast=t=>(t.dec||[])[(t.dec||[]).length-1]||null;
const edDone=()=>(ED.L||[]).filter(t=>!t.open).sort((a,b)=>{const x=edLast(a)||{},y=edLast(b)||{};return String(y.on||"").localeCompare(String(x.on||""))||String(y.at||"").localeCompare(String(x.at||""))});

/* ---------- reading and saving ---------- */
async function edApi(n,a){if(LIVE){try{const{data,error}=await SYNC.sb.rpc(n,a||{});if(error)return{error:/could not find|does not exist|schema cache/i.test(error.message||"")?"none":"net"};return data||{error:"net"}}catch(e){return{error:"net"}}}
 const L=DB.edLocal||(DB.edLocal=[]),i=a?L.findIndex(x=>x.id===a.p_id):-1;
 if(n==="dme_ed_list")return{ok:true,topics:JSON.parse(JSON.stringify(L))};
 if(n==="dme_ed_del"){if(i>=0)L.splice(i,1);persist();return{ok:true}}
 if(a.p_rev?i<0||L[i].rev!==a.p_rev:i>=0)return{error:"changed"};
 const r={...JSON.parse(JSON.stringify(a.p_data)),id:a.p_id,rev:(a.p_rev||0)+1};if(i>=0)L[i]=r;else L.push(r);persist();return{ok:true,rev:r.rev}}
const edErr=x=>x==="changed"?"This topic was changed on another device. The latest version is shown now: check it and save again.":x==="none"?"The database is not ready for this yet. Run 30_director_topics.sql once in the Supabase SQL editor.":x==="not_allowed"?"Your login is not allowed to save topics.":"Not saved: no connection. What you wrote is still here; try again.";
let edLoading=null;
function edLoad(){if(edLoading)return edLoading;const who=ME;return edLoading=(async()=>{const x=await edApi("dme_ed_list");edLoading=null;ED.at=Date.now();if(who!==ME)return;
 const b=JSON.stringify([ED.L,ED.err]);if(x.ok){ED.L=(x.topics||[]).filter(t=>t&&t.id).map(t=>({...t,t:String(t.t||""),n:String(t.n||""),dec:Array.isArray(t.dec)?t.dec:[]}));ED.err=""}else ED.err=x.error==="net"?"Could not connect. Try again.":edErr(x.error);
 if(b!==JSON.stringify([ED.L,ED.err]))render()})()}
/* saves a copy; the list changes only when the database has it */
async function edSave(t){if(ED.busy)return"busy";ED.busy=true;const{id,rev,...d}=t;const x=await edApi("dme_ed_save",{p_id:id,p_data:d,p_rev:rev||0});ED.busy=false;
 if(!x.ok){if(x.error==="changed")await edLoad();return edErr(x.error)}
 const n={...t,rev:x.rev},i=(ED.L=ED.L||[]).findIndex(z=>z.id===id);if(i>=0)ED.L[i]=n;else ED.L.push(n);return""}
const edCopy=id=>{const t=(ED.L||[]).find(x=>x.id===id);return t?JSON.parse(JSON.stringify(t)):null};
function edFresh(max){if(!DB||!edMine()||LIVE&&!SYNC.on)return;if(ED.who!==ME)Object.assign(ED,{L:null,who:ME,at:0,err:"",draft:{},msg:{},nw:"",nurg:false,op:"",q:"",tab:"open"});if(!ED.at||Date.now()-ED.at>max)edLoad()}
{const _r=render;render=function(){try{edFresh(route&&route.v==="edt"?60000:600000)}catch(e){}return _r.apply(this,arguments)}}
window.addEventListener("focus",()=>{if(DB&&route.v==="edt")edFresh(5000)});
window.addEventListener("hashchange",()=>{if(DB&&/^#edt/.test(location.hash))edFresh(5000)});

/* ---------- the page ---------- */
const edDec=d=>`<div class="ed-dec"><span class="pill ${(ED_OUT[d.out]||ED_OUT.other)[1]}">${esc((ED_OUT[d.out]||ED_OUT.other)[0])}</span> <span class="subt">${d.on?fd(d.on):""}</span>${d.txt?`<div class="ed-txt">${esc(d.txt)}</div>`:""}</div>`;
function edCard(t){const D=ED.draft[t.id]||{},on=ED.op===t.id,m=ED.msg[t.id];
 return`<article class="panel ed-card" data-ed="${esc(t.id)}"><div class="ed-top"><div class="ed-h"><b class="ed-t">${esc(t.t)}</b>${t.urg?' <span class="pill p-bad">Urgent</span>':""}<div class="subt">Added ${t.at?fd(dDay(t.at)):"—"}</div></div><button type="button" class="btn small" data-act="ed-edit">Edit</button></div>
 ${t.n?`<div class="ed-txt">${esc(t.n)}</div>`:""}${t.dec.map(edDec).join("")}
 ${on?`<div class="ed-form"><label class="f">Decision or instructions<textarea id="ed-d-${esc(t.id)}" data-edd="txt" rows="3" maxlength="4000" placeholder="What the Executive Director decided">${esc(D.txt||"")}</textarea></label>
  <label class="f ed-on">Date of the meeting<input type="date" id="ed-o-${esc(t.id)}" data-edd="on" value="${esc(D.on||iso(TODAY))}"></label>
  <p class="subt" style="margin:0">Tap the decision to save it.</p>
  <div class="actions ed-outs"><button type="button" class="btn primary" data-act="ed-out" data-o="yes">Approved</button><button type="button" class="btn" data-act="ed-out" data-o="no">Not approved</button><button type="button" class="btn" data-act="ed-out" data-o="other">Other decision</button><button type="button" class="btn" data-act="ed-out" data-o="again">Discuss again</button><button type="button" class="btn link" data-act="ed-close">Cancel</button></div></div>`
  :`<div class="actions" style="justify-content:flex-start"><button type="button" class="btn primary" data-act="ed-dec">Enter decision</button></div>`}
 ${m?`<div class="err" role="alert">${esc(m)}</div>`:""}</article>`}
function edDoneHtml(){const q=ED.q.trim().toLowerCase(),A=edDone(),L=A.filter(t=>!q||[t.t,t.n,...t.dec.map(d=>d.txt||"")].join(" ").toLowerCase().includes(q));
 if(!A.length)return`<div class="panel empty">No decisions yet. They appear here once you enter them.</div>`;
 return`<input type="search" id="ed-q" value="${esc(ED.q)}" placeholder="Search topics and decisions" aria-label="Search topics and decisions">${L.map(t=>`<article class="panel ed-card" data-ed="${esc(t.id)}"><div class="ed-top"><div class="ed-h"><b class="ed-t">${esc(t.t)}</b></div><button type="button" class="btn small" data-act="ed-edit">Edit</button></div>${t.n?`<div class="ed-txt subt">${esc(t.n)}</div>`:""}${t.dec.map(edDec).join("")}
  <div class="actions" style="justify-content:flex-start"><button type="button" class="btn small" data-act="ed-back">Put back on the list</button></div>${ED.msg[t.id]?`<div class="err" role="alert">${esc(ED.msg[t.id])}</div>`:""}</article>`).join("")||`<div class="panel empty">Nothing matches.</div>`}`}
function vEdt(){if(!edMine())return`<div class="panel empty">This page is not available.</div>`;
 const head=(n,d)=>`<div class="head"><div><h2>Executive Director</h2><p>Topics to discuss and the decisions taken. Only you can see this page.</p></div>${n+d?`<div class="actions"><button class="btn" data-act="ed-print">Print</button></div>`:""}</div>`;
 if(!ED.L)return head(0,0)+(ED.err?`<div class="flag warn" id="ed-err">${esc(ED.err)} <button type="button" class="btn small" data-act="ed-again">Try again</button></div>`:`<div class="panel"><p class="subt" style="margin:0">Loading…</p></div>`);
 const O=edOpen(),n=O.length,d=ED.L.length-n;
 return head(n,d)+`${ED.err?`<div class="flag warn" id="ed-err">${esc(ED.err)} <button type="button" class="btn small" data-act="ed-again">Try again</button></div>`:""}
 <form class="panel ed-add" id="ed-add"><label class="f">New topic<input id="ed-new" maxlength="300" autocomplete="off" value="${esc(ED.nw)}" placeholder="What do you want to discuss?"></label><label class="check2"><input type="checkbox" id="ed-nurg" ${ED.nurg?"checked":""}> Urgent</label><button class="btn primary">Add topic</button>${ED.msg.new?`<div class="err" role="alert">${esc(ED.msg.new)}</div>`:""}</form>
 <div class="chips">${[["open","To discuss",n],["done","Decided",d]].map(([k,l,c])=>`<button type="button" class="chip" data-edtab="${k}" aria-pressed="${ED.tab===k}">${l} <span class="n">${c}</span></button>`).join("")}</div>
 <div class="ed-list" id="ed-list">${ED.tab==="done"?edDoneHtml():O.map(edCard).join("")||`<div class="panel empty">Nothing to discuss at the moment. Write a topic above whenever one comes to mind.</div>`}</div>`}

function edSheet(t){openSheet("Edit topic",`<label class="f">Topic<input name="t" maxlength="300" value="${esc(t.t)}"></label><label class="f">Details<textarea name="n" rows="5" maxlength="6000" placeholder="Background, figures, what you are asking for">${esc(t.n)}</textarea></label><label class="check2"><input type="checkbox" name="u" ${t.urg?"checked":""}> Urgent</label>
 ${t.dec.map((d,i)=>`<fieldset class="ed-fs"><legend>${t.dec.length>1?`Meeting ${i+1}`:"Decision"}</legend><div class="grid2"><label class="f">Decision<select name="o${i}">${Object.entries(ED_OUT).filter(([k])=>k!=="again"||d.out==="again"||i<t.dec.length-1||t.open).map(([k,v])=>`<option value="${k}"${d.out===k?" selected":""}>${v[0]==="Decision"?"Other decision":v[0]}</option>`).join("")}</select></label><label class="f">Date<input type="date" name="on${i}" value="${esc(d.on||"")}"></label></div><label class="f">What was decided<textarea name="x${i}" rows="3" maxlength="4000">${esc(d.txt||"")}</textarea></label></fieldset>`).join("")}
 <div><button type="button" class="btn small danger" id="ed-del">Delete this topic</button></div>`,()=>{const f=document.getElementById("sheetform"),v=k=>f.querySelector(`[name="${k}"]`).value.trim(),er=m=>{const e=document.getElementById("sheeterr");if(e)e.textContent=m};
  if(!v("t")){er("Write the topic.");return false}
  const n={...t,t:v("t"),n:v("n"),urg:f.querySelector('[name="u"]').checked,dec:t.dec.map((d,i)=>({...d,out:v("o"+i),on:v("on"+i)||d.on,txt:v("x"+i)}))};
  edSave(n).then(m=>{if(m==="busy")return;if(m){const live=edCopy(t.id);if(live)t.rev=live.rev;er(m);return}closeSheet();render();toast("Saved")});return false});
 const b=document.getElementById("ed-del");if(b)b.onclick=async()=>{if(!b.dataset.armed){b.dataset.armed="1";b.textContent="Tap again to delete for good";return}if(ED.busy)return;ED.busy=true;const x=await edApi("dme_ed_del",{p_id:t.id});ED.busy=false;
  if(!x.ok){document.getElementById("sheeterr").textContent=x.error==="net"?"Not deleted: no connection. Try again.":edErr(x.error);return}ED.L=ED.L.filter(z=>z.id!==t.id);closeSheet();render();toast("Topic deleted")}}

document.addEventListener("submit",async e=>{if(!e.target||e.target.id!=="ed-add")return;e.preventDefault();if(!edMine())return;const v=ED.nw.trim();if(!v){ED.msg.new="Write the topic first.";return render()}
 const m=await edSave({id:uid("ED"),t:v,n:"",urg:ED.nurg,at:new Date().toISOString(),open:true,dec:[]});if(m==="busy")return;ED.msg.new=m;if(!m){if(ED.nw.trim()===v)ED.nw="";ED.nurg=false;ED.tab="open";const i=document.getElementById("ed-new");if(i)i.value=ED.nw}render()});
document.addEventListener("input",e=>{const t=e.target;if(!t||!t.closest||route.v!=="edt")return;if(t.id==="ed-new"){ED.nw=t.value;return}if(t.id==="ed-nurg"){ED.nurg=t.checked;return}
 if(t.id==="ed-q"){ED.q=t.value;return render()}if(t.dataset.edd){const c=t.closest("[data-ed]");if(c)(ED.draft[c.dataset.ed]=ED.draft[c.dataset.ed]||{})[t.dataset.edd]=t.value;if(c&&ED.msg[c.dataset.ed]){delete ED.msg[c.dataset.ed];const x=c.querySelector(":scope>.err");if(x)x.remove()}}});
document.addEventListener("click",async e=>{const tb=e.target.closest&&e.target.closest("[data-edtab]");if(tb){ED.tab=tb.dataset.edtab;return render()}
 const b=e.target.closest&&e.target.closest('[data-act^="ed-"]');if(!b||!DB||!edMine())return;const a=b.dataset.act,c=b.closest("[data-ed]"),id=c&&c.dataset.ed;
 if(a==="ed-again"){ED.err="";ED.at=0;return render()}
 if(a==="ed-print")return edPrint();
 const t=id&&edCopy(id);if(!t)return;
 if(a==="ed-edit")return edSheet(t);
 if(a==="ed-close"){ED.op="";delete ED.msg[id];return render()}
 if(a==="ed-dec"){ED.op=id;render();const x=document.getElementById("ed-d-"+id);if(x)x.focus();return}
 if(a==="ed-back"){t.open=true;const m=await edSave(t);if(m==="busy")return;ED.msg[id]=m;if(!m)toast("Back on the list");return render()}
 if(a==="ed-out"){const D=ED.draft[id]||{},o=b.dataset.o,txt=(D.txt||"").trim();if(o==="other"&&!txt){ED.msg[id]="Write the decision first.";return render()}
  t.dec.push({on:D.on||iso(TODAY),out:o,txt,at:new Date().toISOString()});t.open=o==="again";
  const m=await edSave(t);if(m==="busy")return;ED.msg[id]=m;if(!m){delete ED.draft[id];if(ED.op===id)ED.op="";toast(o==="again"?"Saved. It stays on the list":"Decision saved")}render()}});

/* the list for the meeting, with room to write; or the record of decisions */
function edPrint(){const done=ED.tab==="done",L=done?edDone():edOpen(),br=s=>esc(s).replace(/\n/g,"<br>"),dl=t=>t.dec.map(d=>`<div><b>${esc((ED_OUT[d.out]||ED_OUT.other)[0])}</b>${d.on?`, ${fd(d.on)}`:""}${d.txt?`: ${br(d.txt)}`:""}</div>`).join("");
 if(!L.length)return toast("Nothing to print here");const w=window.open("","_blank");if(!w)return toast("Allow pop-ups to print");
 const h=done?"Decisions of the Executive Director":"Topics to discuss with the Executive Director";
 w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${h}</title><style>@page{size:A4 portrait;margin:14mm}body{font:12px/1.45 Arial,sans-serif;color:#1c1c1c;margin:0}h1{font:bold 17px Georgia,serif;color:#6d1f2b;margin:0 0 2px}p{margin:0 0 10px;color:#555}table{width:100%;border-collapse:collapse;table-layout:fixed}th{text-align:left;border-bottom:2px solid #6d1f2b;padding:5px}td{border-bottom:1px solid #ccc;padding:7px 5px;vertical-align:top;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid}.w td{height:58px}</style></head><body><h1>${h}</h1><p>Department of Medical Education and Training, RIC · ${fd(iso(TODAY))}</p><table class="${done?"":"w"}"><thead><tr><th style="width:26px">#</th><th>Topic</th><th style="width:48%">Decision</th></tr></thead><tbody>${L.map((t,i)=>`<tr><td>${i+1}</td><td><b>${esc(t.t)}</b>${t.urg&&!done?" (urgent)":""}${t.n?`<div>${br(t.n)}</div>`:""}</td><td>${dl(t)}</td></tr>`).join("")}</tbody></table><script>print()<\/script></body></html>`);w.document.close()}

/* ---------- reminder on the dashboard, menu ---------- */
{const _o=vOverview;vOverview=function(){const h=_o.apply(this,arguments);if(!edMine()||!ED.L)return h;const O=edOpen(),u=O.filter(t=>t.urg).length;
 return O.length?h+`<a class="ed-line" href="#edt"><b>${O.length} topic${O.length===1?"":"s"} to discuss with the Executive Director</b>${u?`<span class="pill p-bad">${u} urgent</span>`:""}<span class="ed-go">Open</span></a>`:h}}
DASH_BLOCKS.splice(1,0,["edt","Topics for the Executive Director"]);
{const _d=dashBlocks;dashBlocks=function(main){const m=_d(main);const el=main.querySelector(":scope>.ed-line");if(el)m.edt=el;return m}}
{const i=NAVG.findIndex(n=>n[1]==="tasks");NAVG.splice(i+1,0,["","edt","Executive Director"])}
if(typeof NAV_ICON==="object"&&NAV_ICON&&typeof _ic==="function")NAV_ICON.edt=_ic('<path d="M4 5h11v8H9l-3 2.5V13H4z"/><path d="M18 9h2.5v8H19v2.5L16 17h-5v-1.5"/>');
QB_CHOICES.push(["edt","ED topics"]);
if(!document.getElementById("p131-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p131-css">
.ed-add{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end}.ed-add .f{flex:1 1 280px;min-width:0}.ed-add .check2{align-self:end;padding-bottom:10px}.ed-add .err{flex:1 1 100%}
.ed-list{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}.ed-card{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}.ed-top{display:flex;gap:12px;justify-content:space-between;align-items:flex-start}.ed-h{min-width:0;overflow-wrap:anywhere}.ed-t{font-size:17px}
.ed-txt{white-space:pre-wrap;overflow-wrap:anywhere}.ed-dec{border-left:3px solid var(--line);padding:2px 0 2px 12px}.ed-dec .ed-txt{margin-top:4px}
.ed-form{display:grid;gap:10px;border-top:1px solid var(--line);padding-top:12px}.ed-on{max-width:220px}.ed-outs{justify-content:flex-start;flex-wrap:wrap}
.ed-fs{border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:10px;min-width:0;margin:0}
.ed-line{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 16px;color:inherit;text-decoration:none}.ed-line .ed-go{margin-left:auto;color:var(--accent);font-weight:600}.ed-line[hidden]{display:none}
@media(max-width:600px){.ed-outs .btn:not(.link){flex:1 1 40%}}
</style>`);
