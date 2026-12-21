/* =====================================================================
   P115 · THE DAILY ATTENDANCE REPORT FOR THE MEDICAL SUPERINTENDENT
   The daily report (PGT attendance → Daily review → Daily report; printout,
   PDF and Excel) is laid out for the MS office to call for explanations:
   1. Absent on the day: every PGT with name, department, programme and year,
      supervisor, mobile, the department's review and absences this month
      (3 or more highlighted).
   2. Late on the day and late 3 or more times this calendar month (the
      threshold is DB.settings.bio.xs.late): in at, minutes late, times late
      this month and the dates. Others late that day are counted, not named.
   3. Department summary: numbers only (PGTs, present on time, late, absent,
      on leave, post-call or excused), with a total.
   Replaces the daily block of p113 (`xsTopHtml` with o.day, wrapped) and
   `brdPrint` (same input); the department sections with every name are
   left out of the printout. Excel: first sheets "Absent", "Late 3+ times",
   "Departments". No SQL.
   ===================================================================== */
function dmsInfo(p){let c=null;try{c=(typeof CUR!=="undefined"&&CUR&&CUR.get&&CUR.get(p.id))||cur(p)}catch(e){}
 const sup=c&&c.sup?(typeof facName==="function"?facName(c.sup):c.sup.name||""):"";
 return{prog:[p.program||"",c&&c.year?"year "+c.year:""].filter(Boolean).join(", "),sup,mob:p.mobile||p.mobile2||""}}
/* the day's figures, by department */
function dmsData(D,G,M){const c=xsCfg(),mon=D.slice(0,7),n=(pid,k)=>{const x=M&&M.get(pid),m=x&&x.m.find(m=>m.mon===mon);return m?m[k]:[]};
 const PC=brdPcAll(D).filter(x=>!XS.dep||x.s===XS.dep),pcN=s=>(PC.find(x=>x.s===s)||{L:[]}).L.length;
 const A=[],L=[],oth=[];
 G.forEach(g=>g.L.forEach(o=>{if(o.abs.length)A.push({o,s:g.s,ab:n(o.p.id,"abs")});
  if(o.late.length){const la=n(o.p.id,"late");(la.length>=c.late?L:oth).push({o,s:g.s,la})}}));
 const by=(a,b)=>specIdx(a.s)-specIdx(b.s)||a.s.localeCompare(b.s)||a.o.p.name.localeCompare(b.o.p.name);A.sort(by);L.sort(by);
 const deps=[...new Set([...G.map(g=>g.s),...PC.map(x=>x.s)])].sort((a,b)=>specIdx(a)-specIdx(b)||a.localeCompare(b));
 const S=deps.map(s=>{const g=G.find(g=>g.s===s),x=g?g.sum:{ok:0,late:0,abs:0,exc:0,lv:0},pc=pcN(s);
  return{s,ok:x.ok,late:x.late,abs:x.abs,lv:x.lv,oth:x.exc+pc,n:(g?g.L.length:0)+pc}});
 const T=S.reduce((t,x)=>{["ok","late","abs","lv","oth","n"].forEach(k=>t[k]+=x[k]);return t},{s:"All departments",ok:0,late:0,abs:0,lv:0,oth:0,n:0});
 return{A,L,oth,S,T,c}}
const dmsPct=(x)=>{const b=x.ok+x.late+x.abs;return b?Math.round((x.ok+x.late)/b*100)+"%":"—"};

function dmsBlock(D,G,M,pr){const{A,L,oth,S,T,c}=dmsData(D,G,M),day=d=>+d.slice(8);
 const nm=p=>pr?`Dr. ${esc(p.name)}`:`<a href="#pgt-${p.id}">Dr. ${esc(p.name)}</a>`;
 const duty=T.ok+T.late+T.abs,pc=v=>duty?Math.round(v/duty*100)+"%":"—";
 const tile=(v,l,cls,p)=>`<div class="dms-tile ${cls||""}"><b>${v}${p?` <i class="dms-pc">${p}</i>`:""}</b><span>${l}</span></div>`;
 const tiles=`<div class="dms-tiles">${tile(T.n,"PGTs")}${tile(T.ok,"present on time","ok",pc(T.ok))}${tile(T.late,"late",T.late?"warn":"",pc(T.late))}${tile(T.abs,"absent",T.abs?"bad":"",pc(T.abs))}${tile(T.lv,"on leave")}${tile(T.oth,"post-call or excused")}</div>
  <p class="dms-pcl" id="dms-pcl">${duty?`Of <b>${duty}</b> PGT${duty===1?"":"s"} on duty: <b>${pc(T.ok+T.late)} present</b> (${pc(T.ok)} on time, ${pc(T.late)} late) and <b>${pc(T.abs)} absent</b>. PGTs on leave, post-call or excused are not counted in these percentages.`:"No PGTs on duty this day."}</p>`;
 const absT=A.length?`<div class="tblwrap"><table id="dms-abs"><thead><tr><th class="num">No.</th><th>Name</th><th>Department</th><th>Programme</th><th>Supervisor</th><th>Mobile</th><th>Department's review</th><th class="num">Absences this month</th></tr></thead><tbody>
  ${A.map(({o,s,ab},i)=>{const I=dmsInfo(o.p),k=ab.length,hi=k>=c.abs;return`<tr${hi?' class="dms-hi"':""}><td class="num">${i+1}</td><td><b>${nm(o.p)}</b></td><td>${esc(s)}</td><td>${esc(I.prog)||"—"}</td><td>${esc(I.sup)||"—"}</td><td class="nowrap">${esc(I.mob)||"—"}</td><td>${o.abs.some(x=>x.c)?"Absent, confirmed by the department":"Not confirmed by the department"}</td><td class="num"><b>${k||1}</b>${k>1?` <span class="subt">(${ab.map(a=>day(a.d)).join(", ")})</span>`:""}${hi?` <span class="dms-tag">${c.abs} or more</span>`:""}</td></tr>`}).join("")}</tbody></table></div>`
  :`<p class="dms-none">No PGT was absent without leave.</p>`;
 const lateT=L.length?`<div class="tblwrap"><table id="dms-late"><thead><tr><th class="num">No.</th><th>Name</th><th>Department</th><th>Programme</th><th>Supervisor</th><th>Mobile</th><th>In at</th><th class="num">Minutes late</th><th class="num">Times late this month</th><th>Dates late</th></tr></thead><tbody>
  ${L.map(({o,s,la},i)=>{const I=dmsInfo(o.p);return`<tr><td class="num">${i+1}</td><td><b>${nm(o.p)}</b></td><td>${esc(s)}</td><td>${esc(I.prog)||"—"}</td><td>${esc(I.sup)||"—"}</td><td class="nowrap">${esc(I.mob)||"—"}</td><td>${esc(o.late[0].t)}</td><td class="num">${o.late[0].m}</td><td class="num"><b>${la.length}</b></td><td>${la.map(a=>day(a.d)).join(", ")}</td></tr>`}).join("")}</tbody></table></div>`
  :`<p class="dms-none">No PGT late on this day has been late ${c.late} or more times this month.</p>`;
 const othL=oth.length?`<p class="subt dms-oth">Also late on this day, but fewer than ${c.late} times this month (not listed): ${oth.length} PGT${oth.length===1?"":"s"}.</p>`:"";
 const row=(x,tot)=>`<tr${tot?' class="tot"':""}><td>${tot?"<b>All departments</b>":esc(x.s)}</td><td class="num">${x.n}</td><td class="num">${x.ok}</td><td class="num">${x.late?`<b class="d-amb">${x.late}</b>`:0}</td><td class="num">${x.abs?`<b class="d-red">${x.abs}</b>`:0}</td><td class="num">${x.lv}</td><td class="num">${x.oth}</td><td class="num">${dmsPct(x)}</td></tr>`;
 const sumT=S.length?`<div class="tblwrap"><table id="dms-sum"><thead><tr><th>Department</th><th class="num">PGTs</th><th class="num">Present on time</th><th class="num">Late</th><th class="num">Absent</th><th class="num">On leave</th><th class="num">Post-call or excused</th><th class="num">Attendance</th></tr></thead><tbody>${S.map(x=>row(x)).join("")}${S.length>1?row(T,true):""}</tbody></table></div>`
  :`<p class="dms-none">No PGTs on duty this day.</p>`;
 return`<div class="dms" id="dms">${tiles}
  <div class="dms-sec dms-a"><h3>1. Absent without leave · ${A.length} PGT${A.length===1?"":"s"}${A.length?" · call for an explanation":""}</h3>${absT}</div>
  <div class="dms-sec dms-l"><h3>2. Late, and late ${c.late} or more times this month · ${L.length} PGT${L.length===1?"":"s"}${L.length?" · call for an explanation":""}</h3>${lateT}${othL}</div>
  <div class="dms-sec dms-s"><h3>3. Department summary</h3>${sumT}
  <p class="subt dms-note">From the fingerprint machine's morning check-in. Attendance = present (on time or late) of PGTs on duty. PGTs on leave, on an approved post-call day off or excused are not counted as absent. PGTs on rotation outside RIC, on a weekly off day or a holiday are not included.</p></div></div>`}

/* the daily block on screen and in the printout */
{const _x=xsTopHtml;xsTopHtml=function(G,M,o){if(!o||!o.day)return _x.apply(this,arguments);try{return dmsBlock(o.day,G,M,!!o.pr)}catch(e){console.error(e);return _x.apply(this,arguments)}}}

const DMS_CSS=`body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.dms{display:block}.dms-tiles{display:flex;gap:0;border:1.5px solid #333;margin:4px 0 8px}.dms-tile{flex:1;padding:5px 8px;border-left:1px solid #bbb}.dms-tile:first-child{border-left:0}
.dms-tile b{display:block;font-size:18px;line-height:1.1}.dms-tile span{font-size:9.5px;color:#444}.dms-tile.bad b{color:#a40000}.dms-tile.warn b{color:#8a5a00}.dms-tile.ok b{color:#1d6b33}.dms-pc{font-style:normal;font-size:12px;font-weight:700}.dms-pcl{font-size:10.5px;margin:-4px 0 6px}
.dms-sec h3{font-size:12.5px;margin:10px 0 4px;padding:3px 6px;border:0;color:#fff;background:#6d1f2b}.dms-a h3{background:#a40000}.dms-l h3{background:#8a5a00}.dms-s h3{background:#333}
#dms-abs td,#dms-late td{font-size:10.5px}tr.dms-hi td{background:#fde8e8}.dms-tag{font-size:9px;font-weight:700;color:#a40000;white-space:nowrap;border:1px solid #a40000;padding:0 3px;margin-left:3px}
.nowrap{white-space:nowrap}.dms-none{font-weight:600;margin:3px 0 6px}.dms-oth,.dms-note{font-size:9.5px}.for{font-weight:700;margin:2px 0}.sig{margin-top:22px;display:flex;justify-content:flex-end}.sig div{text-align:center;border-top:1px solid #333;padding-top:2px;min-width:62mm;font-size:10px}
@page{size:A4 landscape;margin:8mm}`;
function brdPrint(D){if(!brdReady(D))return toast("Approve every department first");
 const d=xsDep(brdSpecs());const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print");return}
 const body=xsWith(d,()=>{const G=brdGroups(D);XS.M=brdAll(()=>xsMonth(D,D));
  try{const R=brdSpecs().filter(s=>!d||s===d).map(s=>brdFind(s,D)).filter(r=>r&&r.applied),by=[...new Set(R.map(r=>String(r.applied.by||"").replace(/@.*/,"")).filter(Boolean))],
    last=R.map(r=>r.applied.at).sort().pop(),ans=R.filter(r=>r.ansAt).map(r=>r.spec+(r.ansBy?` (${r.ansBy})`:""));
   const who=R.length?[`Approved by the DME&T office${by.length?` (${by.join(", ")}${last?`, ${fdt(last)}`:""})`:""}${ans.length?`; departments that replied: ${ans.join(", ")}`:""}.`]:[];
   return`<p class="for">For: the Medical Superintendent, Rawalpindi Institute of Cardiology</p>`+dmsBlock(D,G,XS.M,true)
    +(who.length?`<p class="who">${who.map(esc).join(" ")}</p>`:"")
    +`<div class="sig"><div>Director Medical Education and Training</div></div>`}finally{XS.M=null}});
 w.document.write(xsDoc(`PGT daily attendance ${D}${d?" - "+d:""}`,`PGT daily attendance${d?" · "+esc(d):""} · ${brdLong(D)}`,`Morning check-in · printed ${fd(iso(TODAY))}`,body).replace("</style>",DMS_CSS+"</style>"));
 w.document.close();log(`Daily attendance report printed for ${fd(D)}${d?` (${d})`:""}`,"bio")}

/* Excel: the same three parts first */
{const _e=EXPORTS.brd;EXPORTS.brd=()=>{const r=_e(),D=UI.brD,d=xsDep(brdSpecs());
 const add=xsWith(d,()=>brdAll(()=>{const G=mcGroups(D,D),M=xsMonth(D,D),{A,L,S,T}=dmsData(D,G,M);
  const pers=(o,s)=>{const I=dmsInfo(o.p);return{"Name":"Dr. "+o.p.name,"Department":s,"Programme":I.prog,"Supervisor":I.sup,"Mobile":I.mob,"Machine no.":o.no||""}};
  return[sheetFrom("Absent",A.map(({o,s,ab},i)=>({"No.":i+1,...pers(o,s),"Department's review":o.abs.some(x=>x.c)?"Absent, confirmed by the department":"Not confirmed by the department","Absences this month":ab.length||1,"Dates":ab.map(a=>fd(a.d)).join(", ")}))),
   sheetFrom("Late 3+ times",L.map(({o,s,la},i)=>({"No.":i+1,...pers(o,s),"In at":o.late[0].t,"Minutes late":o.late[0].m,"Times late this month":la.length,"Dates":la.map(a=>fd(a.d)).join(", ")}))),
   sheetFrom("Departments",[...S,...(S.length>1?[T]:[])].map(x=>({"Department":x.s,"PGTs":x.n,"Present on time":x.ok,"Late":x.late,"Absent":x.abs,"On leave":x.lv,"Post-call or excused":x.oth,"Attendance":dmsPct(x)})))]}));
 const drop=new Set(["Call for explanation","Summary","Absent","Late"]);r.sheets=[...add,...r.sheets.filter(s=>!drop.has(s.name))];return r}}

if(!document.getElementById("p115-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p115-css">
.dms{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.dms-tiles{display:flex;flex-wrap:wrap;gap:8px}.dms-tile{flex:1 1 90px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:6px 12px;display:flex;flex-direction:column}
.dms-tile b{font-size:22px;font-family:var(--f-display)}.dms-tile span{color:var(--muted);font-size:12.5px}.dms-tile.bad b{color:var(--bad)}.dms-tile.warn b{color:var(--warn)}.dms-tile.ok b{color:var(--ok)}
.dms-sec{display:grid;grid-template-columns:minmax(0,1fr);gap:6px}.dms-sec h3{margin:0;font-size:15px}.dms-a h3{color:var(--bad)}.dms-l h3{color:var(--warn)}
tr.dms-hi td{background:var(--bad-soft)}.dms-tag{display:inline-block;margin-left:6px;font-size:11px;font-weight:700;color:var(--bad);white-space:nowrap}
.dms-none{margin:0;font-weight:600}.dms-pc{font-style:normal;font-size:14px;font-weight:700;margin-left:4px}.dms-pcl{margin:0}.dms-oth,.dms-note{margin:0}.nowrap{white-space:nowrap}
</style>`);
