
/* =====================================================================
   P121 · STEADY PAGES (no flicker)
   After a refresh the page used to be drawn in full, thrown away and
   drawn again about a second later when the fingerprint punches arrived,
   and once more for the storage figure. Now:
   1. A redraw of the same page keeps every part that did not change
      (`steadyKeep`): the new page is compared with the one on screen and
      the parts that are the same are put back as they were, with their
      pictures, movement, folds and typing. Only what changed is replaced.
      Runs before the browser paints, so nothing blinks. Works for every
      page, the side menu and the account box.
   2. The page rises in as the start-up screen fades, not hidden behind it
      (`splashHide` replaced); the fonts are ready first (they come from
      this site, build.py). On a refresh the start-up screen is shorter and
      the page opens at the place you were reading.
   3. Finishing touches come before the page is painted, not one frame
      later (`steadyTidy`: the saved order of the dashboard blocks, QR
      buttons, the settings search); the install line on the dashboard is
      there from the first drawing; photographs already fetched show at once.
   No SQL.
   ===================================================================== */
const STEADY={key:null,user:0,on:true,n:{runs:0,kept:0,fresh:0}};
["pointerdown","keydown","click","input","change","submit"].forEach(ev=>document.addEventListener(ev,()=>{STEADY.user=Date.now()},true));
/* parts that draw themselves after the page is written (pictures drawn by code, the camera) are never put back */
const ST_LIVE="canvas,video,audio,iframe,object,[data-nokeep]";
const stIs=(el,q)=>el.matches(q)||!!el.querySelector(q);
function stFields(o,n,quiet){const q="input,textarea,select",A=o.matches(q)?[o]:o.querySelectorAll(q);if(!A.length||quiet)return true;const B=n.matches(q)?[n]:n.querySelectorAll(q);if(A.length!==B.length)return false;
 for(let i=0;i<A.length;i++){const a=A[i],b=B[i];if(a.type==="file"?a.files&&a.files.length:a.type==="checkbox"||a.type==="radio"?a.checked!==b.checked:a.value!==b.value)return false}return true}
function stSame(o,n,quiet){if(o.nodeType!==1||n.nodeType!==1||o.nodeName!==n.nodeName||!o.isEqualNode(n))return false;
 const a=document.activeElement;if(a&&a!==document.body&&n.contains(a))return false;return!stIs(n,ST_LIVE)&&stFields(o,n,quiet)}
/* never look inside a dropdown: taking a choice out and putting it back changes what is chosen */
/* the same block with something different inside: carry its movement and its open folds over, then look inside */
function stPair(o,n,quiet){try{(o.getAnimations?o.getAnimations():[]).forEach(a=>{if(a.constructor===Animation&&a.effect&&a.playState==="running")a.effect.target=n})}catch(e){}
 if(quiet&&n.nodeName==="DETAILS"&&o.open!==n.open)n.open=o.open}
const stKind=e=>e.nodeName+"#"+(e.id||"")+"."+((e.getAttribute("class")||"").split(/\s+/)[0]);
function stWalk(O,N,quiet,depth){let i=0;for(const n of N){if(n.nodeType!==1||!n.parentNode)continue;let hit=-1;
  for(let j=i;j<O.length&&j<i+10;j++)if(stSame(O[j],n,quiet)){hit=j;break}
  if(hit>=0){n.replaceWith(O[hit]);STEADY.n.kept++;i=hit+1;continue}
  const k=stKind(n);for(let j=i;j<O.length&&j<i+4;j++)if(stKind(O[j])===k){hit=j;break}
  STEADY.n.fresh++;if(hit<0)continue;const o=O[hit];i=hit+1;stPair(o,n,quiet);if(depth<9&&!/^(SELECT|DATALIST|svg)$/.test(n.nodeName)&&n.firstElementChild&&o.firstElementChild)stWalk([...o.children],[...n.children],quiet,depth+1)}}
const ST_ROOTS=["main","nav","userbox"];
function steadyKeep(old,snap,quiet){STEADY.n.runs++;
 /* numbers still counting up are compared by their real value */
 const cu=[];ST_ROOTS.forEach(id=>(old[id]||[]).forEach(o=>{(o.matches(".cu")?[o]:[...o.querySelectorAll(".cu")]).forEach(x=>{cu.push([x,x.getAttribute("data-cu"),x.getAttribute("style")]);x.classList.remove("cu");x.removeAttribute("data-cu");x.style.removeProperty("--cu-c");if(!x.getAttribute("style"))x.removeAttribute("style");if(!x.getAttribute("class"))x.removeAttribute("class")})}));
 const M=document.getElementById("main");try{if(typeof OBS_PH==="object")M.querySelectorAll("img[data-obsph]:not([src])").forEach(im=>{const u=OBS_PH[im.dataset.obsph];if(u)im.src=u})}catch(e){}
 ST_ROOTS.forEach(id=>{const el=document.getElementById(id);if(el&&old[id])stWalk(old[id],[...el.children],quiet,0)});
 cu.forEach(([x,d,s])=>{if(!x.isConnected)return;x.classList.add("cu");x.setAttribute("data-cu",d);if(s)x.setAttribute("style",s)});
 try{if(snap&&snap.boxes.length)uxRestore({...snap,focus:null})}catch(e){}}
/* the finishing touches that used to come one frame after the page (dashboard blocks put in order, QR buttons, settings search) */
function steadyTidy(){const t=f=>{try{f()}catch(e){console.warn(e)}};if(route.v==="overview")t(()=>{dashArrange();dmetBrandMarks()});if(route.v==="settings"&&UI.setQ)t(()=>stFind(UI.setQ));t(qrMarkInline)}
{const _r=render;render=function(){const r=_r.apply(this,arguments);if(DB&&DB.pgts)steadyTidy();return r}}
{const _r=render;render=function(){const key=route.v+"-"+(route.id||""),same=STEADY.on&&STEADY.key===key&&!document.body.classList.contains("solo")&&!STEADY.wait;STEADY.key=key;
 if(!same)return _r.apply(this,arguments);
 const old={};ST_ROOTS.forEach(id=>{const el=document.getElementById(id);if(el)old[id]=[...el.children]});let snap=null;try{snap=uxSnap()}catch(e){}
 const quiet=Date.now()-STEADY.user>1200,r=_r.apply(this,arguments);
 /* after the watchers that finish the new page (they run right after this code), before anything is painted */
 STEADY.wait=true;const go=k=>queueMicrotask(()=>k?go(k-1):(()=>{STEADY.wait=false;try{if(STEADY.key===key)steadyKeep(old,snap,quiet)}catch(e){console.warn(e)}})());go(4);return r}}

/* ---------- 2. start-up screen: ready first, then the page rises as it fades ---------- */
const ST_RELOAD=(()=>{try{return((performance.getEntriesByType("navigation")[0]||{}).type)==="reload"}catch(e){return false}})();
const stFonts=()=>{try{if(!document.fonts||!document.fonts.load)return Promise.resolve();return Promise.race([Promise.all(["400 15px","600 15px","700 15px"].map(f=>document.fonts.load(f+' "Source Sans 3"'))),new Promise(r=>setTimeout(r,900))]).catch(()=>{})}catch(e){return Promise.resolve()}};
splashHide=function(){const s=document.getElementById("splash");if(!s||s.dataset.going)return;s.dataset.going="1";const min=ST_RELOAD?350:SPLASH_MIN,wait=Math.max(0,min-(Date.now()-(+s.dataset.at||0)));
 stFonts().then(()=>setTimeout(()=>{if(!s.dataset.going)return;steadyBack();s.classList.add("out");steadyEnter();setTimeout(()=>{if(s.dataset.going)s.remove()},450)},wait))};
function steadyEnter(){const m=document.getElementById("main");if(!m||!fxOn())return;fxStagger([...m.children],{d:520,step:45});try{uxCountUp()}catch(e){}}
/* numbers wait for the start-up screen to go before they count up */
{const _c=uxCountUp;uxCountUp=function(){const s=document.getElementById("splash");if(s&&!s.classList.contains("out"))return;return _c()}}
/* a refresh opens the page where you were reading */
const ST_SCR="dme-scroll";
window.addEventListener("pagehide",()=>{try{if(DB&&DB.pgts&&scrollY>40)sessionStorage.setItem(ST_SCR,JSON.stringify({h:curHash(),y:Math.round(scrollY),t:Date.now()}));else sessionStorage.removeItem(ST_SCR)}catch(e){}});
function steadyBack(){if(!DB||!DB.pgts||STEADY.back)return;STEADY.back=true;try{const s=JSON.parse(sessionStorage.getItem(ST_SCR)||"null");sessionStorage.removeItem(ST_SCR);if(ST_RELOAD&&s&&s.h===curHash()&&Date.now()-s.t<60000&&scrollY<10)scrollTo(0,s.y)}catch(e){}}
try{history.scrollRestoration="manual"}catch(e){}
