/* =====================================================================
   P117 · CERTIFICATES ISSUED (menu "Certificates", page #certs)
   One place for every certificate the app has made, from every workshop and
   examination (`w.cert.issued`, `x.cert.issued`, written by p11 when
   certificates are made), with its serial number.
   - Tabs: "Every certificate" (`UI.crt.tab="all"`) and "By workshop or exam"
     (`"prog"`: issued, serial range, link to its certificates page).
   - Search (`#crt-q`: name, serial, programme), type (workshops / exams),
     kind of certificate (participants, faculty, organisers, top scorers),
     year of issue; sort newest first or by serial (`UI.crt`).
   - Same serial on two certificates is flagged (`.crt-dup`).
   - Print (`crt-print`) and Excel (`EXPORTS.certs`, follows the filters;
     `certall` stays as it was).
   Seen by staff who can see Workshops or Examinations, each seeing only what
   they may (`crtRows`). No SQL.
   ===================================================================== */
if(!UI.crt)UI.crt={tab:"all",q:"",t:"",g:"",y:"",sort:"new"};
const CRT_KIND={participant:"Participation",faculty:"Faculty",organiser:"Organiser",merit:"Merit"};
const crtCan=k=>typeof canSee!=="function"||canSee(k);
function crtRows(){const R=[];
 if(crtCan("workshops"))(DB.workshops||[]).forEach(w=>(w&&w.cert&&Array.isArray(w.cert.issued)?w.cert.issued:[]).forEach(z=>{if(!z)return;
  R.push({kind:"ws",oid:w.id,serial:String(z.serial||""),name:z.name||"",group:z.group||"participant",cert:CRT_KIND[z.group]||CERT_GRP[z.group]||z.group||"",role:z.role||"",prog:w.title||"Workshop",held:w.date||(w.month?w.month+"-01":""),heldL:w.date?fd(w.date):w.month&&typeof mLabel==="function"?mLabel(w.month):"",issued:z.date||(z.at?dDay(z.at):""),by:z.by||"",href:"cert-"+w.id,ohref:"ws-"+w.id})}));
 if(crtCan("exams"))(DB.exams||[]).forEach(x=>(x&&x.cert&&Array.isArray(x.cert.issued)?x.cert.issued:[]).forEach(z=>{if(!z)return;
  R.push({kind:"ex",oid:x.id,serial:String(z.serial||""),name:z.name||"",group:"merit",cert:"Merit",role:[z.role,z.spec,z.year?"RIC year "+z.year:"",z.marks!=null?z.marks+"%":""].filter(Boolean).join(" · "),prog:[x.title,x.session].filter(Boolean).join(" ")||"Examination",held:x.date||"",heldL:x.date?fd(x.date):"",issued:z.date||(z.at?dDay(z.at):""),by:z.by||"",pid:z.pid||"",href:"certx-"+x.id,ohref:"exam-"+x.id})}));
 const n={};R.forEach(r=>{if(r.serial)n[r.serial]=(n[r.serial]||0)+1});R.forEach(r=>{r.dup=r.serial&&n[r.serial]>1});return R}
/* serials sort by their prefix, then the number at the end */
function crtSerCmp(a,b){const m=s=>{const x=String(s).match(/^(.*?)(\d+)$/);return x?[x[1],+x[2]]:[String(s),0]},[pa,na]=m(a.serial),[pb,nb]=m(b.serial);return pa.localeCompare(pb)||na-nb}
function crtFilter(R){const F=UI.crt,q=(F.q||"").trim().toLowerCase();
 let L=R.filter(r=>(!F.t||r.kind===F.t)&&(!F.g||r.group===F.g)&&(!F.y||(r.issued||"").slice(0,4)===F.y)&&(!q||[r.name,r.serial,r.prog,r.role].join(" ").toLowerCase().includes(q)));
 return L.sort(F.sort==="ser"?crtSerCmp:(a,b)=>(b.issued||"").localeCompare(a.issued||"")||crtSerCmp(b,a))}
function crtProgs(R){const M=new Map();R.forEach(r=>{const k=r.kind+":"+r.oid;if(!M.has(k))M.set(k,{kind:r.kind,prog:r.prog,held:r.held,heldL:r.heldL,href:r.href,ohref:r.ohref,L:[],g:{}});const p=M.get(k);p.L.push(r);p.g[r.cert]=(p.g[r.cert]||0)+1});
 return[...M.values()].map(p=>{const s=p.L.slice().sort(crtSerCmp);return{...p,n:p.L.length,first:s[0].serial,last:s[s.length-1].serial,lastAt:p.L.map(r=>r.issued).sort().pop()||""}}).sort((a,b)=>(b.held||b.lastAt).localeCompare(a.held||a.lastAt))}
function vCerts(){const R=crtRows(),F=UI.crt,L=crtFilter(R),yrs=[...new Set(R.map(r=>(r.issued||"").slice(0,4)).filter(Boolean))].sort().reverse(),yr=iso(TODAY).slice(0,4);
 const ws=R.filter(r=>r.kind==="ws"),ex=R.filter(r=>r.kind==="ex"),dups=R.filter(r=>r.dup);
 const sel=(id,v,opts)=>`<select id="${id}" aria-label="${id}">${opts.map(([k,l])=>`<option value="${esc(k)}"${v===k?" selected":""}>${esc(l)}</option>`).join("")}</select>`;
 const tabs=`<div class="chips" role="tablist">${[["all","Every certificate"],["prog","By workshop or exam"]].map(([k,l])=>`<button class="chip" data-crtab="${k}" aria-pressed="${F.tab===k}">${l}</button>`).join("")}</div>`;
 const head=`<div class="head"><div><h2>Certificates issued</h2><p>Every certificate made in the app, from workshops and examinations, with its serial number. Certificates are made on each workshop's or exam's Certificates page.</p></div>
  <div class="actions"><button class="btn" data-act="crt-print">Print</button>${xbtn("certs")}</div></div>
  <div class="kpis small"><div class="kpi"><span class="n" id="crt-n">${R.length}</span><span class="l">Certificates</span></div><div class="kpi"><span class="n">${ws.length}</span><span class="l">From ${new Set(ws.map(r=>r.oid)).size} workshop${new Set(ws.map(r=>r.oid)).size===1?"":"s"}</span></div><div class="kpi"><span class="n">${ex.length}</span><span class="l">Merit, from ${new Set(ex.map(r=>r.oid)).size} exam${new Set(ex.map(r=>r.oid)).size===1?"":"s"}</span></div><div class="kpi"><span class="n">${R.filter(r=>(r.issued||"").startsWith(yr)).length}</span><span class="l">Issued in ${yr}</span></div></div>
  ${dups.length?`<div class="flag warn" id="crt-dups"><b>The same serial number is on more than one certificate:</b> ${[...new Set(dups.map(r=>r.serial))].map(esc).join(", ")}. Check them on the certificates page.</div>`:""}`;
 if(!R.length)return head+`<div class="panel"><p style="margin:0">No certificates made yet. Open a workshop or an exam and use its Certificates page.</p></div>`;
 const ctl=`<div class="crt-ctl"><input type="search" id="crt-q" placeholder="Search name, serial number or programme" value="${esc(F.q)}" aria-label="Search certificates">
  ${sel("crt-t",F.t,[["","Workshops and exams"],["ws","Workshops"],["ex","Examinations"]])}
  ${sel("crt-g",F.g,[["","Every kind"],...Object.entries(CERT_GRP).map(([k,l])=>[k,k==="merit"?"Merit (top scorers)":l])])}
  ${sel("crt-y",F.y,[["","Every year"],...yrs.map(y=>[y,"Issued in "+y])])}
  ${F.tab==="all"?sel("crt-s",F.sort,[["new","Newest first"],["ser","By serial number"]]):""}</div>`;
 let body;
 if(F.tab==="prog"){const P=crtProgs(L);
  body=`<div class="tblwrap"><table id="crt-prog"><thead><tr><th>Workshop or exam</th><th>Held on</th><th class="num">Issued</th><th>Serial numbers</th><th>Certificates</th><th></th></tr></thead><tbody>
   ${P.map(p=>`<tr><td><a href="#${esc(p.ohref)}">${esc(p.prog)}</a> <span class="subt">${p.kind==="ws"?"Workshop":"Exam"}</span></td><td>${esc(p.heldL||"—")}</td><td class="num"><b>${p.n}</b></td><td class="code">${esc(p.first)}${p.n>1?` to ${esc(p.last)}`:""}</td><td class="subt">${Object.entries(p.g).map(([k,v])=>`${esc(k)} ${v}`).join(" · ")}</td><td><a class="btn small" href="#${esc(p.href)}">Open</a></td></tr>`).join("")||`<tr><td colspan="6" class="subt">Nothing matches.</td></tr>`}</tbody></table></div>`}
 else body=`<p class="subt" style="margin:0" id="crt-count">${L.length===R.length?`${R.length} certificate${R.length===1?"":"s"}`:`${L.length} of ${R.length} certificates`}</p>
  <div class="tblwrap"><table id="crt-tbl"><thead><tr><th class="num">#</th><th>Serial number</th><th>Name</th><th>Certificate</th><th>Workshop or exam</th><th>Date of issue</th></tr></thead><tbody>
  ${L.map((r,i)=>`<tr${r.dup?' class="crt-dup"':""}><td class="num subt">${i+1}</td><td class="code"><b>${esc(r.serial)}</b>${r.dup?'<div><span class="pill p-bad">same number twice</span></div>':""}</td><td>${r.pid&&(DB.pgts||[]).some(p=>p.id===r.pid)?`<a href="#pgt-${esc(r.pid)}">${esc(r.name)}</a>`:esc(r.name)}</td><td>${esc(r.cert)}${r.role&&r.role!==r.cert&&!(r.group==="participant"&&/^participant$/i.test(r.role))?`<div class="subt">${esc(r.role)}</div>`:""}</td><td><a href="#${esc(r.href)}">${esc(r.prog)}</a>${r.heldL?`<div class="subt">held ${esc(r.heldL)}</div>`:""}</td><td>${r.issued?fd(r.issued):"—"}</td></tr>`).join("")||`<tr><td colspan="6" class="subt">Nothing matches.</td></tr>`}</tbody></table></div>`;
 return head+`<div class="panel" style="display:grid;gap:12px;min-width:0">${tabs}${ctl}${body}</div>`}

/* controls */
document.addEventListener("click",e=>{if(!DB||route.v!=="certs")return;const t=e.target.closest&&e.target.closest("[data-crtab],[data-act='crt-print']");if(!t)return;
 if(t.dataset.crtab){UI.crt.tab=t.dataset.crtab;render();return}
 crtPrint()});
document.addEventListener("change",e=>{const t=e.target;if(!DB||route.v!=="certs"||!t)return;const k={"crt-t":"t","crt-g":"g","crt-y":"y","crt-s":"sort"}[t.id];if(k){UI.crt[k]=t.value;render()}});
document.addEventListener("input",e=>{const t=e.target;if(!DB||route.v!=="certs"||!t||t.id!=="crt-q")return;UI.crt.q=t.value;clearTimeout(UI.crt._t);UI.crt._t=setTimeout(()=>{const pos=t.selectionStart;render();const n=document.getElementById("crt-q");if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(er){}}},250)});
if(typeof VIEW_ACTS!=="undefined")VIEW_ACTS.add("crt-print");

/* print */
function crtPrint(){const R=crtRows(),L=crtFilter(R),F=UI.crt,filt=[F.t?{ws:"Workshops",ex:"Examinations"}[F.t]:"",F.g?CERT_GRP[F.g]:"",F.y?"Issued in "+F.y:"",F.q?`"${F.q}"`:""].filter(Boolean).join(" · ");
 const tb=F.tab==="prog"?`<table><thead><tr><th>Workshop or exam</th><th>Held on</th><th class="n">Issued</th><th>Serial numbers</th><th>Certificates</th></tr></thead><tbody>${crtProgs(L).map(p=>`<tr><td>${esc(p.prog)}</td><td>${esc(p.heldL||"—")}</td><td class="n">${p.n}</td><td>${esc(p.first)}${p.n>1?" to "+esc(p.last):""}</td><td>${Object.entries(p.g).map(([k,v])=>`${esc(k)} ${v}`).join(" · ")}</td></tr>`).join("")}</tbody></table>`
  :`<table><thead><tr><th class="n">#</th><th>Serial number</th><th>Name</th><th>Certificate</th><th>Role / position</th><th>Workshop or exam</th><th>Date of issue</th></tr></thead><tbody>${L.map((r,i)=>`<tr><td class="n">${i+1}</td><td><b>${esc(r.serial)}</b></td><td>${esc(r.name)}</td><td>${esc(r.cert)}</td><td>${esc(r.role)}</td><td>${esc(r.prog)}</td><td>${r.issued?fd(r.issued):"—"}</td></tr>`).join("")}</tbody></table>`;
 const ric=document.querySelector('img[alt="RIC logo"]')?.src||"",dm=typeof DMET_EMBLEM==="string"?DMET_EMBLEM:"";
 const h=`<!doctype html><html><head><meta charset="utf-8"><title>Certificate register</title><style>body{font:11px/1.4 Arial,sans-serif;color:#1c1c1c;margin:14mm}@page{size:A4 portrait;margin:0}.lh{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #6d1f2b;padding-bottom:6px;margin-bottom:10px}.lh img{height:52px}.lh div{text-align:center}.lh b{font:bold 16px Georgia,serif;color:#6d1f2b;display:block}h1{font:bold 15px Georgia,serif;text-align:center;letter-spacing:2px;margin:6px 0 2px}p.s{text-align:center;color:#666;margin:0 0 10px}table{width:100%;border-collapse:collapse}th{background:#6d1f2b;color:#fff;text-align:left;padding:4px 5px;font-size:10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}td{padding:3px 5px;border-bottom:1px solid #ddd;vertical-align:top}tr:nth-child(even) td{background:#f8f4ee;-webkit-print-color-adjust:exact;print-color-adjust:exact}.n{text-align:right}thead{display:table-header-group}tr{break-inside:avoid}</style></head><body>
  <div class="lh">${ric?`<img src="${ric}" alt="">`:"<span></span>"}<div><b>RAWALPINDI INSTITUTE OF CARDIOLOGY</b><i>Department of Medical Education and Training</i></div>${dm?`<img src="${dm}" alt="">`:"<span></span>"}</div>
  <h1>CERTIFICATE REGISTER</h1><p class="s">${F.tab==="prog"?"By workshop or exam":`${L.length} certificate${L.length===1?"":"s"}`}${filt?" · "+esc(filt):""} · printed ${fd(iso(TODAY))}</p>${tb}<script>print()<\/script></body></html>`;
 const w=window.open("","_blank");if(!w)return toast("Allow pop-ups to print");w.document.write(h);w.document.close();log("Certificate register printed","certs")}

/* Excel, following the filters */
EXPORTS.certs=()=>{const L=crtFilter(crtRows());return{file:"Certificate register",sheets:[
 sheetFrom("Certificates",L.map((r,i)=>({"S. No":i+1,"Serial No":r.serial,"Name":r.name,"Certificate":r.cert,"Role / position":r.role,"Workshop or exam":r.prog,"Type":r.kind==="ws"?"Workshop":"Examination","Held on":r.heldL||"","Date of issue":r.issued||"","Made by":r.by,"Same serial twice":r.dup?"Yes":""}))),
 sheetFrom("By workshop or exam",crtProgs(L).map(p=>({"Workshop or exam":p.prog,"Type":p.kind==="ws"?"Workshop":"Examination","Held on":p.heldL||"","Issued":p.n,"First serial":p.first,"Last serial":p.last,"Certificates":Object.entries(p.g).map(([k,v])=>`${k} ${v}`).join(", ")})))]}};

/* the top search finds certificates by serial number or name */
{const _s=vSearch;vSearch=function(){let h=_s();const q=String(UI.gq||"").trim().toLowerCase();if(q.length<2)return h;
 const L=crtRows().filter(r=>r.serial.toLowerCase().includes(q)||r.name.toLowerCase().includes(q));if(!L.length)return h;
 const rows=L.slice(0,25).map(r=>`<a class="srow" href="#${esc(r.href)}"><b>${esc(r.serial)} · ${esc(r.name)}</b><span class="subt">${esc(r.cert)} · ${esc(r.prog)}${r.issued?" · issued "+fd(r.issued):""}</span></a>`).join("");
 const g=`<div class="panel flush" id="srch-certs"><h3 style="padding:14px 16px 0;margin:0">Certificates · ${L.length}</h3><div class="slist">${rows}</div>${L.length>25?`<p class="subt" style="padding:0 16px 12px">Showing 25. <a href="#certs">See all on the Certificates page</a>.</p>`:""}</div>`;
 return h.replace(/<div class="panel empty">Nothing found for[^<]*<\/div>/,"")+g}}

/* menu: after Examinations (Teaching and assessment) */
{const i=NAVG.findIndex(n=>n[1]==="exams"),j=i>=0?i:NAVG.findIndex(n=>n[1]==="workshops");if(!NAVG.some(n=>n[1]==="certs")){if(j>=0)NAVG.splice(j+1,0,[NAVG[j][0],"certs","Certificates"]);else NAVG.push(["Teaching and assessment","certs","Certificates"])}}
if(typeof NAV_ICON==="object"&&NAV_ICON&&typeof _ic==="function")NAV_ICON.certs=_ic('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M7 8h10M7 11h6"/><circle cx="16" cy="16.5" r="2.6"/><path d="M14.6 18.6 14 22l2-1 2 1-.6-3.4"/>');
if(typeof HC_LIST==="object"&&HC_LIST)HC_LIST.certs="vCerts";
if(!document.getElementById("p117-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p117-css">
.crt-ctl{display:flex;flex-wrap:wrap;gap:8px}.crt-ctl input[type=search]{flex:1 1 260px;min-width:0}.crt-ctl select{flex:0 1 auto;max-width:100%}
#crt-tbl td{white-space:normal;min-width:0}#crt-tbl td.code{white-space:nowrap}#crt-tbl td:nth-child(5){min-width:180px}#crt-tbl td:nth-child(6){white-space:nowrap}#crt-tbl .pill{font-family:inherit}
tr.crt-dup td{background:color-mix(in srgb,var(--bad) 8%,transparent)}
</style>`);
