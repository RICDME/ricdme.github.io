/* =====================================================================
   P118 · SMOOTHER TO USE
   1. Activity line: a thin gold line under the top bar while a page opens
      or while the app is saving or loading after you tap something
      (`#actbar`; background syncing every 15 s stays quiet).
   2. The button you tapped shows a small spinner while its work goes to
      the database (`.btn.is-busy`; nothing is disabled).
   3. Typing is never lost on a redraw: the box you were typing in keeps
      its focus and cursor when the page is drawn again (`uxKeepFocus`).
   4. Long tables keep their scroll position (down and sideways) when the
      same page is drawn again (`uxKeepScroll`).
   5. Numbers on the dashboard and summary tiles count up when the page
      opens (only the picture: the text in the page is the real number
      from the start, `data-cu`).
   6. Phones: a bar at the bottom (`#qbar`): Dashboard, Tasks (with its
      count), Search, Attendance (or Workshops), Menu. Hidden while typing,
      on the sign-in screen, public forms and the kiosk.
   7. Phones: swipe right to close a side panel; swipe left to close the
      menu.
   8. Look: cards lift a little under the mouse, rows light up, numbers
      line up (tabular figures), softer shadows, tidy scrollbars, a
      clearer focus ring, the button you are on in the phone bar is marked.
   Animations follow My preferences → Animations (`html.fx`, p70).
   No SQL.
   ===================================================================== */
const UX={inflight:0,act:0,page:null,bar:null,barT:null,busy:new Set(),lastBtn:null,lastAt:0,cuDone:new WeakSet()};
const uxPhone=()=>{try{return matchMedia("(max-width:700px)").matches}catch(e){return false}};

/* ---------- 1. activity line ---------- */
function uxBar(){if(UX.bar&&UX.bar.isConnected)return UX.bar;const b=document.createElement("div");b.id="actbar";b.setAttribute("aria-hidden","true");b.innerHTML="<i></i>";document.body.appendChild(b);UX.bar=b;return b}
function uxBarOn(){clearTimeout(UX.barT);const b=uxBar();b.classList.remove("done");if(!b.classList.contains("on")){b.classList.add("on")}}
function uxBarOff(){if(!UX.bar)return;clearTimeout(UX.barT);UX.barT=setTimeout(()=>{if(UX.inflight>0)return;const b=UX.bar;if(!b.classList.contains("on"))return;b.classList.add("done");setTimeout(()=>{if(UX.inflight<=0)b.classList.remove("on","done")},380)},120)}
const uxUser=()=>Date.now()-UX.act<2000;
["pointerdown","keydown","submit","change"].forEach(ev=>document.addEventListener(ev,e=>{if(ev==="keydown"&&!(e.key==="Enter"||e.key===" "))return;UX.act=Date.now();
 if(ev==="pointerdown"){const b=e.target.closest&&e.target.closest("button.btn,a.btn");if(b){UX.lastBtn=b;UX.lastAt=Date.now()}}},true));
if(typeof window.fetch==="function"&&!window.fetch.__ux){const _f=window.fetch;const wf=function(input,init){
  const u=typeof input==="string"?input:input&&input.url||"",m=String((init&&init.method)||(input&&input.method)||"GET").toUpperCase();
  const mine=uxUser()||m!=="GET";const skip=/\/(realtime|sw\.js)|index\.html\?v=|APP_BUILD/.test(u);
  if(!mine||skip)return _f.apply(this,arguments);
  UX.inflight++;uxBarOn();const btn=UX.lastBtn&&Date.now()-UX.lastAt<600&&UX.lastBtn.isConnected?UX.lastBtn:null;if(btn){UX.busy.add(btn);btn.classList.add("is-busy")}
  const end=()=>{UX.inflight=Math.max(0,UX.inflight-1);if(UX.inflight===0){uxBarOff();UX.busy.forEach(x=>x.classList.remove("is-busy"));UX.busy.clear()}};
  let p;try{p=_f.apply(this,arguments)}catch(er){end();throw er}
  return Promise.resolve(p).then(r=>{end();return r},er=>{end();throw er})};
 wf.__ux=1;window.fetch=wf}
setInterval(()=>{if(UX.inflight>0&&UX.bar&&UX.bar.classList.contains("on")&&Date.now()-UX.act>30000){UX.inflight=0;uxBarOff();UX.busy.forEach(x=>x.classList.remove("is-busy"));UX.busy.clear()}},5000);

/* ---------- 3, 4, 5, 6: around every redraw ---------- */
function uxSnap(){const m=document.getElementById("main");if(!m)return null;const a=document.activeElement,s={page:route.v+"-"+(route.id||""),focus:null,boxes:[]};
 if(a&&a!==document.body&&m.contains(a)&&a.id&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){s.focus={id:a.id};try{if(typeof a.selectionStart==="number")s.focus.sel=[a.selectionStart,a.selectionEnd]}catch(e){}}
 m.querySelectorAll(".tblwrap, .tr-scroll, .att-tabs").forEach((el,i)=>{if(el.scrollTop||el.scrollLeft)s.boxes.push({i,k:uxBoxKey(el),t:el.scrollTop,l:el.scrollLeft})});return s}
const uxBoxKey=el=>{const t=el.querySelector("table[id]");return(t?"#"+t.id:"")+"|"+el.className};
function uxRestore(s){if(!s)return;const m=document.getElementById("main");if(!m||s.page!==route.v+"-"+(route.id||""))return;
 if(s.focus){const a=document.activeElement;if(!a||a===document.body||!m.contains(a)){const n=document.getElementById(s.focus.id);if(n&&m.contains(n)&&!n.disabled){try{n.focus({preventScroll:true});if(s.focus.sel&&typeof n.setSelectionRange==="function")n.setSelectionRange(s.focus.sel[0],s.focus.sel[1])}catch(e){}}}}
 if(s.boxes.length){const L=[...m.querySelectorAll(".tblwrap, .tr-scroll, .att-tabs")];s.boxes.forEach(b=>{const el=L[b.i]&&uxBoxKey(L[b.i])===b.k?L[b.i]:L.find(x=>uxBoxKey(x)===b.k);if(el){el.scrollTop=b.t;el.scrollLeft=b.l}})}}
{const _r=render;render=function(){const s=uxSnap();const r=_r.apply(this,arguments);try{uxRestore(s)}catch(e){}
 try{const k=route.v+"-"+(route.id||"");if(k!==UX.page){UX.page=k;uxCountUp()}}catch(e){}
 try{uxQbar()}catch(e){}return r}}
/* a page change shows the line briefly */
window.addEventListener("hashchange",()=>{if(!DB)return;UX.inflight++;uxBarOn();setTimeout(()=>{UX.inflight=Math.max(0,UX.inflight-1);uxBarOff()},260)});

/* ---------- 5. numbers count up ---------- */
function uxCountUp(){if(typeof fxOn==="function"&&!fxOn())return;const m=document.getElementById("main");if(!m)return;
 const L=[...m.querySelectorAll(".kpi .n, .xs-tile b, .dms-tile b, .kpis .n")].filter(el=>!UX.cuDone.has(el)&&el.children.length===0).slice(0,24);
 L.forEach((el,i)=>{const t=el.textContent.trim(),mm=t.match(/^(\D{0,6}?)(\d{1,3}(?:,\d{3})*|\d+)(\.\d)?(%?)$/);if(!mm)return;const pre=mm[1],int=+mm[2].replace(/,/g,""),dec=mm[3]||"",suf=mm[4];if(!int&&!dec)return;
  UX.cuDone.add(el);const val=int+(dec?+dec:0),dur=700+Math.min(300,i*40),t0=performance.now()+i*30,fmt=v=>pre+(dec?v.toFixed(1):Math.round(v).toLocaleString("en-US"))+suf;
  try{el.style.setProperty("--cu-c",getComputedStyle(el).color)}catch(e){}el.classList.add("cu");el.setAttribute("data-cu",fmt(0));
  const step=now=>{if(!el.isConnected)return;const p=Math.min(1,Math.max(0,(now-t0)/dur)),e=1-Math.pow(1-p,3);el.setAttribute("data-cu",fmt(val*e));if(p<1)requestAnimationFrame(step);else{el.classList.remove("cu");el.removeAttribute("data-cu");el.style.removeProperty("--cu-c");if(!el.getAttribute("style"))el.removeAttribute("style")}};requestAnimationFrame(step)})}

/* ---------- 6. phone bar ---------- */
const QB_MENU='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
function uxQbarItems(){const ic=k=>typeof NAV_ICON==="object"&&NAV_ICON&&NAV_ICON[k]||"";const can=k=>typeof canSee!=="function"||canSee(k);
 const L=[["overview","Home"]];if(can("tasks"))L.push(["tasks","Tasks"]);L.push(["search","Search"]);
 if(can("bio"))L.push(["bio","Attendance"]);else if(can("workshops"))L.push(["workshops","Workshops"]);
 return L.map(([k,l])=>({k,l,ic:ic(k)||ic("overview")}))}
const QB_OF={task:"tasks",pgt:"",brev:"bio",brevpre:"bio"};
function uxQbar(){const show=!!(DB&&DB.pgts)&&!!document.querySelector(".sidenav")&&!document.getElementById("loginf")&&!document.body.classList.contains("solo")&&!document.body.classList.contains("kiosk");
 let q=document.getElementById("qbar");if(!show){if(q)q.remove();document.body.classList.remove("has-qbar");return}
 const cur=route.v in QB_OF?QB_OF[route.v]:route.v,items=uxQbarItems();
 const badge=k=>{const a=document.querySelector(`.sidenav a[href="#${k}"] .badge, .sidenav a[href="#${k}"] .nbadge, .sidenav a[href="#${k}"] .cnt`);const n=a?a.textContent.trim():"";return n&&n!=="0"?`<b class="qb-n">${esc(n)}</b>`:""};
 const h=items.map(x=>`<a href="#${x.k}" class="qb-i" data-qb="${x.k}"${cur===x.k?' aria-current="page"':""}><span class="qb-ic">${x.ic}${badge(x.k)}</span><span class="qb-l">${esc(x.l)}</span></a>`).join("")+`<button type="button" class="qb-i" data-act="navtoggle" data-qb="menu" aria-label="Menu"><span class="qb-ic">${QB_MENU}</span><span class="qb-l">Menu</span></button>`;
 if(!q){q=document.createElement("nav");q.id="qbar";q.setAttribute("aria-label","Quick links");document.body.appendChild(q)}
 if(q.innerHTML!==h)q.innerHTML=h;document.body.classList.add("has-qbar")}
/* hidden while typing on a phone (the keyboard is up) */
document.addEventListener("focusin",e=>{if(uxPhone()&&e.target.matches&&!e.target.closest("#overlay")&&e.target.matches("input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select"))document.body.classList.add("ux-typing")});
document.addEventListener("focusout",()=>setTimeout(()=>{const a=document.activeElement;if(!a||!a.matches||!a.matches("input,textarea,select"))document.body.classList.remove("ux-typing")},60));
/* tapping the current page's button again goes back to the top */
document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("#qbar a.qb-i[aria-current]");if(!a)return;e.preventDefault();window.scrollTo({top:0,behavior:typeof fxOn==="function"&&fxOn()?"smooth":"auto"})});

/* ---------- 7. swipe to close on phones ---------- */
{let S=null;document.addEventListener("touchstart",e=>{if(e.touches.length!==1)return;const t=e.touches[0],sh=e.target.closest&&e.target.closest(".sheet"),nav=e.target.closest&&e.target.closest(".sidenav");
  if(!sh&&!(nav&&document.body.classList.contains("navopen")))return;if(e.target.closest("input,textarea,select,.tblwrap,.tr-scroll,canvas,[contenteditable]"))return;S={x:t.clientX,y:t.clientY,el:sh||nav,kind:sh?"sheet":"nav",t:Date.now()}},{passive:true});
 document.addEventListener("touchmove",e=>{if(!S)return;const t=e.touches[0],dx=t.clientX-S.x,dy=t.clientY-S.y;if(Math.abs(dy)>Math.abs(dx)*0.8&&Math.abs(dy)>12){S.el.style.transform="";S=null;return}
  const d=S.kind==="sheet"?Math.max(0,dx):Math.min(0,dx);if(Math.abs(d)>8){S.moved=true;S.el.style.transition="none";S.el.style.transform=`translateX(${d}px)`}},{passive:true});
 document.addEventListener("touchend",e=>{if(!S)return;const t=e.changedTouches[0],dx=t.clientX-S.x,el=S.el,kind=S.kind,fast=Date.now()-S.t<300;S=null;el.style.transition="";
  const far=kind==="sheet"?dx>90||(fast&&dx>50):dx<-80||(fast&&dx<-45);el.style.transform="";if(!far)return;
  if(kind==="sheet"){const c=el.querySelector('[data-act="close"]')||document.querySelector('#overlay .scrim[data-act="close"]');if(c)c.click();else if(typeof closeSheet==="function")closeSheet()}
  else document.body.classList.remove("navopen")},{passive:true})}

if(!document.getElementById("p118-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p118-css">
/* 1. activity line */
#actbar{position:fixed;left:0;right:0;top:env(safe-area-inset-top,0px);height:3px;z-index:60;pointer-events:none;opacity:0;transition:opacity .25s ease}
#actbar i{position:absolute;inset:0 auto 0 0;width:40%;background:linear-gradient(90deg,transparent,var(--gold),var(--brand),var(--gold),transparent);border-radius:2px}
#actbar.on{opacity:1}
#actbar.on i{animation:uxBar 1.1s cubic-bezier(.45,.05,.55,.95) infinite}
#actbar.done i{animation:none;width:100%;left:0;transition:width .3s ease}
#actbar.done{opacity:0;transition:opacity .35s ease .1s}
@keyframes uxBar{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
html:not(.fx) #actbar.on i{animation:none;width:100%;opacity:.7}
/* 2. button spinner */
.btn.is-busy{position:relative;color:transparent!important}
.btn.is-busy>*{visibility:hidden}
.btn.is-busy::after{content:"";position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid currentColor;border-color:var(--brand) transparent var(--brand) transparent;animation:uxSpin .7s linear infinite}
.btn.primary.is-busy::after{border-color:var(--surface) transparent var(--surface) transparent}
@keyframes uxSpin{to{transform:rotate(360deg)}}
html:not(.fx) .btn.is-busy::after{animation-duration:1.6s}
/* 5. count-up: the real number stays in the page; a picture of the moving one is drawn over it */
.cu{position:relative;color:transparent!important}
.cu::after{content:attr(data-cu);position:absolute;left:0;top:0;white-space:nowrap;color:var(--cu-c,var(--ink))}
/* 6. phone bar */
#qbar{display:none}
@media(max-width:700px){
 #qbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:38;background:color-mix(in srgb,var(--surface) 92%,transparent);-webkit-backdrop-filter:saturate(1.4) blur(14px);backdrop-filter:saturate(1.4) blur(14px);border-top:1px solid var(--line);padding:4px 4px calc(4px + env(safe-area-inset-bottom,0px));box-shadow:0 -6px 20px rgba(40,15,18,.06)}
 #qbar .qb-i{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px 4px;border:0;background:none;color:var(--muted);font:inherit;font-size:11px;font-weight:600;text-decoration:none;border-radius:12px;-webkit-tap-highlight-color:transparent;cursor:pointer}
 #qbar .qb-ic{position:relative;display:grid;place-items:center;width:44px;height:28px;border-radius:14px;transition:background-color .25s ease,color .25s ease}
 #qbar .qb-ic svg{width:22px;height:22px}
 #qbar .qb-i[aria-current] {color:var(--brand)}
 #qbar .qb-i[aria-current] .qb-ic{background:var(--brand-soft)}
 #qbar .qb-l{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #qbar .qb-n{position:absolute;top:-4px;right:2px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--bad,#a40000);color:#fff;font-size:10px;line-height:17px;text-align:center;font-weight:700;box-shadow:0 0 0 2px var(--surface)}
 html.fx #qbar .qb-i:active .qb-ic{transform:scale(.9)}
 html.fx #qbar .qb-ic{transition:background-color .25s ease,color .25s ease,transform .18s cubic-bezier(.22,1,.36,1)}
 body.has-qbar main{padding-bottom:calc(84px + env(safe-area-inset-bottom,0px))}
 body.has-qbar .toast{bottom:calc(80px + env(safe-area-inset-bottom,0px))}
 body.has-qbar .totop{bottom:calc(84px + env(safe-area-inset-bottom,0px))}
 body.ux-typing #qbar{display:none}
 body.navopen #qbar{z-index:30}
}
@media print{#qbar,#actbar{display:none!important}}
/* 8. look */
.kpi .n,.kpis .n,td.num,th.num,.num,.dms-tile b,.xs-tile b,.code{font-variant-numeric:tabular-nums}
::selection{background:color-mix(in srgb,var(--brand) 22%,transparent)}
html{scrollbar-gutter:stable}
*{scrollbar-width:thin;scrollbar-color:var(--line2) transparent}
::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-thumb{background:var(--line2);border-radius:10px;border:2px solid transparent;background-clip:padding-box}::-webkit-scrollbar-thumb:hover{background:var(--muted);background-clip:padding-box;border:2px solid transparent}::-webkit-scrollbar-track{background:transparent}
.panel,.kpi{box-shadow:0 1px 2px rgba(40,15,18,.04),0 2px 8px rgba(40,15,18,.035)}
:root[data-theme="dark"] .panel,:root[data-theme="dark"] .kpi{box-shadow:0 1px 2px rgba(0,0,0,.3)}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .panel,:root:not([data-theme="light"]) .kpi{box-shadow:0 1px 2px rgba(0,0,0,.3)}}
button:focus-visible,a:focus-visible,.btn:focus-visible,.chip:focus-visible{outline:2px solid var(--brand);outline-offset:2px;box-shadow:0 0 0 5px color-mix(in srgb,var(--brand) 16%,transparent)}
html.fx tbody tr{transition:background-color .18s ease}
tbody tr:hover>td{background-color:color-mix(in srgb,var(--brand-soft) 45%,transparent)}
html.fx .srow,html.fx .lk-tile,html.fx .dcharts .card,html.fx .tr-fig{transition:transform .22s cubic-bezier(.22,1,.36,1),box-shadow .22s ease,background-color .2s ease,border-color .2s ease}
html.fx .srow:hover{background:var(--sunk)}
html.fx .lk-tile:hover{transform:translateY(-2px);box-shadow:0 8px 18px rgba(40,15,18,.10)}
html.fx .btn.primary:hover:not(:disabled){box-shadow:0 4px 14px color-mix(in srgb,var(--brand) 30%,transparent)}
html.fx .chip:hover:not([aria-pressed="true"]){border-color:var(--brand);color:var(--brand)}
html.fx details>summary::marker{transition:color .2s}
</style>`);
