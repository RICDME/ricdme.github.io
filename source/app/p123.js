
/* =====================================================================
   P123 · NO BLINKS
   What still flickered after p121, found by recording the screen frame by
   frame, and what was done:
   - Another page: the old page went, an empty one showed for a moment and
     the new one faded in from nothing. A page now arrives almost solid and
     settles (FX_RISE, p70); numbers count up and bars grow only the first
     time a page is opened in a visit.
   - The menu's names vanished while the pill passed (p122, extra12.css).
   - The menu on a computer jumped open and shut: it now slides, and the
     page slides with it (`navToggle`).
   - Side panels: no blur behind them (it flashed and was slow), they start
     fully off the screen; the closing picture is prepared beforehand
     (`fxRoot`); let go of a panel you are swiping and it carries on from
     where it is; on a phone the keyboard no longer jumps up while the
     panel is still coming in.
   - A tap outside a side panel closes it when nothing was typed; if
     something was, the panel stays and says so.
   - A tapped button keeps its words unless the wait is longer than a third
     of a second; the gold line at the top likewise.
   - A PGT's page is worked out three times faster when the punches arrive.
   No SQL.
   ===================================================================== */
{const _c=uxCountUp,seen=new Set();uxCountUp=function(){if(lkSplash())return;const k=route.v+"-"+(route.id||"");if(seen.has(k))return;seen.add(k);return _c.apply(this,arguments)}}

/* a PGT's page asked for the same two months of everyone's attendance five times over: once each is enough for one drawing */
const NBM={m:null,rows:null};
{const _m=bioMonthRows;bioMonthRows=function(k){if(!NBM.m||route.v!=="pgt")return _m.apply(this,arguments);if(NBM.rows!==BIO.rows){NBM.m.clear();NBM.rows=BIO.rows}if(!NBM.m.has(k))NBM.m.set(k,_m.apply(this,arguments));return NBM.m.get(k)}}
{const _r=render;render=function(){const was=NBM.m;NBM.m=new Map();NBM.rows=BIO.rows;try{return _r.apply(this,arguments)}finally{NBM.m=was}}}

/* ---------- the menu on a computer ---------- */
{const _n=navToggle;let cur=null;navToggle=function(){const wide=matchMedia("(min-width:1100px)").matches,nav=document.querySelector(".sidenav"),m=document.getElementById("main");
 if(!wide||!nav||!m||!fxOn())return _n.apply(this,arguments);
 if(cur){cur.forEach(a=>a&&a.cancel());cur=null}const B=document.body,o={duration:340,easing:"cubic-bezier(.3,.8,.3,1)"};B.classList.remove("nav-leaving");
 const was=m.getBoundingClientRect().left,nr=nav.getBoundingClientRect(),top=nav.scrollTop;_n.apply(this,arguments);const hide=B.classList.contains("navcollapsed"),now=m.getBoundingClientRect().left;let a;
 if(hide){B.style.setProperty("--nl-t",nr.top+"px");B.style.setProperty("--nl-w",nr.width+"px");B.style.setProperty("--nl-h",nr.height+"px");B.classList.add("nav-leaving");nav.scrollTop=top;
  a=fxAnim(nav,[{transform:"none"},{transform:"translateX(-102%)"}],o);const end=()=>{B.classList.remove("nav-leaving");["t","w","h"].forEach(k=>B.style.removeProperty("--nl-"+k));if(!B.getAttribute("style"))B.removeAttribute("style")};if(a){a.onfinish=end;a.oncancel=end}else end()}
 else a=fxAnim(nav,[{transform:"translateX(-102%)"},{transform:"none"}],o);
 const b=Math.abs(was-now)>1?fxAnim(m,[{transform:`translateX(${was-now}px)`},{transform:"none"}],o):null;cur=[a,b]}}

/* ---------- side panels ---------- */
/* typed: something in the open panel was changed by hand */
const NB={typed:false};
["input","change"].forEach(ev=>document.addEventListener(ev,e=>{if(e.isTrusted&&e.target.closest&&e.target.closest("#sheetform"))NB.typed=true},true));
{const _o=openSheet;openSheet=function(){NB.typed=false;const r=_o.apply(this,arguments);
 /* fingers, not a mouse: the keyboard comes when a box is tapped */
 try{if(matchMedia("(pointer:coarse)").matches&&!matchMedia("(any-pointer:fine)").matches){const s=document.querySelector("#overlay .sheet"),a=document.activeElement;if(s&&a&&s.contains(a)&&a.matches("input,select,textarea")){a.blur();s.tabIndex=-1;s.focus({preventScroll:true})}}}catch(e){}return r}}
document.addEventListener("click",e=>{const c=e.target;if(!c.matches||!c.matches("#overlay>.scrim:not(.nt-scrim)"))return;const s=document.querySelector("#overlay>.sheet");
 if(!s){document.getElementById("overlay").innerHTML="";return}
 if(!NB.typed)return closeSheet();fxAnim(s,[{transform:"none"},{transform:"translateX(-9px)"},{transform:"none"}],{duration:260,easing:"ease-in-out"});toast("Not saved yet. Press Save, or Close to leave it.")});
/* a panel being swiped goes on from where the finger left it (before p118's touchend) */
{const k=FX_LEAVE.sheet[0];let d=0;
 document.addEventListener("touchend",()=>{const s=document.querySelector("#overlay>.sheet"),m=s&&/translateX\(([\d.]+)px\)/.exec(s.style.transform);d=m?+m[1]:0;if(d)k[0]={transform:`translateX(${d}px)`}},{capture:true,passive:true});
 window.addEventListener("touchend",()=>{if(!d)return;const s=document.querySelector("#overlay>.sheet");setTimeout(()=>{k[0]={transform:"none"}},0);if(s)fxAnim(s,[{transform:`translateX(${d}px)`},{transform:"none"}],{duration:240});d=0},{passive:true})}
/* the closing picture's styles are read while nothing is happening, not at the first close */
if(fxOn()&&"adoptedStyleSheets" in Document.prototype){const f=()=>{try{fxRoot()}catch(e){}};setTimeout(()=>window.requestIdleCallback?requestIdleCallback(f,{timeout:4000}):f(),3000)}
