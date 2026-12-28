/* =====================================================================
   P126 · VIEW-ONLY LINK FOR THE MEDICAL SUPERINTENDENT (sql/28_ms_link.sql)
   - An Admin makes the link: PGT attendance → More → "Link for the MS"
     (ms-links, sheetMsLinks), also Settings → Attendance (#set-mslink):
     copy, send on WhatsApp, open, when it was last opened, switch off.
   - `?ms=<key>` opens without signing in (msPublicPage, MSV.on): Daily
     report, Day, Week, Month, Trends. The same drawing and rules as the
     office's own pages (dmsBlock, bioDayHtml, bioIoHtml, bioMonthHtml,
     trHtml), so the figures are always the same.
   - Read only: the database gives only the fields these pages need
     (dme_ms_get, dme_ms_punch); every other request is refused here
     (msGate) and there. isViewer() is true, the menu, search and bell are
     hidden (body.msv), names are plain text, only MS_ACTS buttons work.
   - Live: asked again every minute and when the page is looked at; only
     a stamp comes back when nothing changed. The page is redrawn only
     when something did.
   - Prototype: msLocal() trims the records exactly as the SQL does.
   ===================================================================== */
const MSV={on:false,key:"",label:"",stamp:"",machine:null,at:0,bad:"",busy:false,day:"",real:null};
const MS_TABS=[["report","Daily report"],["day","Day"],["io","Week"],["month","Month"],["trend","Trends"]];
const MS_ACTS=new Set(["brd-print","tr-pdf","tr-refresh","ms-again","close"]);
const msLink=k=>LIVE?`${pubBase()}?ms=${encodeURIComponent(k)}`:`https://dme.ric.example/attendance/${k}`;

{const _v=isViewer;isViewer=function(){return MSV.on||_v()}}
{const _p=parse;parse=function(){return MSV.on?{v:"bio",id:null}:_p()}}
{const _q=uxQbar;uxQbar=function(){if(MSV.on){const q=document.getElementById("qbar");if(q)q.remove();document.body.classList.remove("has-qbar");return}return _q()}}

/* ---------- what the link gives: the same trimming as dme_ms_get ---------- */
const MS_F={pgts:["id","name","spec","program","start","dur","override","reg","bioNo","mobile","noRot"],faculty:["id","title","name"],status:["id","pid","status","date"],rots:["id","pid","start","ret","site"],
 trots:["id","pid","start","end","out","place","dept"],sups:["id","pid","fid","from","to"],leaves:["id","pid","type","start","end"],bioduty:["id","pid","d","k","n","src","rev"],bioex:["id","pid","date","why"],
 biorev:["id","v","spec","from","to","sentAt","ansAt","ansBy","closed"]};
const MS_BIO=["day","start","grace","off","early","dup","min","mc","duties","dept","auto","xs","brd"];
const msPick=(o,ks)=>{const r={};ks.forEach(k=>{if(o&&o[k]!==undefined)r[k]=JSON.parse(JSON.stringify(o[k]))});return r};
function msLocal(db){const rows=[];Object.keys(MS_F).forEach(c=>(db[c]||[]).forEach((x,i)=>{if(c==="biorev"&&x.v!==4||c==="pgts"&&x.reg!=="Verified")return;const d=msPick(x,MS_F[c]);if(c==="biorev"&&x.applied)d.applied=msPick(x.applied,["at","by","pc","abs"]);rows.push({coll:c,id:String(x.id||c+i),ord:i,data:d})}));
 const S=db.settings||{};rows.push({coll:"meta",id:"settings",ord:0,data:{...msPick(S,["bioHol","hols","leave_recent"]),bio:msPick(S.bio||{},MS_BIO)}},{coll:"meta",id:"specs",ord:0,data:db.specs||[]},{coll:"meta",id:"sites",ord:0,data:db.sites||[]});return rows}
function msDb(rows){const d=rowsToDb(rows.map(r=>({updated_at:"",deleted:false,...r})));
 d.settings=d.settings||{};d.settings.bio=d.settings.bio||{};if(d.settings.leave_recent==null)d.settings.leave_recent=0;d.specs=d.specs||[];d.sites=d.sites||[];
 d.staff=[{name:"Medical Superintendent",desig:"",role:"Viewer",sections:["pgts"]}];d.exitTypes=[];d.certCfg={};d.leaveTypes=[];return d}

/* only the two read requests of the link leave this page */
function msGate(sb){const no=n=>Promise.resolve({data:null,error:{message:`view only (${n})`}});
 return{rpc:(n,a)=>n==="dme_bio_get"?sb.rpc("dme_ms_punch",{p_key:MSV.key,p_from:a.p_from,p_to:a.p_to}):no(n),from:()=>{throw new Error("view only")},auth:{getSession:()=>Promise.resolve({data:{}})}}}

/* ---------- opening the link ---------- */
async function msPublicPage(key){MSV.key=String(key||"");MSV.real=SYNC.sb;
 /* a shortcut on the home screen keeps this address instead of opening the office's sign-in page */
 document.querySelectorAll('link[rel="manifest"]').forEach(l=>l.remove());
 if(!document.querySelector('meta[name="robots"]'))document.head.insertAdjacentHTML("beforeend",'<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">');
 let x=null;try{const{data,error}=await MSV.real.rpc("dme_ms_get",{p_key:MSV.key,p_since:null});if(!error)x=data;else if(/dme_ms_get/.test(error.message||""))x={error:"none"}}catch(e){}
 if(!x||!x.ok)return msStop(x?"off":"net");
 msStart(x);clearInterval(MSV.iv);MSV.iv=setInterval(msTick,60000);window.addEventListener("focus",()=>msTick());document.addEventListener("visibilitychange",()=>{if(!document.hidden)msTick()})}
function msStop(why){MSV.on=false;DB=null;clearInterval(MSV.iv);document.body.classList.remove("msv");const q=document.getElementById("overlay");if(q)q.innerHTML="";
 screen(`<div id="ms-off"><h2>${why==="net"?"Cannot connect":"This link is not working"}</h2><p>${why==="net"?"Check the internet connection and try again.":"It may have been switched off or replaced. Please ask the DME&T office for the current link."}</p>${why==="net"?`<div class="actions"><button class="btn primary" onclick="location.reload()">Try again</button></div>`:""}</div>`)}
function msStart(x){MSV.on=true;MSV.label=x.label||"Medical Superintendent";MSV.stamp=x.stamp||"";MSV.machine=x.machine||null;MSV.at=Date.now();MSV.bad="";
 DB=msDb(x.rows||[]);ME="Medical Superintendent";if(LIVE)SYNC.sb=msGate(MSV.real);SYNC.on=false;
 document.body.classList.remove("solo");document.body.classList.add("msv");document.title="PGT attendance · RIC";
 if(!MS_TABS.some(t=>t[0]===UI.msTab))UI.msTab="report";UI.bioView="day";UI.bioSp="";UI.bioQ="";UI.bioWh="";UI.bioF="All";UI.brWeekly=false;UI.bioD=iso(TODAY);UI.brD=msLastDay();MSV.day=iso(TODAY);MSV.last=UI.brD;
 route={v:"bio",id:null};render()}
const msSame=(a,b)=>a.length===b.length&&(!a.length||a[a.length-1].t===b[b.length-1].t&&a[a.length-1].u===b[b.length-1].u);
async function msTick(){if(!MSV.on||MSV.busy||document.hidden||Date.now()-MSV.at<20000)return;MSV.busy=true;let draw=false;
 try{const{data:x,error}=await MSV.real.rpc("dme_ms_get",{p_key:MSV.key,p_since:MSV.stamp});if(error)throw error;
  if(!x||x.error==="not_found")return msStop("off");if(!x.ok)throw new Error("no answer");
  if(!x.same){DB=msDb(x.rows||[]);MSV.stamp=x.stamp||"";MSV.label=x.label||MSV.label;draw=true}
  MSV.machine=x.machine||MSV.machine;
  /* new punches, without the "Loading" line in between */
  const k=BIO.key,[a,b]=String(k||"").split("|");
  if(b&&!BIO.busy&&bioAdd(b,1)>=iso(TODAY)){const{data:p,error:e2}=await SYNC.sb.rpc("dme_bio_get",{p_from:a,p_to:b});if(e2||!p||p.error)throw new Error("punches");
   if(BIO.key===k&&!BIO.busy){const was=BIO._raw&&BIO.rows===BIO._dd?BIO._raw:BIO.rows;if(!msSame(was,p.rows||[])){BIO.rows=p.rows||[];draw=true}BIO.at=Date.now();BIO.err=""}}
  MSV.at=Date.now();MSV.bad=""}
 catch(e){MSV.bad=String(e.message||e)}
 finally{MSV.busy=false}
 if(!MSV.on)return;
 /* a new day: a page left on "today" or "yesterday" moves on with it */
 const t=iso(new Date(new Date().toDateString()));if(t!==MSV.day){if(UI.bioD===MSV.day)UI.bioD=t;if(TODAY<P(t))TODAY.setTime(P(t).getTime());if(UI.brD===MSV.last)UI.brD=msLastDay();MSV.last=msLastDay();MSV.day=t;draw=true}
 const a=document.activeElement;if(draw&&!(a&&a.closest&&a.closest("main input,main select")))render();else{const l=document.getElementById("ms-live");if(l)l.outerHTML=msLiveLine()}}

/* ---------- the page ---------- */
const msOff=D=>holIs(D)?holLabel(D):bioCfg().off.includes(P(D).getDay())?"Weekly off":"";
/* the report opens on the last day with duty, not on a Sunday or a holiday */
function msLastDay(){let D=brdYest();for(let i=0;i<14&&msOff(D);i++)D=bioAdd(D,-1);return msOff(D)?brdYest():D}
const msAgo=t=>{const n=Math.round((Date.now()-Date.parse(t))/60000);return n<1?"just now":n<60?n+" min ago":fdt(t)};
function msLiveLine(){const m=MSV.machine||{},hm=new Date(MSV.at).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}),old=m.seen?Date.now()-Date.parse(m.seen)>45*60000:!!LIVE;
 return`<div class="ms-live${MSV.bad||old?" warn":""}" id="ms-live"><i aria-hidden="true"></i><span>${MSV.bad?`Not connected. Figures as at ${hm}; trying again.`:`Live · updated ${hm}`}</span>${m.seen?`<span class="subt">Fingerprint machine last read ${msAgo(m.seen)}${old?". Today's figures may be behind":""}</span>`:""}</div>`}
/* today so far, from the punches already loaded */
function msNow(){const D=iso(TODAY),R=brdAll(()=>bioDay(D).rows).filter(r=>r.p&&(!UI.bioSp||r.p.spec===UI.bioSp)),n=k=>R.filter(k).length;
 const off=msOff(D);
 if(off)return`<button type="button" class="ms-now" data-mstab="day" id="ms-now"><b>Today</b><span>${esc(off)}: no duty</span></button>`;
 const ni=n(r=>r.st==="Not in yet"),T=[[n(r=>r.st==="Present"),"on time","ok"],[n(r=>r.st==="Late"),"late","warn"],[n(r=>r.st==="Absent"),"no punch","bad"],...(ni?[[ni,"not in yet",""]]:[]),[n(r=>mcIsLeave(r)),"on leave",""]];
 return`<button type="button" class="ms-now" data-mstab="day" id="ms-now"><b>Today so far</b>${T.map(([v,l,c])=>`<span class="${v?c:""}"><b>${v}</b> ${l}</span>`).join("")}<span class="ms-go">See today ›</span></button>`}
function msReport(){const y=brdYest();if(UI.brD>y)UI.brD=y;const D=UI.brD,[a,b]=brdRange();
 const off=msOff(D);
 if(!bioHave(a,b))return`<div class="panel"><p class="subt" style="margin:0">${BIO.err?"Could not read the records. Trying again in a minute.":"Loading…"}</p></div>`;
 const wait=brdSpecs().filter(s=>brdPending(s,D)&&(!UI.bioSp||s===UI.bioSp));
 const rep=xsWith(UI.bioSp,()=>brdAll(()=>dmsBlock(D,mcGroups(D,D),xsMonth(D,D),false)));
 return msNow()+`<div class="panel" id="ms-rep" style="display:grid;grid-template-columns:minmax(0,1fr);gap:10px"><div class="toolbar" style="flex-wrap:wrap;gap:8px"><h3 style="margin:0;flex:1 1 auto">Daily report · ${brdLong(D)}${UI.bioSp?` · ${esc(UI.bioSp)}`:""}</h3>${off||wait.length?"":`<button class="btn small" data-act="brd-print">Print or save as PDF</button>`}</div>
  ${off?`<p class="dms-none">${esc(off)}: no duty this day.</p>`:`${wait.length?`<div class="flag" id="ms-wait" style="margin:0">Not final yet: ${wait.map(esc).join(", ")} ${wait.length===1?"is":"are"} still confirming who was post-call. Some of those marked absent may change.</div>`:""}${rep}`}</div>`}
function msRepNav(){const y=brdYest(),D=UI.brD>y?y:UI.brD;return`<span class="dstep"><button class="btn small" data-msd="-1" aria-label="Day before">‹</button><input type="date" id="ms-date" value="${D}" max="${y}" aria-label="Choose a day"><button class="btn small" data-msd="1" aria-label="Next day" ${D>=y?"disabled":""}>›</button></span>${D!==msLastDay()?`<button class="btn small" data-msd="0">Last working day</button>`:""}`}
/* names are plain text here, and nothing links to the office's pages */
const msPlain=h=>h.replace(/<a\b[^>]*\bhref="#[^"]*"[^>]*>([\s\S]*?)<\/a>/g,"$1");
function msHtml(){const v=UI.msTab,SP=bioSpecList();if(UI.bioSp&&!SP.some(x=>x[0]===UI.bioSp))UI.bioSp="";
 const total=SP.reduce((a,x)=>a+x[1],0);
 const head=`<div class="head"><div><h2>PGT attendance</h2><p>For the ${esc(MSV.label)}, Rawalpindi Institute of Cardiology. View only.</p></div>${msLiveLine()}</div>`;
 const specs=`<div class="att-row"><span class="att-lbl">Department</span><div class="att-specs" role="group" aria-label="Department"><button class="chip" data-biosp="" aria-pressed="${!UI.bioSp}">All<span class="c">${total}</span></button>${SP.map(([s,n])=>`<button class="chip" data-biosp="${esc(s)}" aria-pressed="${UI.bioSp===s}">${esc(s)}<span class="c">${n}</span></button>`).join("")}</div></div>`;
 const tabs=`<div class="att-row"><span class="att-lbl">Show</span><div class="att-tabs" role="tablist">${MS_TABS.map(([k,l])=>`<button role="tab" data-mstab="${k}" aria-pressed="${v===k}" aria-selected="${v===k}">${l}</button>`).join("")}</div></div>`;
 const nav=v==="day"?bioDayNav():v==="io"?bioIoNav():v==="month"?bioMonthNav():v==="report"?msRepNav():"";
 const ctl=nav?`<div class="att-row att-ctl"><span class="att-lbl">${v==="day"||v==="report"?"Day":v==="io"?"Week":"Month"}</span>${nav}${v==="report"?"":`<span class="att-fl"><input type="search" id="bio-q" placeholder="Find a PGT" value="${esc(UI.bioQ)}" aria-label="Find a PGT"></span>`}</div>`:"";
 const S=specNames(1).filter(s=>SP.some(x=>x[0]===s)),u=mcHHMM(bioMin(mcUsualStart())+mcUsualGrace()),diff=S.filter(s=>mcBy(s)!==u);
 const rule=nav&&mcOn()?`<p class="subt" style="margin:0" id="ms-rule">On time if in by <b>${u}</b>${diff.length?` (${diff.map(s=>`${esc(s)} ${mcBy(s)}`).join(", ")})`:""}; late after that; no punch on a duty day is absent.</p>`:"";
 const body=v==="day"?bioDayHtml():v==="io"?bioIoHtml():v==="month"?bioMonthHtml():v==="trend"?trHtml():msReport();
 return head+`<div class="panel att-bar">${specs}${tabs}${ctl}${rule}</div>`+msPlain(["day","io","month"].includes(v)?bioLvTags(body):body)}
{const _v=vBio;vBio=function(){return MSV.on?msHtml():msHeadBtn(_v())}}

/* only the buttons of this page; everything else is quiet */
window.addEventListener("click",e=>{if(!MSV.on||!e.target.closest)return;const t=e.target;
 const a=t.closest('a[href^="#"]'),b=t.closest("[data-act],[data-export],[data-go-home]");
 if(a||b&&!(b.dataset.act&&MS_ACTS.has(b.dataset.act))&&b.dataset.export!=="trend"){e.preventDefault();e.stopImmediatePropagation();return}
 const m=t.closest("[data-mstab]");if(m){e.preventDefault();e.stopImmediatePropagation();UI.msTab=m.dataset.mstab;if(["day","io","month"].includes(UI.msTab))UI.bioView=UI.msTab;if(m.id==="ms-now")UI.bioD=iso(TODAY);render();if(m.id==="ms-now")window.scrollTo(0,0);return}
 const d=t.closest("[data-msd]");if(d){e.preventDefault();e.stopImmediatePropagation();const n=+d.dataset.msd,y=brdYest();UI.brD=n?bioAdd(UI.brD,n):msLastDay();if(UI.brD>y)UI.brD=y;return render()}
 if(b&&b.dataset.act==="brd-print"){e.preventDefault();e.stopImmediatePropagation();return msPrint()}},true);
document.addEventListener("change",e=>{if(!MSV.on||!e.target||e.target.id!=="ms-date"||!e.target.value)return;UI.brD=e.target.value>brdYest()?brdYest():e.target.value;render()});
/* the printout follows the department chosen at the top */
function msPrint(){const s=UI.bioSp;if(!s)return UI.xsDep="",brdPrint(UI.brD);
 const w=window.open("","_blank");if(!w)return toast("Allow pop-ups to print");const D=UI.brD;
 const body=xsWith(s,()=>`<p class="for">For: the Medical Superintendent, Rawalpindi Institute of Cardiology</p>`+brdAll(()=>dmsBlock(D,mcGroups(D,D),xsMonth(D,D),true)));
 w.document.write(xsDoc(`PGT daily attendance ${D} - ${s}`,`PGT daily attendance · ${esc(s)} · ${brdLong(D)}`,`Morning check-in · printed ${fd(iso(TODAY))}`,body).replace("</style>",DMS_CSS+"</style>"));w.document.close()}

/* ---------- the office: make the link, send it, switch it off ---------- */
const MSL={L:null,err:"",busy:false};
const msHeadBtn=h=>isAdmin()&&!isViewer()?h.replace('<summary class="btn small" aria-label="More actions">More ▾</summary><div class="more-pop">','$&<button class="btn small" data-act="ms-links">Link for the MS</button>'):h;
async function msApi(n,a){if(LIVE){const{data,error}=await SYNC.sb.rpc(n,a||{});if(error)return{error:/could not find|does not exist|schema cache/i.test(error.message||"")?"none":error.message};return data||{error:"no answer"}}
 const L=DB.msLinks||(DB.msLinks=[]);if(n==="dme_ms_links")return{links:L};
 if(n==="dme_ms_link_new"){const k=(brevKey()+brevKey()+brevKey()).slice(0,64);L.push({id:Date.now(),key:k,label:a.p_label||"Medical Superintendent",created:new Date().toISOString(),by:ME,seen:null,opens:0});persist();return{ok:true,key:k}}
 const i=L.findIndex(x=>x.id===a.p_id);if(i>=0)L.splice(i,1);persist();return{ok:true}}
async function msLoadLinks(){try{const x=await msApi("dme_ms_links");MSL.L=x.links||null;MSL.err=x.error||""}catch(e){MSL.L=null;MSL.err="Could not connect. Try again."}msBox()}
function msBox(){const b=document.getElementById("ms-box");if(b)b.innerHTML=msBoxHtml()}
const msText=k=>`Respected Medical Superintendent,\nThis link shows the attendance of the postgraduate trainees at RIC, live: the daily report, each day, week and month, and the trends. No sign-in is needed; it is for viewing only.\n${msLink(k)}\nIt is meant for your office only; please do not forward it.\nDME&T office, RIC`;
function msBoxHtml(){if(MSL.err==="none")return`<div class="flag">The database is not ready for this yet. Run <b>28_ms_link.sql</b> once in the Supabase SQL editor, then open this again.</div>`;
 if(MSL.err)return`<div class="flag">${esc(MSL.err)}</div>`;if(!MSL.L)return`<p class="subt" style="margin:0">Loading…</p>`;
 return`${MSL.L.map(x=>`<div class="ms-lk" data-mslk="${esc(x.id)}"><div><b>${esc(x.label)}</b><div class="subt">Made ${fd(dDay(x.created))} · ${x.seen?`last opened ${fdt(x.seen)}, ${x.opens} time${x.opens===1?"":"s"} in all`:"not opened yet"}</div></div>
   <input readonly class="linkbox" value="${esc(msLink(x.key))}" aria-label="Link" onclick="this.select()">
   <div class="actions" style="justify-content:flex-start"><button type="button" class="btn small primary" data-act="ms-copy" data-k="${esc(x.key)}">Copy link</button><a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msText(x.key))}">Send on WhatsApp</a>${LIVE?`<a class="btn small" target="_blank" rel="noopener" href="${esc(msLink(x.key))}">Open it</a>`:""}<button type="button" class="btn small danger" data-act="ms-del" data-id="${esc(x.id)}">Switch off</button></div></div>`).join("")||`<p style="margin:0">No link yet.</p>`}
  <div class="ms-new"><label class="f">For whom<input id="ms-lb" value="${MSL.L.length?"":"Medical Superintendent"}" placeholder="e.g. Medical Superintendent" maxlength="80"></label><button type="button" class="btn${MSL.L.length?"":" primary"}" data-act="ms-new">${MSL.L.length?"Make another link":"Make the link"}</button></div>`}
function sheetMsLinks(){MSL.L=null;MSL.err="";openSheet("Link for the MS",`<p style="margin:0">A view-only page of PGT attendance: the daily report, each day, week and month, and the trends. It is live and needs no sign-in.</p>
  <p class="subt" style="margin:0">It shows PGTs' names, departments, supervisors, mobile numbers (as in the daily report), attendance, and leave (type and dates, not the reason). Nothing can be changed from it, and no other page or record can be opened. Anyone who has the link can see it, so send it only to the MS; if it goes to someone else, switch it off here and make a new one.</p><div id="ms-box" style="display:grid;gap:12px">${msBoxHtml()}</div>`,()=>true,"Done");msLoadLinks()}
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest('[data-act^="ms-"]');if(!b||!DB||MSV.on||isViewer()||!isAdmin())return;const a=b.dataset.act;e.preventDefault();
 if(a==="ms-links")return sheetMsLinks();
 if(a==="ms-copy"){try{await navigator.clipboard.writeText(msLink(b.dataset.k));toast("Link copied")}catch(x){const i=b.closest(".ms-lk").querySelector("input");i.select();toast("Press and hold the link to copy it")}return}
 if(MSL.busy)return;
 if(a==="ms-new"){const l=(document.getElementById("ms-lb").value||"").trim()||"Medical Superintendent";MSL.busy=true;b.disabled=true;let x;try{x=await msApi("dme_ms_link_new",{p_label:l})}catch(z){x={error:"Could not connect. Try again."}}MSL.busy=false;
  if(!x.ok){MSL.err=x.error==="too_many"?"There are 20 links already. Switch one off first.":x.error;return msBox()}log(`View-only attendance link made for: ${l}`,"bio");toast("Link made");return msLoadLinks()}
 if(a==="ms-del"){if(b.dataset.armed!=="1"){b.dataset.armed="1";b.textContent="Tap again to switch off";return}
  const o=(MSL.L||[]).find(z=>String(z.id)===b.dataset.id);MSL.busy=true;let x;try{x=await msApi("dme_ms_link_del",{p_id:+b.dataset.id})}catch(z){x={error:"Could not connect. Try again."}}MSL.busy=false;
  if(!x.ok&&x.error!=="not_found"){toast("Could not switch it off. Try again.");return}log(`View-only attendance link switched off: ${o?o.label:""}`,"bio");toast("Link switched off");return msLoadLinks()}});
/* Settings → Attendance */
{const _b=bioSetPanel;bioSetPanel=function(){const h=_b.apply(this,arguments);return typeof ZK_IN!=="undefined"&&ZK_IN||!isAdmin()?h:h+`<div class="panel" id="set-mslink" style="display:grid;gap:10px"><h3 style="margin:0">Link for the MS</h3><p class="subt" style="margin:0">A view-only page with the daily report, the attendance and the trends, live, without signing in.</p><div class="actions" style="justify-content:flex-start"><button class="btn small" data-act="ms-links">Open</button></div></div>`}}
{const g=ST_GROUPS.find(x=>x[0]==="bio");if(g&&!g[3].includes("set-mslink"))g[3].push("set-mslink")}

if(!document.getElementById("p126-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p126-css">
body.msv .sidenav,body.msv .navbtn,body.msv .navscrim,body.msv .topq,body.msv .topsearch,body.msv #userbox,body.msv .proto,body.msv #qbar,body.msv .bellbtn{display:none!important}
body.msv .shell{display:block}body.msv main{max-width:1240px;margin:0 auto}body.msv .appbar [data-go-home]{cursor:default}
.ms-live{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:14px;font-weight:600;color:var(--ok)}.ms-live .subt{font-weight:400}.ms-live i{width:9px;height:9px;border-radius:50%;background:currentColor;flex:none}.ms-live.warn{color:var(--warn)}
.ms-now{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px;width:100%;text-align:left;font:inherit;color:inherit;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 16px;cursor:pointer}
.ms-now span b{font-family:var(--f-display);font-size:19px}.ms-now .ok b{color:var(--ok)}.ms-now .warn b{color:var(--warn)}.ms-now .bad b{color:var(--bad)}.ms-now .ms-go{margin-left:auto;color:var(--muted);font-size:14px}
.ms-lk{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;border:1px solid var(--line);border-radius:12px;padding:12px}.ms-lk .linkbox{width:100%;font-family:var(--f-mono);font-size:12.5px}
.ms-new{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.ms-new .f{flex:1 1 200px}
@media(max-width:700px){.ms-now{gap:4px 14px;padding:10px 14px}.ms-now>b{flex:1 1 100%}.ms-now .ms-go{margin-left:0}body.msv .att-tabs{flex-wrap:nowrap}body.msv .att-tabs button{flex:1 1 auto;padding-left:4px;padding-right:4px;font-size:14.5px}}
</style>`);
