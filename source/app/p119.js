/* =====================================================================
   P119 · UNDO, CHOOSE THE PHONE BAR BUTTONS
   1. Undo: after you save, remove or move something, the message at the
      bottom has "Undo" for 8 seconds (Ctrl+Z works too while it shows).
      It puts back every record that this one action changed; changes
      that arrived from other people in the meantime are not touched.
      How: the app's own copy of each record as last saved (`UNDO.snap`,
      by "collection|id", kept up to date when others' changes arrive
      through `applyRow`); after each save made within 2 s of a tap the
      records that differ are the action (`undoCapture`). Background
      saves only move the copy on. The audit log, problems and personal
      preferences are never undone.
   2. Phone bar: My preferences → "Buttons on the phone bar": choose the
      three middle buttons (Home and Menu stay). Kept on this device
      (`ric-dme-qbar`).
   No SQL.
   ===================================================================== */
const UNDO={snap:null,ix:{},last:null,restoring:false,queued:false,ms:8000};
const UNDO_SKIP_META=new Set(["errs","uprefs","recent","vcf"]);
const undoKey=r=>r.coll+"|"+r.id;
const undoSkip=r=>r.coll==="audit"||UNDO_SKIP_META.has(r.coll)||(r.coll==="meta"&&UNDO_SKIP_META.has(r.id));
function undoBuild(){if(!DB||typeof dbRows!=="function")return;const s={},ix={};try{dbRows().forEach(r=>{if(undoSkip(r))return;const k=undoKey(r);s[k]=sj(r.data);ix[k]=r.ord})}catch(e){return}UNDO.snap=s;UNDO.ix=ix}
/* the changes since the copy: {key: {old (text or null), now (text or null), ix}} */
function undoDiff(){const ch={},seen=new Set(),s=UNDO.snap;if(!s)return ch;
 dbRows().forEach(r=>{if(undoSkip(r))return;const k=undoKey(r);seen.add(k);const j=sj(r.data);if(s[k]!==j)ch[k]={old:k in s?s[k]:null,now:j,ix:k in UNDO.ix?UNDO.ix[k]:r.ord}});
 Object.keys(s).forEach(k=>{if(!seen.has(k))ch[k]={old:s[k],now:null,ix:UNDO.ix[k]}});return ch}
function undoCapture(){UNDO.queued=false;if(!DB)return;if(!UNDO.snap){undoBuild();return}
 let ch;try{ch=undoDiff()}catch(e){return}const n=Object.keys(ch).length;
 const user=typeof uxUser==="function"?uxUser():false;
 if(n&&user&&!UNDO.restoring){UNDO.last={ch,at:Date.now()};undoOffer()}
 UNDO.restoring=false;Object.keys(ch).forEach(k=>{const c=ch[k];if(c.now===null){delete UNDO.snap[k];delete UNDO.ix[k]}else{UNDO.snap[k]=c.now;if(!(k in UNDO.ix))UNDO.ix[k]=c.ix}})}
function undoQueue(){if(UNDO.queued)return;UNDO.queued=true;setTimeout(undoCapture,0)}
/* saves: SYNC.dirty on the live page, the browser's storage in the prototype */
function undoHook(){try{if(typeof SYNC!=="undefined"&&SYNC&&typeof SYNC.dirty==="function"&&!SYNC.dirty.__undo){const _d=SYNC.dirty;SYNC.dirty=function(){undoQueue();return _d.apply(this,arguments)};SYNC.dirty.__undo=1}}catch(e){}}
try{const _si=Storage.prototype.setItem;if(!_si.__undo){const w=function(k,v){const r=_si.apply(this,arguments);try{if(this===window.localStorage&&typeof KEY!=="undefined"&&k===KEY)undoQueue()}catch(e){}return r};w.__undo=1;Storage.prototype.setItem=w}}catch(e){}
/* others' changes and full loads move the copy on, so Undo never takes them back */
{const _a=applyRow;applyRow=function(r){const x=_a.apply(this,arguments);try{if(UNDO.snap&&r&&!undoSkip(r)){const k=undoKey(r);let d=null;
  if(r.coll==="meta")d=DB[r.id];else{const a=DB[r.coll]||[];d=a.find(z=>String(z.id)===String(r.id))||null}
  if(d==null||r.deleted){delete UNDO.snap[k];delete UNDO.ix[k]}else UNDO.snap[k]=sj(d)}}catch(e){}return x}}
{const _r=rowsToDb;rowsToDb=function(){const x=_r.apply(this,arguments);UNDO.snap=null;UNDO.last=null;return x}}
/* the copy is made before the first tap */
{const _r=render;render=function(){const x=_r.apply(this,arguments);try{undoHook();if(!UNDO.snap&&DB&&DB.pgts)undoBuild()}catch(e){}return x}}
document.addEventListener("pointerdown",()=>{if(!UNDO.snap&&DB&&DB.pgts)undoBuild()},true);

function undoLive(){return UNDO.last&&Date.now()-UNDO.last.at<UNDO.ms}
function undoOffer(){const had=document.querySelector(".toast");if(!had||!had.textContent.trim()||had.classList.contains("fx-out"))toast("Saved");
 const t=document.querySelector(".toast");if(!t)return;t.classList.remove("fx-out");
 if(!t.querySelector("[data-uxundo]")){t.insertAdjacentHTML("beforeend",' <button type="button" class="toast-undo" data-uxundo="1">Undo</button>')}
 t.classList.add("has-undo");clearTimeout(toastT);toastT=setTimeout(()=>{if(typeof fxOn==="function"&&fxOn()){t.classList.add("fx-out");setTimeout(()=>{if(t.classList.contains("fx-out"))t.remove()},240)}else t.remove()},UNDO.ms)}
function undoDo(){if(!undoLive())return false;const ch=UNDO.last.ch;UNDO.last=null;
 const parse=k=>{const i=k.indexOf("|");return[k.slice(0,i),k.slice(i+1)]};
 /* restore in the old order: re-added records go back where they were */
 Object.keys(ch).sort((a,b)=>(ch[a].ix||0)-(ch[b].ix||0)).forEach(k=>{const[coll,id]=parse(k),c=ch[k];
  if(coll==="meta"){if(c.old===null){const v=DB[id];DB[id]=Array.isArray(v)?[]:v&&typeof v==="object"?{}:undefined;if(DB[id]===undefined)delete DB[id]}else DB[id]=JSON.parse(c.old);return}
  const arr=DB[coll]=DB[coll]||[],i=arr.findIndex(x=>String(x.id)===id);
  if(c.old===null){if(i>=0)arr.splice(i,1);return}
  const d=JSON.parse(c.old);if(i>=0){const o=arr[i];Object.keys(o).forEach(q=>{if(!(q in d))delete o[q]});Object.assign(o,d)}else arr.splice(Math.max(0,Math.min(arr.length,c.ix||0)),0,d)});
 UNDO.restoring=true;persist();if(typeof SHEET!=="undefined"&&SHEET&&document.querySelector("#overlay .sheet"))closeSheet();render();
 const t=document.querySelector(".toast");if(t){const b=t.querySelector("[data-uxundo]");if(b)b.remove();t.classList.remove("has-undo")}toast("Undone");
 /* the prototype keeps no sync copy: make sure the capture after this save runs */
 undoQueue();return true}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-uxundo]");if(!b)return;e.preventDefault();e.stopPropagation();if(!undoDo())toast("Too late to undo")},true);
document.addEventListener("keydown",e=>{if(!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey||String(e.key).toLowerCase()!=="z")return;const a=document.activeElement;
 if(a&&(a.matches("input,textarea,select,[contenteditable]")))return;if(!undoLive()||!document.querySelector(".toast [data-uxundo]"))return;e.preventDefault();undoDo()});

/* ---------- 2. choose the phone bar buttons ---------- */
const QB_K="ric-dme-qbar";
const QB_CHOICES=[["tasks","Tasks"],["search","Search"],["bio","Attendance"],["pgts","Register"],["verify","Verify"],["leaves","Leave"],["workshops","Workshops"],["exams","Exams"],["observers","Observers"],["rotating","Rotating"],["messages","WhatsApp"],["calendar","Calendar"],["faculty","Faculty"],["certs","Certificates"]];
function qbPick(){try{const v=localStorage.getItem(QB_K);if(!v)return null;const L=v.split(",").filter(k=>QB_CHOICES.some(c=>c[0]===k));return L.length?L.slice(0,3):null}catch(e){return null}}
{const _q=uxQbarItems;uxQbarItems=function(){const P=qbPick();if(!P)return _q.apply(this,arguments);const ic=k=>typeof NAV_ICON==="object"&&NAV_ICON&&NAV_ICON[k]||NAV_ICON.overview;
 const L=[["overview","Home"]];P.forEach(k=>{if(k==="search"||typeof canSee!=="function"||canSee(k)){const c=QB_CHOICES.find(x=>x[0]===k);L.push([k,c[1]])}});
 return L.map(([k,l])=>({k,l,ic:ic(k)}))}}
/* larger text: the bar grows at most to 1.1 times, so every label fits */
{const _u=uxQbar;uxQbar=function(){const r=_u.apply(this,arguments);try{const q=document.getElementById("qbar");if(q){const z=parseFloat(document.documentElement.style.zoom)||1;q.style.zoom=z>1.1?String(1.1/z):""}}catch(e){}return r}}
document.addEventListener("change",e=>{if(e.target&&e.target.name==="size")setTimeout(()=>{try{uxQbar()}catch(x){}},0)});
Object.assign(QB_OF,{verify:"verify",ws:"workshops",exam:"exams",obs:"observers",cert:"certs",certx:"certs",msg:"messages"});
function qbPrefHtml(){const cur=qbPick()||uxQbarItems().slice(1).map(x=>x.k);const can=k=>k==="search"||typeof canSee!=="function"||canSee(k);
 return `<div class="f" id="qb-pref"><span class="lbl" style="font-weight:600">Buttons on the phone bar</span><span class="subt">Choose 3. Home and Menu are always there. On phones only.</span>
 <div class="qbp-grid">${QB_CHOICES.filter(([k])=>can(k)).map(([k,l])=>`<label class="check2"><input type="checkbox" data-qbk="${k}" ${cur.includes(k)?"checked":""}> ${esc(l)}</label>`).join("")}</div>
 <span class="subt" id="qb-left"></span></div>`}
function qbPrefSync(){const f=document.getElementById("qb-pref");if(!f)return;const B=[...f.querySelectorAll("[data-qbk]")],on=B.filter(b=>b.checked);
 B.forEach(b=>{b.disabled=!b.checked&&on.length>=3});const l=document.getElementById("qb-left");if(l)l.textContent=on.length<3?`Choose ${3-on.length} more.`:""}
{const _p=prefsSheet;prefsSheet=function(){const r=_p.apply(this,arguments);try{const f=document.getElementById("sheetform");if(f&&!document.getElementById("qb-pref")){const a=document.getElementById("fx-pref");if(a)a.insertAdjacentHTML("afterend",qbPrefHtml());else f.insertAdjacentHTML("beforeend",qbPrefHtml());qbPrefSync()}}catch(e){}return r}}
document.addEventListener("change",e=>{const t=e.target;if(!t.matches||!t.matches("#qb-pref [data-qbk]"))return;
 const ks=[...document.querySelectorAll("#qb-pref [data-qbk]")].filter(b=>b.checked).map(b=>b.dataset.qbk);qbPrefSync();
 if(ks.length===3){try{localStorage.setItem(QB_K,ks.join(","))}catch(e){}uxQbar()}});
document.addEventListener("click",e=>{if(e.target.closest('[data-act="prefs-reset"]')){try{localStorage.removeItem(QB_K)}catch(e){}setTimeout(()=>{try{uxQbar()}catch(e){}},0)}},true);

if(!document.getElementById("p119-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p119-css">
.toast.has-undo{display:flex;align-items:center;gap:12px;padding-right:8px}
.toast-undo{border:0;background:none;color:var(--gold);font:inherit;font-weight:700;padding:6px 10px;margin:-4px 0;border-radius:6px;cursor:pointer;letter-spacing:.02em}
.toast-undo:hover,.toast-undo:focus-visible{background:color-mix(in srgb,var(--gold) 22%,transparent);outline:none}
:root[data-theme="dark"] .toast-undo{color:var(--brand-deep)}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .toast-undo{color:var(--brand-deep)}}
.qbp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:4px 10px;margin-top:4px}
.qbp-grid input:disabled+*,.qbp-grid label:has(input:disabled){color:var(--muted)}
</style>`);
