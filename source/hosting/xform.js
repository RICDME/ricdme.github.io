/* Questions added by the DME&T office to a fixed online form (the PGT registration page).
   The same questions and answers as the app's form engine (source/app/p5.js, p10.js, p111.js): types short, para, mc, cb,
   dd, scale (and rating grids: scale questions with the same q.grid), num, date, time, list; q.fmt email / mobile / cnic;
   q.maxc letters; q.lo / q.hi numbers; "Other" with a text box; q.show conditions; sections (q.section, q.secD).
   Answers have the same shapes: text, number, or a list of texts; "Other: …" for the other box.
   window.XF = {html(qs, vals, prefix), read(root, qs, prefix) → {vals, missing}, show(root), tokens: {"@specs": () => [...]}} */
(function(){
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const empty=v=>v==null||v===""||(Array.isArray(v)&&!v.length);
const isOther=v=>typeof v==="string"&&(v==="Other"||v.startsWith("Other:"));
const XF={tokens:{}};
const opts=q=>(q.opts||[]).flatMap(o=>XF.tokens[o]?(XF.tokens[o]()||[]):/^@/.test(o)?[]:[o]);
const condVal=(v,want)=>{const a=Array.isArray(v)?v:[v];return a.some(x=>!empty(x)&&want.some(w=>w===x||(w==="Other"&&isOther(x))))};
const condMet=(q,vals)=>!(q.show||[]).length||q.show.every(c=>condVal(vals[c.k],c.v||[]));
function ctrl(q,v,name){const O=opts(q);const ot=(Array.isArray(v)?(v.find(isOther)||""):isOther(v)?v:"").replace(/^Other:?\s*/,"");
 const ob=q.other?`<input class="xf-other" name="${name}-other" value="${esc(ot)}" placeholder="Other (please specify)" aria-label="Other, please specify">`:"";
 const mx=+q.maxc>0?` maxlength="${+q.maxc}"`:"";
 switch(q.type){
  case"para":return`<textarea name="${name}" rows="3"${mx}>${esc(v||"")}</textarea>`;
  case"list":return`<textarea name="${name}" rows="4">${esc(Array.isArray(v)?v.join("\n"):v||"")}</textarea>`;
  case"num":return`<input type="number" name="${name}" value="${esc(v??"")}"${q.lo!=null&&q.lo!==""?` min="${+q.lo}"`:""}${q.hi!=null&&q.hi!==""?` max="${+q.hi}"`:""}>`;
  case"date":return`<input type="date" name="${name}" value="${esc(v||"")}">`;
  case"time":return`<input type="time" name="${name}" value="${esc(v||"")}">`;
  case"dd":return`<select name="${name}"><option value="">Choose</option>${O.map(o=>`<option ${v===o?"selected":""}>${esc(o)}</option>`).join("")}${q.other?`<option value="__other" ${isOther(v)?"selected":""}>Other</option>`:""}</select>${ob}`;
  case"mc":return`<div class="xf-chips">${O.map(o=>`<label class="xf-chip"><input type="radio" name="${name}" value="${esc(o)}" ${v===o?"checked":""}> ${esc(o)}</label>`).join("")}${q.other?`<label class="xf-chip"><input type="radio" name="${name}" value="__other" ${isOther(v)?"checked":""}> Other</label>`:""}</div>${ob}`;
  case"cb":{const a=Array.isArray(v)?v:[];return`<div class="xf-chips">${O.map(o=>`<label class="xf-chip"><input type="checkbox" name="${name}" value="${esc(o)}" ${a.includes(o)?"checked":""}> ${esc(o)}</label>`).join("")}${q.other?`<label class="xf-chip"><input type="checkbox" name="${name}" value="__other" ${a.some(isOther)?"checked":""}> Other</label>`:""}</div>${ob}`}
  case"scale":{const n=[];for(let i=+q.min;i<=+q.max;i++)n.push(i);return`<div class="xf-scale">${q.minL?`<span class="xf-h">${esc(q.minL)}</span>`:""}${n.map(i=>`<label class="xf-chip"><input type="radio" name="${name}" value="${i}" ${+v===i&&!empty(v)?"checked":""}> ${i}</label>`).join("")}${q.maxL?`<span class="xf-h">${esc(q.maxL)}</span>`:""}</div>`}
  default:{const a={email:' type="email" inputmode="email" placeholder="name@example.com"',mobile:' type="tel" inputmode="tel" placeholder="03xx-xxxxxxx"',cnic:' inputmode="numeric" placeholder="xxxxx-xxxxxxx-x"'}[q.fmt]||"";return`<input name="${name}" value="${esc(v||"")}"${a}${mx}>`}}}
const showAttr=(q,prefix)=>(q.show||[]).length?` data-xfshow="${esc(JSON.stringify(q.show.map(c=>({n:prefix+c.k,v:c.v||[]}))))}"`:"";
function grid(rows,vals,prefix){const q=rows[0],n=[];for(let i=+q.min;i<=+q.max;i++)n.push(i);
 return`<div class="xf-q"${showAttr(q,prefix)} ${condMet(q,vals)?"":"hidden"}>${q.gridT?`<div class="xf-t">${esc(q.gridT)}</div>`:""}${q.d?`<p class="xf-h">${esc(q.d)}</p>`:""}${q.minL||q.maxL?`<p class="xf-h">${q.minL?`${q.min} = ${esc(q.minL)}`:""}${q.minL&&q.maxL?" · ":""}${q.maxL?`${q.max} = ${esc(q.maxL)}`:""}</p>`:""}
 ${rows.map(r=>`<div class="xf-gr"><span class="xf-t2${r.req?" req":""}">${esc(r.t)}</span><div class="xf-scale">${n.map(i=>`<label class="xf-chip"><input type="radio" name="${prefix+r.k}" value="${i}" ${+vals[r.k]===i&&!empty(vals[r.k])?"checked":""}> ${i}</label>`).join("")}</div></div>`).join("")}</div>`}
XF.html=function(qs,vals,prefix){vals=vals||{};let h="",sec=null,open=false;
 for(let i=0;i<qs.length;i++){const q=qs[i];
  if(q.section!==sec||!open){if(open)h+="</fieldset>";h+=`<fieldset class="xf-sec">${q.section?`<legend>${esc(q.section)}</legend>`:""}${q.secD?`<p class="xf-h">${esc(q.secD)}</p>`:""}`;open=true;sec=q.section}
  if(q.grid&&q.type==="scale"){const rows=[q];while(i+1<qs.length&&qs[i+1].grid===q.grid&&qs[i+1].section===sec&&qs[i+1].type==="scale")rows.push(qs[++i]);h+=grid(rows,vals,prefix);continue}
  h+=`<div class="xf-q"${showAttr(q,prefix)} ${condMet(q,vals)?"":"hidden"}><div class="xf-t${q.req?" req":""}">${esc(q.t)}</div>${q.d?`<p class="xf-h">${esc(q.d)}</p>`:""}${ctrl(q,vals[q.k],prefix+q.k)}</div>`}
 return h+(open?"</fieldset>":"")};
function readOne(root,q,name){const el=root.querySelector(`[name="${name}"]`);const oth=()=>{const t=(root.querySelector(`[name="${name}-other"]`)?.value||"").trim();return t?"Other: "+t:"Other"};
 switch(q.type){
  case"list":return(el?.value||"").split("\n").map(s=>s.trim()).filter(Boolean);
  case"num":{const v=(el?.value||"").trim();return v===""?"":+v}
  case"mc":case"scale":{const c=root.querySelector(`[name="${name}"]:checked`);if(!c)return"";if(q.type==="scale")return+c.value;return c.value==="__other"?oth():c.value}
  case"dd":return el?.value==="__other"?oth():(el?.value||"");
  case"cb":return[...root.querySelectorAll(`[name="${name}"]:checked`)].map(c=>c.value==="__other"?oth():c.value);
  default:return(el?.value||"").trim()}}
function bad(q,v){if(empty(v))return"";const s=String(v).trim();
 if(q.type==="short"&&q.fmt==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return`${q.t}: enter a valid email address`;
 if(q.type==="short"&&q.fmt==="mobile"&&!/^03\d{9}$/.test(s.replace(/[\s-]/g,"")))return`${q.t}: enter an 11-digit mobile number starting with 03`;
 if(q.type==="short"&&q.fmt==="cnic"&&!/^\d{13}$/.test(s.replace(/[\s-]/g,"")))return`${q.t}: enter the 13-digit CNIC`;
 if((q.type==="short"||q.type==="para")&&+q.maxc>0&&s.length>+q.maxc)return`${q.t}: ${+q.maxc} letters at most`;
 if(q.type==="num"){if(q.lo!=null&&q.lo!==""&&+v<+q.lo)return`${q.t}: ${+q.lo} or more`;if(q.hi!=null&&q.hi!==""&&+v>+q.hi)return`${q.t}: ${+q.hi} or less`}
 return""}
XF.read=function(root,qs,prefix){const vals={},missing=[];(qs||[]).forEach(q=>{if(!condMet(q,vals)){vals[q.k]="";return}const v=readOne(root,q,prefix+q.k);vals[q.k]=v;
  if(q.req&&empty(v))missing.push(q.t||"A question");else{const m=bad(q,v);if(m)missing.push(m)}});return{vals,missing}};
function domVal(root,n){const els=[...root.querySelectorAll(`[name="${CSS.escape(n)}"]`)];if(!els.length)return"";const q=els[0].closest(".xf-q");if(q&&q.hidden)return"";
 const e=els[0];if(e.type==="radio"){const c=els.find(x=>x.checked);if(!c)return"";return c.value==="__other"?"Other":c.value}if(e.type==="checkbox")return els.filter(x=>x.checked).map(x=>x.value==="__other"?"Other":x.value);
 return e.value==="__other"?"Other":e.value}
XF.show=function(root){for(let k=0;k<3;k++)root.querySelectorAll(".xf-q[data-xfshow]").forEach(q=>{let c=[];try{c=JSON.parse(q.dataset.xfshow)}catch(e){}q.hidden=!c.every(x=>condVal(domVal(root,x.n),x.v||[]))})};
XF.css=`.xf-box{display:grid;gap:12px}.xf-sec{border:1px solid var(--line);border-radius:10px;padding:12px 14px 14px;margin:0;display:grid;gap:14px;min-width:0}
.xf-sec legend{font-weight:600;padding:0 6px}.xf-q{display:grid;gap:6px;min-width:0}.xf-q[hidden]{display:none}.xf-t{font-weight:600}.xf-t.req::after,.xf-t2.req::after{content:" *";color:var(--err,#A1262F)}
.xf-h{margin:0;font-size:13.5px;color:var(--muted)}.xf-chips,.xf-scale{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.xf-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:6px 12px;background:var(--surface);cursor:pointer;font-size:15px}
.xf-q input:not([type=radio]):not([type=checkbox]),.xf-q select,.xf-q textarea{width:100%;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink)}
.xf-other{margin-top:4px}.xf-gr{display:grid;gap:4px;padding:6px 0;border-bottom:1px solid var(--line)}.xf-gr:last-child{border-bottom:0}`;
window.XF=XF;
})();
