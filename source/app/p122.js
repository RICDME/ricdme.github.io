
/* =====================================================================
   P122 · THE LOOK
   One visual layer over every page (light and dark), no change to what the
   pages do or say:
   - Dashboard: a maroon welcome panel (greeting by the time of day, a
     heartbeat line, the buttons), key-number tiles with an icon, "needs
     attention" cards with the number in a tinted square, calendar tiles
     for what is coming up.
   - Top bar like frosted glass, edge to edge; the menu's current page is a
     maroon pill that glides to the next page (also on the phone bar, which
     now floats).
   - Initials beside names in the lists (a drawing only: `data-ini`).
   - Softer cards, one height for buttons in a heading, clearer notices,
     boxes and drop-downs; panels from the side with round corners.
   - Movement: bars and columns grow when a page opens, the part under the
     tabs fades in when a tab or filter is tapped, cards light up softly
     under the mouse. All off with Animations off (`html.fx`, p70).
   Drawings are added after each redraw (`lookDress`), before the page is
   painted (p121). No SQL.
   ===================================================================== */
const LK={seen:new Set(),nav:null,qb:null,tab:0,tabEl:null};
const lkHi=()=>{const h=new Date().getHours();return h<5?"Good night":h<12?"Good morning":h<17?"Good afternoon":"Good evening"};
const lkName=()=>{const n=String(ME||"").trim(),m=n.match(/^((?:Prof\.?\s*)?Dr\.?)\s+(.+)$/i);return m?`${m[1]} ${m[2].split(/\s+/).pop()}`:n};
const LK_ECG='<svg class="hero-ecg" viewBox="0 0 520 90" preserveAspectRatio="xMaxYMid meet" aria-hidden="true"><path d="M0 52H120l14-9 14 9h22l10 8 14-54 16 76 12-30h26l16-12 18 12h70l14-9 14 9h22l10 8 14-54 16 76 12-30h26l16-12 18 12h40"/></svg>';
/* initials, and one of six quiet colours that stays with the name */
const lkIni=s=>{const w=String(s||"").replace(/^(assoc\.?|asst\.?|prof\.?|dr\.?|\s)+/i,"").trim().split(/\s+/).filter(Boolean);return w.length?((w[0][0]||"")+(w.length>1?w[w.length-1][0]:"")).toUpperCase():""};
const lkHue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h%6};
function lookDress(){const m=document.getElementById("main");if(!m)return;
 if(route.v==="overview"){const h=m.querySelector(":scope>.head");if(h&&!h.classList.contains("hero")){h.classList.add("hero");const t=h.querySelector("h2");
   const d=h.querySelector("p");if(d&&d.children.length===0&&ME&&d.textContent.endsWith(" · "+ME))d.textContent=d.textContent.slice(0,-(ME.length+3));
   if(t)t.insertAdjacentHTML("afterend",`<div class="hero-hi">${lkHi()}, ${esc(lkName())}</div>`);h.insertAdjacentHTML("beforeend",LK_ECG)}}
 m.querySelectorAll("a.kpi[href^='#']:not([data-ki])").forEach(a=>{const k=a.getAttribute("href").slice(1).split("-")[0],ic=NAV_ICON[k]||NAV_ICON[({pgt:"pgts",fac:"faculty",ws:"workshops",exam:"exams",task:"tasks",obs:"observers"})[k]];a.dataset.ki=ic?"1":"";if(ic)a.insertAdjacentHTML("beforeend",`<span class="ki" aria-hidden="true">${ic}</span>`)});
 m.querySelectorAll("td .pn:not([data-ini])").forEach(p=>{const td=p.parentElement;if(td.nodeName!=="TD"||td.firstElementChild!==p||(td.firstChild!==p&&String(td.firstChild.textContent).trim())){p.dataset.ini="";return}
  const n=p.textContent.trim(),i=lkIni(n);p.dataset.ini=i;if(i)p.classList.add("pav","pav"+lkHue(n))});
 m.querySelectorAll("tr[data-href^='fac-']>td:first-child:not([data-ini])").forEach(td=>{const n=td.childElementCount?"":td.textContent.trim(),i=lkIni(n);td.dataset.ini=i;if(i)td.classList.add("pav","pav"+lkHue(n))});
 /* the menu's icon beside the page's heading */
 const hd=m.querySelector(":scope>.head:not(.hero)"),h2=hd&&hd.querySelector("h2");if(h2&&h2.parentElement!==hd&&h2.parentElement.parentElement===hd&&!hd.querySelector(".hd-ic")){const cur=(document.querySelector('#nav a[aria-current="page"]')||{getAttribute:()=>""}).getAttribute("href"),ic=cur&&NAV_ICON[cur.slice(1)];if(ic){h2.parentElement.classList.add("hd");h2.parentElement.insertAdjacentHTML("afterbegin",`<span class="hd-ic" aria-hidden="true">${ic}</span>`)}}
 const a=[...m.querySelectorAll(".prof>.avatar:not([class*=pav])")];a.forEach(x=>{const h=x.parentElement.querySelector("h2");x.classList.add("pav"+lkHue(h?h.textContent.trim():x.textContent))})}
{const _t=steadyTidy;steadyTidy=function(){_t();try{lookDress()}catch(e){console.warn(e)}}}

/* ---------- movement ---------- */
const LK_BARS=".dch-meter i,.gl-m i,.pbar i,.seatbar span,.dch-bar",LK_COLS=".dch-cb";
function lookGrow(root){if(!fxOn()||!root)return;let n=0;const vis=el=>{const r=el.getBoundingClientRect();return r.width||r.height?r.top<innerHeight+300:false};
 root.querySelectorAll(LK_BARS).forEach(el=>{if(n>60||!vis(el))return;fxAnim(el,[{transform:"scaleX(0)",transformOrigin:"0 50%"},{transform:"scaleX(1)",transformOrigin:"0 50%"}],{duration:800,delay:120+Math.min(400,n++*22)})});
 root.querySelectorAll(LK_COLS).forEach((el,i)=>{if(vis(el))fxAnim(el,[{transform:"scaleY(0)",transformOrigin:"50% 100%"},{transform:"scaleY(1)",transformOrigin:"50% 100%"}],{duration:700,delay:120+i*30})})}
const lkSplash=()=>{const s=document.getElementById("splash");return!!(s&&!s.classList.contains("out"))};
{let pg=null;const _r=render;render=function(){const w=UI&&route.v==="overview"&&!!document.querySelector("#main .dch-wait"),r=_r.apply(this,arguments);try{const k=route.v+"-"+(route.id||""),m=document.getElementById("main");
  lookGlide();if(k!==pg){pg=k;if(!lkSplash()&&!LK.seen.has(k)){LK.seen.add(k);lookGrow(m)}}
  /* the punches have arrived: only their card grows in */
  else if(w){const c=m.querySelector('.dch[data-dch="bio"]');if(c&&!c.querySelector(".dch-wait")){lookGrow(c);fxAnim(c.querySelector(".dch-rows"),[{opacity:.2},{opacity:1}],{duration:420})}}
  else if(LK.tab&&Date.now()-LK.tab<900){const g=LK.tabEl;LK.tab=0;lookSwap(m,g)}}catch(e){console.warn(e)}return r}}
{const _e=steadyEnter;steadyEnter=function(){_e();try{lookGrow(document.getElementById("main"))}catch(e){}}}
/* a tab or filter: what it changes fades in, the rest stays */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#main .att-tabs button,#main .chips .chip,#main [data-zktab],#main .tabs button");if(!b)return;LK.tab=Date.now();LK.tabEl=[b.className.split(" ")[0],(b.parentElement.className||"").split(" ")[0],b.textContent.trim().slice(0,24)]},true);
function lookSwap(m,g){if(!fxOn())return;const K=[...m.children].filter(c=>!c.hidden);let at=K.findIndex(c=>[...c.querySelectorAll("button,a")].some(b=>b.className.split(" ")[0]===g[0]&&b.textContent.trim().slice(0,24)===g[2]));if(at<0)return;
 const kf=[{opacity:.55},{opacity:1}];K.slice(at+1,at+9).forEach(c=>fxAnim(c,kf,{duration:240,easing:"ease-out"}));
 const own=K[at].querySelector("table tbody");if(own)fxAnim(own,[{opacity:.55},{opacity:1}],{duration:240,easing:"ease-out"})}
/* the menu pill (and the one on the phone bar) glides from the last page to this one */
function lookGlide(){const go=(sel,key,ax)=>{const a=document.querySelector(sel);if(!a){return}const r=a.getBoundingClientRect(),id=a.getAttribute("href"),host=a.parentElement.getBoundingClientRect(),pos={id,x:r.left-host.left,y:r.top-host.top};const was=LK[key];LK[key]=pos;if(!r.width||!was||was.id===id||!fxOn())return;
  const d=ax==="y"?`translateY(${was.y-pos.y}px)`:`translateX(${was.x-pos.x}px)`;if(Math.abs(was.y-pos.y)+Math.abs(was.x-pos.x)<2)return;
  try{a.animate([{transform:d},{transform:"none"}],{duration:340,easing:"cubic-bezier(.3,.8,.3,1)",pseudoElement:"::before"});
   /* the name stays readable until the pill is behind it */
   const ink=getComputedStyle(ax==="y"?document.body:document.querySelector("#qbar .qb-i:not([aria-current])")).color;[a,a.querySelector(".ni")].forEach(x=>x&&x.animate([{color:ink},{color:ink,offset:.3},{color:"#fff"}],{duration:300,easing:"ease-out"}))}catch(e){}};
 go('#nav a[aria-current="page"]',"nav","y");go('#qbar a.qb-i[aria-current]',"qb","x")}
/* cards light up softly where the mouse is */
if(window.matchMedia&&matchMedia("(hover:hover) and (pointer:fine)").matches){let q=0;document.addEventListener("pointermove",e=>{if(q||!fxOn())return;const c=e.target.closest&&e.target.closest(".kpi,.acard,.upi,.hero,.gl-t");if(!c)return;q=requestAnimationFrame(()=>{q=0;const r=c.getBoundingClientRect(),z=+document.documentElement.style.zoom||1;c.style.setProperty("--mx",Math.round((e.clientX-r.left)/z)+"px");c.style.setProperty("--my",Math.round((e.clientY-r.top)/z)+"px")})},{passive:true});
 document.addEventListener("pointerout",e=>{const c=e.target.closest&&e.target.closest(".kpi,.acard,.upi,.hero,.gl-t");if(!c||c.contains(e.relatedTarget))return;c.style.removeProperty("--mx");c.style.removeProperty("--my");if(!c.getAttribute("style"))c.removeAttribute("style")},{passive:true})}
/* the top bar gets its shadow once the page is scrolled */
{const f=()=>document.body.classList.toggle("scrolled",scrollY>6);window.addEventListener("scroll",f,{passive:true});f()}
if(!document.getElementById("p122-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p122-css">/*__LOOK__*/</style>`);
