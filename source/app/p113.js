/* p113: attendance report: who to call for an explanation, one department's report, shorter printout.
   The rule (the Director's): a PGT absent 3 times in a calendar month is called for an explanation, and so is
   every absence without leave (on the day or the next). Late 3 or more times in a month is listed too.
   - At the top of the Report tab and of the daily report: totals (absences, late arrivals), the PGTs absent
     3 or more times this month and the PGTs late 3 or more times this month (`xsTopHtml`, `#xs-top`).
     Counted per calendar month from the 1st (`xsMonth`; punches loaded from the 1st when that is within
     62 days, `xsFrom`), so a weekly or daily report still knows the month so far.
   - In each department: those rows highlighted (`tr.xs-hi`, `.xs-tag`); the daily report shows "this month".
   - One department only: `#xs-dep` beside Print and Excel on both reports, and "Print" on each department
     (`data-xsdp`); `XS.dep` narrows `mcGroups` while printing or downloading.
   - Printouts are tighter (smaller type, no forced page breaks) so they take fewer pages.
   Thresholds: `DB.settings.bio.xs` {abs,late}, default 3 and 3. */
const XS={dep:"",M:null,pd:null};
function xsCfg(){const c=((DB.settings||{}).bio||{}).xs||{};return{abs:+c.abs>0?+c.abs:3,late:+c.late>0?+c.late:3}}
const xsMs=D=>D.slice(0,8)+"01";
const xsMe=D=>iso(new Date(+D.slice(0,4),+D.slice(5,7),0));
const xsMonName=m=>P(m+"-01").toLocaleDateString("en-GB",{month:"long",year:"numeric"});
const xsOrd=n=>n+(n%100>=11&&n%100<=13?"th":["th","st","nd","rd"][n%10]||"th");
function xsFrom(f,t){const m=xsMs(f);return rgDays(m,t)<=RG_MAX?m:f}
function xsWith(dep,fn){const s=XS.dep;XS.dep=dep||"";try{return fn()}finally{XS.dep=s}}
{const _g=mcGroups;mcGroups=function(f,t){const G=_g(f,t);return XS.dep?G.filter(g=>g.s===XS.dep):G}}

/* each PGT's absences and late days per calendar month, from the 1st of the month up to t */
function xsMonth(f,t){const lf=xsFrom(f,t),M=new Map();
 for(let a=xsMs(f);a<=t;a=bioAdd(xsMe(a),1)){const from=a<lf?lf:a,to=xsMe(a)<t?xsMe(a):t;
  mcRange(from,to).forEach(o=>{if(XS.dep&&(o.p.spec||"No department")!==XS.dep)return;
   if(!M.has(o.p.id))M.set(o.p.id,{p:o.p,no:o.no,m:[]});M.get(o.p.id).m.push({mon:a.slice(0,7),from,abs:o.abs,late:o.late})})}
 return M}
function xsCalls(M){const c=xsCfg(),A=[],L=[];
 M.forEach(x=>x.m.forEach(m=>{if(m.abs.length>=c.abs)A.push({x,m,n:m.abs.length});if(m.late.length>=c.late)L.push({x,m,n:m.late.length})}));
 const by=(a,b)=>b.n-a.n||a.x.p.name.localeCompare(b.x.p.name);return{A:A.sort(by),L:L.sort(by),c}}
const xsHit=(pid,k)=>{const x=XS.M&&XS.M.get(pid);if(!x)return[];const c=xsCfg();return x.m.filter(m=>m[k].length>=c[k])};
const xsNow=(pid,k,mon)=>{const x=XS.M&&XS.M.get(pid);const m=x&&x.m.find(m=>m.mon===mon);return m?m[k].length:0};

/* the block at the top */
function xsTopHtml(G,M,o){const{A,L,c}=xsCalls(M),pr=o.pr,mons=[...new Set([...A,...L].map(z=>z.m.mon))];
 const T=G.reduce((x,g)=>{x.abs+=g.sum.abs;x.late+=g.sum.late;g.L.forEach(p=>{if(p.abs.length)x.pa++;if(p.late.length)x.pl++});return x},{abs:0,late:0,pa:0,pl:0});
 const nm=p=>pr?`Dr. ${esc(p.name)}`:`<a href="#pgt-${p.id}">Dr. ${esc(p.name)}</a>`,sp=p=>esc(p.spec||"No department");
 const many=mons.length>1,ml=m=>xsMonName(m.mon)+(m.from>m.mon+"-01"?` <span class="subt">(from ${fd(m.from)})</span>`:"");
 const head=(k,n)=>many?"":` in ${xsMonName((k==="abs"?A:L)[0].m.mon)}`;
 const day=d=>+d.slice(8);
 const tile=(n,l,cls)=>`<div class="xs-tile${n&&cls?" "+cls:""}"><b>${n}</b> <span>${l}</span></div>`;
 const abT=A.length?`<div class="xs-blk xs-abs"><h4>Absent ${c.abs} or more times${head("abs")} · ${A.length} PGT${A.length===1?"":"s"} · call for an explanation</h4><div class="tblwrap"><table id="xs-abs"><thead><tr><th>PGT</th><th>Department</th>${many?"<th>Month</th>":""}<th class="num">Absences</th><th>Dates</th></tr></thead><tbody>
  ${A.map(({x,m,n})=>`<tr><td>${nm(x.p)}</td><td>${sp(x.p)}</td>${many?`<td>${ml(m)}</td>`:""}<td class="num"><b class="d-red">${n}</b></td><td class="wrapcell">${m.abs.map(a=>day(a.d)).join(", ")}</td></tr>`).join("")}</tbody></table></div></div>`
  :`<p class="xs-none" style="margin:0">No PGT has been absent ${c.abs} or more times${mons.length?"":" this month"}.</p>`;
 const laT=L.length?`<div class="xs-blk xs-late"><h4>Late ${c.late} or more times${head("late")} · ${L.length} PGT${L.length===1?"":"s"}</h4><div class="tblwrap"><table id="xs-late"><thead><tr><th>PGT</th><th>Department</th>${many?"<th>Month</th>":""}<th class="num">Times late</th><th>Dates (in at)</th></tr></thead><tbody>
  ${L.map(({x,m,n})=>`<tr><td>${nm(x.p)}</td><td>${sp(x.p)}</td>${many?`<td>${ml(m)}</td>`:""}<td class="num"><b class="d-amb">${n}</b></td><td class="wrapcell">${m.late.map(a=>`${day(a.d)} (${a.t})`).join(", ")}</td></tr>`).join("")}</tbody></table></div></div>`
  :`<p class="xs-none" style="margin:0">No PGT has been late ${c.late} or more times${mons.length?"":" this month"}.</p>`;
 /* the daily report: every absence without leave that day is called too */
 const dayAbs=o.day?G.flatMap(g=>g.L.filter(p=>p.abs.length).map(p=>({p:p.p,n:xsNow(p.p.id,"abs",o.day.slice(0,7))}))):[];
 const dayL=o.day?`<p class="xs-day" style="margin:0"><b>Absent without leave on ${esc(brevDayTxt(o.day))} · ${dayAbs.length}${dayAbs.length?" · call for an explanation":""}${dayAbs.length?":":""}</b> ${dayAbs.map(z=>`${nm(z.p)} <span class="subt">(${sp(z.p)}${z.n>1?`, ${xsOrd(z.n)} this month`:""})</span>`).join(", ")||(dayAbs.length?"":"none")}</p>`:"";
 const fromN=o.lf&&o.lf>xsMs(o.f)?`<p class="subt" style="margin:0">Counted from ${fd(o.lf)}: the report is too long to look back to the 1st of the month.</p>`:"";
 return`<div class="xs-top" id="xs-top"><div class="xs-tiles">${tile(T.abs,`absence${T.abs===1?"":"s"}`,"bad")}${tile(T.pa,`PGT${T.pa===1?"":"s"} absent`,"bad")}${tile(T.late,`late arrival${T.late===1?"":"s"}`,"warn")}${tile(T.pl,`PGT${T.pl===1?"":"s"} late`,"warn")}</div>
  ${dayL}${abT}${laT}${fromN}</div>`}

/* each department, with the PGTs to call highlighted */
function mcSec(g,f,t,one,pr){const{s,L}=g,A=L.filter(o=>o.abs.length),La=L.filter(o=>o.late.length),Lv=L.filter(o=>o.lv.length),E=L.filter(o=>o.exc.length),OK=L.filter(o=>o.duty&&!o.abs.length&&!o.late.length);
 const nm=o=>pr?`Dr. ${esc(o.p.name)}`:`<a href="#pgt-${o.p.id}">Dr. ${esc(o.p.name)}</a>`,no=o=>o.no?` <span class="subt">${esc(o.no)}</span>`:"";
 const mon=t.slice(0,7),tag=(o,k)=>{const H=xsHit(o.p.id,k);if(!H.length)return"";
  return` <span class="xs-tag">${H.map(m=>`${m[k].length} ${k==="abs"?"absences":"times late"}${H.length>1||m.mon!==mon?` in ${xsMonName(m.mon)}`:" this month"}`).join(", ")}${k==="abs"?" · call":""}</span>`};
 const hi=(o,k)=>xsHit(o.p.id,k).length?' class="xs-hi"':"";
 const tm=(o,k)=>{const n=xsNow(o.p.id,k,mon);return n?`${n}`:"—"};
 const tbl=(cls,title,head,rows)=>`<div class="mc-blk ${cls}"><h4>${title}</h4><div class="tblwrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
 const abs=A.length?tbl("mc-abs",`Absent · ${A.length} PGT${A.length===1?"":"s"}`,`<th>PGT</th>${one?(XS.M?`<th class="num">This month</th>`:""):`<th class="num">Days</th><th>Dates</th>`}`,
  A.sort((a,b)=>b.abs.length-a.abs.length||a.p.name.localeCompare(b.p.name)).map(o=>`<tr${hi(o,"abs")}><td>${nm(o)}${no(o)}${o.abs.some(x=>x.c)?` <span class="subt">confirmed</span>`:""}${tag(o,"abs")}</td>${one?(XS.M?`<td class="num">${tm(o,"abs")}</td>`:""):`<td class="num"><b class="d-red">${o.abs.length}</b> <span class="subt">of ${o.duty}</span></td><td class="wrapcell">${o.abs.map(x=>brevDayTxt(x.d)).join(", ")}</td>`}</tr>`).join("")):"";
 const late=La.length?tbl("mc-late",`Late · ${La.length} PGT${La.length===1?"":"s"}`,`<th>PGT</th>${one?`<th>In at</th><th class="num">Minutes late</th>${XS.M?`<th class="num">This month</th>`:""}`:`<th class="num">Times</th><th>Dates (in at)</th>`}`,
  La.sort((a,b)=>b.late.length-a.late.length||a.p.name.localeCompare(b.p.name)).map(o=>one?`<tr${hi(o,"late")}><td>${nm(o)}${no(o)}${tag(o,"late")}</td><td>${o.late[0].t}</td><td class="num">${o.late[0].m}</td>${XS.M?`<td class="num">${tm(o,"late")}</td>`:""}</tr>`
   :`<tr${hi(o,"late")}><td>${nm(o)}${no(o)}${tag(o,"late")}</td><td class="num"><b class="d-amb">${o.late.length}</b></td><td class="wrapcell">${o.late.map(x=>`${brevDayTxt(x.d)} ${x.t} <span class="subt">+${x.m}</span>`).join(", ")}</td></tr>`).join("")):"";
 const lv=Lv.length?`<p class="mc-lv" style="margin:0"><b>On leave · ${Lv.length}:</b> ${Lv.map(o=>`${nm(o)} <span class="subt">(${esc(mcLeaves(o.p.id,f,t).join("; ")||o.lv[0].w||"leave")}${one?"":`; ${o.lv.length} day${o.lv.length===1?"":"s"} in these dates`})</span>`).join(", ")}</p>`:"";
 const exc=E.length?`<p class="subt mc-exc" style="margin:0"><b>Excused:</b> ${E.map(o=>`${nm(o)} (${one?"":o.exc.length+" day"+(o.exc.length===1?"":"s")+": "}${esc([...new Set(o.exc.map(x=>x.w).filter(Boolean))].join("; ")||"excused")})`).join(", ")}</p>`:"";
 const ok=OK.length?`<p class="mc-ok" style="margin:0"><b>${one?"Present on time":"On time every duty day"} · ${OK.length}:</b> ${OK.map(nm).join(", ")}</p>`:"";
 const btn=!pr&&!one?`<button class="btn small" data-xsdp="${esc(s)}">Print</button>`:"";
 return`<div class="panel mc-sec" style="display:grid;gap:8px" data-mcsec="${esc(s)}"><div class="toolbar" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">${esc(s)} <span class="subt" style="font-weight:400">· on time if in by ${mcBy(s)}</span></h3>${btn}</div>
  ${abs}${late}${ok}${exc}${lv}${!A.length&&!La.length&&!OK.length&&!Lv.length?`<p class="subt" style="margin:0">No duty days in these dates.</p>`:""}</div>`}

function xsDepSel(names,id){const v=names.includes(UI.xsDep)?UI.xsDep:"";
 return`<label class="xs-dl"><span class="subt">For</span> <select id="${id||"xs-dep"}" aria-label="Department for print and Excel"><option value="">All departments</option>${names.map(s=>`<option value="${esc(s)}"${s===v?" selected":""}>${esc(s)}</option>`).join("")}</select></label>`}
const xsDep=names=>names.includes(UI.xsDep)?UI.xsDep:"";
document.addEventListener("change",e=>{if(e.target&&e.target.id==="xs-dep")UI.xsDep=e.target.value});

/* the Report tab */
function mcReportHtml(){rgDefault();const f=UI.rgF,t=UI.rgT,n=rgDays(f,t),one=f===t;
 if(n>RG_MAX)return`<div class="panel"><div class="flag" style="margin:0">Choose ${RG_MAX} days or fewer (now ${n}). For longer periods use the Month view.</div></div>`;
 if(f>iso(TODAY))return`<div class="panel empty">These days have not come yet.</div>`;
 const lf=xsFrom(f,t);
 if(!bioHave(lf,t))return`<div class="panel"><p class="subt" style="margin:0">${BIO.err?esc(BIO.err):"Loading punches…"}</p></div>`;
 const G=mcGroups(f,t);XS.M=xsMonth(f,t);
 try{return`<div class="panel" style="display:grid;gap:10px" id="mc-report"><div class="toolbar" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Attendance report · ${one?fd(f):`${fd(f)} to ${fd(t)}`}</h3><span class="actions">${G.length>1?xsDepSel(G.map(g=>g.s)):""}<button class="btn small" data-act="mc-print">Print</button>${xbtn("bio","Excel")}</span></div>
  ${xsTopHtml(G,XS.M,{f,t,lf})}
  <p class="subt" style="margin:0">From the morning check-in. <b>Came in</b>: on time and late, of the duty days (excused days left out). PGTs on leave are listed apart and not counted. Absences and late arrivals are counted per calendar month from the 1st.</p>
  ${G.length?mcSumTable(G):`<p class="subt" style="margin:0">No PGTs with duty days in these dates.</p>`}</div>
 ${G.map(g=>mcSec(g,f,t,one)).join("")}`}finally{XS.M=null}}

/* the printouts */
const XS_CSS=`body{font:10.5px/1.3 Arial,sans-serif;margin:0;color:#111}h1{font-size:13px;margin:0}h2{font-size:12px;margin:1px 0 0}h3{font-size:12px;margin:9px 0 3px;border-bottom:1.5px solid #333;padding-bottom:1px;break-after:avoid}h4{font-size:11px;margin:5px 0 2px;break-after:avoid}p{margin:2px 0 4px;color:#222}
table{border-collapse:collapse;width:100%;margin:0 0 3px}th,td{border:1px solid #888;padding:1.5px 4px;text-align:left;vertical-align:top}th{background:#eee;font-weight:700}tr{break-inside:avoid}td.num,th.num{text-align:right}tr.tot td{font-weight:700;background:#f4f4f4}
.mc-abs h4,.xs-abs h4{color:#a40000}.mc-late h4,.xs-late h4{color:#8a5a00}.subt{color:#555;font-weight:400}.d-red{color:#a40000}.d-amb{color:#8a5a00}.hd{display:flex;gap:10px;align-items:center;margin-bottom:4px}.toolbar{display:block}
tr.xs-hi td{background:#fde8e8}.xs-late tr td,.mc-late tr.xs-hi td{background:#fff3d6}.xs-abs tr td{background:#fde8e8}.xs-tag{font-size:9.5px;font-weight:700;color:#a40000;white-space:nowrap}.mc-late .xs-tag{color:#8a5a00}
.xs-top{border:1.5px solid #333;padding:5px 7px;margin:4px 0 6px}.xs-tiles{display:flex;gap:14px;margin-bottom:3px}.xs-tile b{font-size:15px;margin-right:4px}.xs-tile.bad b{color:#a40000}.xs-tile.warn b{color:#8a5a00}.xs-none{color:#333}.who{font-size:9.5px;color:#444}.mc-sec{margin-top:10px}.mc-blk{margin-top:4px}
@page{size:A4 portrait;margin:9mm}`;
function xsDoc(title,h2,sub,body){const img=typeof DMET_EMBLEM!=="undefined"&&DMET_EMBLEM?`<img src="${DMET_EMBLEM}" alt="" style="height:40px">`:"";
 return`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>${XS_CSS}</style><div class="hd">${img}<div><h1>Rawalpindi Institute of Cardiology · Department of Medical Education and Training</h1><h2>${h2}</h2><p>${sub}</p></div></div>${body}<script>print()<\/script>`}
function mcPrint(){const dep=XS.pd;XS.pd=null;rgDefault();const f=UI.rgF,t=UI.rgT,one=f===t,lf=xsFrom(f,t);if(!bioHave(lf,t))return toast("Loading punches… press again in a moment");
 const all=mcGroups(f,t).map(g=>g.s),d=dep!=null?dep:xsDep(all);
 const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print");return}
 const fdx=D=>P(D).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"long",year:"numeric"});
 const body=xsWith(d,()=>{const G=mcGroups(f,t);XS.M=xsMonth(f,t);try{return xsTopHtml(G,XS.M,{pr:true,f,t,lf})+(G.length>1?mcSumTable(G,true):"")+G.map(g=>mcSec(g,f,t,one,true)).join("")}finally{XS.M=null}});
 w.document.write(xsDoc(`PGT attendance report${d?" - "+d:""}`,`PGT attendance · ${esc(d||UI.bioSp||"All departments")}`,`Morning check-in · ${one?fdx(f):`${fdx(f)} to ${fdx(t)}`} · printed ${fd(iso(TODAY))}`,body));w.document.close()}

/* the daily review: load from the 1st of the month so the month so far is known */
{const _r=brdRange;brdRange=function(){const[a,b]=_r(),m=xsMs(UI.brD);return[m<a&&rgDays(m,b)<=RG_MAX?m:a,b]}}
function brdPrint(D){const dep=null;if(!brdReady(D))return toast("Approve every department first");
 const d=dep!=null?dep:xsDep(brdSpecs());const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print");return}
 const body=xsWith(d,()=>{const G=brdGroups(D),PC=brdPcAll(D).filter(x=>!d||x.s===d),pcOf=s=>(PC.find(x=>x.s===s)||{L:[]}).L;
  XS.M=brdAll(()=>xsMonth(D,D));
  try{const secs=G.map(g=>{let h=mcSec(g,D,D,true,true);const L=pcOf(g.s);if(L.length)h=h.replace(/<\/div>$/,`<p class="mc-pc" style="margin:0"><b>Post-call day off (approved) · ${L.length}:</b> ${L.map(o=>"Dr. "+esc(o.n)).join(", ")}</p></div>`);return h}).join("")
   +PC.filter(x=>!G.some(g=>g.s===x.s)).map(x=>`<div class="panel"><h3>${esc(x.s)}</h3><p><b>Post-call day off (approved) · ${x.L.length}:</b> ${x.L.map(o=>"Dr. "+esc(o.n)).join(", ")}</p></div>`).join("");
   const who=brdWho(D).filter(x=>!d||x.startsWith(d+":"));
   return xsTopHtml(G,XS.M,{pr:true,day:D,f:D,t:D,lf:xsMs(D)})+(G.length>1?mcSumTable(G,true):"")+secs+(who.length?`<p class="who"><b>Approval:</b> ${who.map(esc).join(" · ")}</p>`:"")}finally{XS.M=null}});
 w.document.write(xsDoc(`PGT daily attendance ${D}${d?" - "+d:""}`,`PGT daily attendance${d?" · "+esc(d):""} · ${brdLong(D)}`,`Morning check-in, reviewed by the departments and approved by the DME&T office · printed ${fd(iso(TODAY))}`,body));w.document.close();log(`Daily attendance report printed for ${fd(D)}${d?` (${d})`:""}`,"bio")}

/* the daily review page: one department, and the PGTs to call */
{const _h=brevHtml;brevHtml=function(){let h=_h.apply(this,arguments);if(UI.brWeekly||!/id="brd-rep"/.test(h))return h;const D=UI.brD,[a,b]=brdRange();
 if(!brdReady(D)||!bioHave(a,b))return h;
 const top=brdAll(()=>{const G=mcGroups(D,D);XS.M=xsMonth(D,D);try{return xsTopHtml(G,XS.M,{day:D,f:D,t:D,lf:xsMs(D)})}finally{XS.M=null}});
 return h.replace('<button class="btn primary" data-act="brd-print">Print or save as PDF</button>',xsDepSel(brdSpecs())+'<button class="btn primary" data-act="brd-print">Print or save as PDF</button>')
  .replace(/(<div class="panel" id="brd-rep" style="display:grid;gap:8px"><h3 style="margin:0">Daily report · [^<]*<\/h3>)/,"$1"+top)}}

/* one department's printout from its own section */
document.addEventListener("click",e=>{const b=e.target.closest("[data-xsdp]");if(!b||!DB)return;e.preventDefault();XS.pd=b.dataset.xsdp;mcPrint()},true);

/* Excel: a first sheet with the PGTs to call, and one department when chosen */
function xsSheet(M){const{A,L,c}=xsCalls(M),row=(why,{x,m,n},k)=>({"Reason":why,"Month":xsMonName(m.mon),"Department":x.p.spec||"","Machine no.":x.no||"","Name":"Dr. "+x.p.name,"Times":n,"Dates":m[k].map(a=>fd(a.d)+(a.t?` (${a.t})`:"")).join(", ")});
 return sheetFrom("Call for explanation",[...A.map(z=>row(`Absent ${c.abs} or more times in the month`,z,"abs")),...L.map(z=>row(`Late ${c.late} or more times in the month`,z,"late"))])}
{const _e=EXPORTS.bio;EXPORTS.bio=()=>{if(!mcOn()||UI.bioView!=="range")return _e();rgDefault();const f=UI.rgF,t=UI.rgT,d=xsDep(mcGroups(f,t).map(g=>g.s));
 return xsWith(d,()=>{const r=_e();r.sheets.unshift(xsSheet(xsMonth(f,t)));if(d)r.file+=` - ${d}`;return r})}}
{const _e=EXPORTS.brd;EXPORTS.brd=()=>{const D=UI.brD,d=xsDep(brdSpecs());
 return xsWith(d,()=>{const r=_e();if(d)r.sheets=r.sheets.map(s=>s.name==="Post-call"&&s.rows.length>1?{...s,rows:[s.rows[0],...s.rows.slice(1).filter(x=>x[0]===d)]}:s);
  r.sheets.unshift(xsSheet(brdAll(()=>xsMonth(D,D))));if(d)r.file+=` - ${d}`;return r})}}

if(!document.getElementById("p113-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p113-css">
#mc-report,#brd-rep{grid-template-columns:minmax(0,1fr)}
.xs-top{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;border:1px solid var(--line2);border-radius:12px;padding:10px 12px;background:var(--sunk)}
.xs-tiles{display:flex;gap:8px;flex-wrap:wrap;min-width:0}.xs-tiles>.xs-tile{flex:1 1 auto}.xs-tile{display:flex;align-items:baseline;gap:6px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:6px 12px}
.xs-tile b{font-size:20px;font-family:var(--f-display)}.xs-tile span{color:var(--muted);font-size:13px}.xs-tile.bad b{color:var(--bad)}.xs-tile.warn b{color:var(--warn)}
.xs-blk h4{margin:0 0 4px}.xs-abs h4{color:var(--bad)}.xs-late h4{color:var(--warn)}
tr.xs-hi td{background:var(--bad-soft)}.mc-late tr.xs-hi td{background:var(--warn-soft)}
.xs-tag{display:inline-block;margin-left:6px;font-size:11.5px;font-weight:700;color:var(--bad);white-space:nowrap}.mc-late .xs-tag{color:var(--warn)}
.xs-dl{display:inline-flex;align-items:center;gap:6px}.xs-dl select{max-width:14em}
</style>`);
