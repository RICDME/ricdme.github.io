/* =====================================================================
   P107 · WORKSHOP PROPOSAL FOR THE EXECUTIVE DIRECTOR
   A printable A4 copy (PDF) of a workshop's proposal, to show the Executive
   Director before each workshop: RIC and DME&T letterhead, the key facts,
   every section of the proposal form (the final version affirmed by the
   DME&T office, or as proposed), tables for the faculty, the programme
   schedule and the items to procure. No covering note. Signatures at the
   bottom only when ticked on the sheet (Course Director, Director ME&T,
   Executive Director; o.sg, remembered on the device in "dme-wsp-sg"). "Print proposal" on the workshop page and
   the proposal page (data-act "wsp-open"); download (wsp-dl) or print
   (wsp-print). No SQL.
   ===================================================================== */
const WSP_BR=[109,31,43],WSP_GOLD=[176,141,87],WSP_INK=[28,28,28],WSP_GR=[105,105,105],WSP_SOFT=[248,244,238],WSP_LINE=[205,198,190];
const wspNoOther=v=>String(v??"").replace(/^Other:\s*/,"");
const wspLongD=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||""))?P(v).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):String(v||"");
function wspVals(w,ver){const p=w&&w.proposal;if(!p)return null;return ver==="sub"?(p.submitted&&p.submitted.values)||{}:p.final||(p.submitted&&p.submitted.values)||{}}
function wspText(q,v){if(qEmpty(v))return"";if(q.type==="date")return wspLongD(v);if(Array.isArray(v))return v.map(wspNoOther).join(", ");
 if(q.type==="num")return String(v);return wspNoOther(v)}
const wspFile=w=>`Workshop proposal - ${String(w.title||"workshop").replace(/[\\/:*?"<>|·]+/g," ").replace(/\s+/g," ").trim()}${w.date?" - "+w.date:""}.pdf`;

/* ---------- signatories (the Director chooses which, when printing) ---------- */
const WSP_SG=[{k:"cd",t:"Course Director"},{k:"dme",t:"Director Medical Education and Training",re:/director medical education/i},{k:"ed",t:"Executive Director",re:/^executive director/i}];
function wspSgSaved(){try{const a=JSON.parse(localStorage.getItem("dme-wsp-sg")||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}}
/* names: typed on the sheet (nm, this print), else saved for proposals (DB.settings.wspNames: ed, dme; the course director per workshop, w.wspCd),
   else the proposal's course director / the certificate signatories */
function wspSigs(w,ks,nm){ks=ks||[];nm=nm||{};const C=(DB.certCfg&&DB.certCfg.sigs)||[],S=(DB.settings&&DB.settings.wspNames)||{};
 return WSP_SG.filter(g=>ks.includes(g.k)).map(g=>{let n=String(nm[g.k]??"").trim();
  if(!n&&g.k==="cd")n=wspNoOther(w.wspCd||(wspVals(w)||{}).director||w.director||w.focal||"");
  if(!n&&g.k!=="cd")n=S[g.k]||"";
  if(!n&&g.re){const c=C.find(x=>x&&g.re.test(x.t||""));if(c&&c.n&&!/^name$/i.test(c.n.trim()))n=c.n}return{k:g.k,t:g.t,n}})}

/* ---------- the document ---------- */
function wspDraw(w,o){o=o||{};const{jsPDF}=window.jspdf,d=new jsPDF({unit:"mm",format:"a4"}),W=210,H=297,M=16,CW=W-2*M,BOT=H-18;
 const V=wspVals(w,o.ver)||{},qs=(w.pfq||[]).filter(q=>q&&q.k&&q.type!=="section"),title=wspNoOther(V.title||w.title||"Workshop");
 const T=(t,x,y,q={})=>{d.setFont(q.f||"helvetica",q.b&&q.i?"bolditalic":q.b?"bold":q.i?"italic":"normal");d.setFontSize(q.s||9.5);d.setTextColor(...(q.c||WSP_INK));if(q.cs&&q.a==="center"&&typeof t==="string"){d.text(t,x-(d.getTextWidth(t)+q.cs*(t.length-1))/2,y,{charSpace:q.cs});return}d.text(t,x,y,{align:q.a||"left",charSpace:q.cs||0,maxWidth:q.w})};
 const wrap=(t,w0,s,b)=>{d.setFont("helvetica",b?"bold":"normal");d.setFontSize(s||9.5);return d.splitTextToSize(String(t??""),w0)};
 const ric=document.querySelector('img[alt="RIC logo"]')?.src;let y=0,pg=1;
 const head=()=>{if(ric&&ric.startsWith("data:"))try{d.addImage(ric,"JPEG",M,9,22,22)}catch(e){}
  if(typeof dmetPdfLogo==="function")dmetPdfLogo(d,W-M-22,9,22);
  T("RAWALPINDI INSTITUTE OF CARDIOLOGY",W/2,16,{f:"times",b:1,s:15.5,c:WSP_BR,a:"center"});T("RAWAL ROAD, RAWALPINDI",W/2,21.3,{s:7.8,c:WSP_GR,a:"center",cs:.6});
  T("Department of Medical Education and Training",W/2,27,{f:"times",i:1,s:11.2,a:"center"});
  d.setDrawColor(...WSP_BR);d.setLineWidth(.7);d.line(M,34,W-M,34);d.setDrawColor(...WSP_GOLD);d.setLineWidth(.3);d.line(M,35.3,W-M,35.3);y=44};
 const contHead=()=>{if(ric&&ric.startsWith("data:"))try{d.addImage(ric,"JPEG",M,7,10,10)}catch(e){}
  T("RAWALPINDI INSTITUTE OF CARDIOLOGY",M+13,11,{f:"times",b:1,s:10,c:WSP_BR});T("Workshop proposal · "+(title.length>70?title.slice(0,68)+"…":title),M+13,15.5,{s:7.8,c:WSP_GR});
  d.setDrawColor(...WSP_BR);d.setLineWidth(.4);d.line(M,19.5,W-M,19.5);y=27};
 const newPage=()=>{d.addPage();pg++;contHead()};
 const need=h=>{if(y+h>BOT)newPage()};
 const sec=t=>{need(16);y+=2;T(t.toUpperCase(),M,y,{b:1,s:9.6,c:WSP_BR,cs:.5});d.setDrawColor(...WSP_GOLD);d.setLineWidth(.35);d.line(M,y+1.8,W-M,y+1.8);y+=7};
 /* a label and its value, the value wrapping beside the label */
 const LW=50;const field=(l,v)=>{const L=wrap(l,LW-3,8.8,1),R=wrap(v,CW-LW,9.5),h=Math.max(L.length*3.9,R.length*4.3)+2.6;need(h);
  T(L,M,y,{b:1,s:8.8,c:WSP_GR});T(R,M+LW,y,{s:9.5});d.setDrawColor(...WSP_LINE);d.setLineWidth(.15);d.line(M,y+h-3.2,W-M,y+h-3.2);y+=h};
 /* a table: cols [{h,w,a}], rows [[...]] (a row may be {cells,fill,b}) */
 const table=(cols,rows,foot)=>{const pad=1.6,fs=8.6;
  const hdr=()=>{need(14);d.setFillColor(...WSP_BR);d.rect(M,y-4,CW,6.6,"F");let x=M;cols.forEach(c=>{T(c.h,c.a==="right"?x+c.w-pad:x+pad,y,{b:1,s:8.2,c:[255,255,255],a:c.a||"left"});x+=c.w});y+=5.2};
  hdr();rows.concat(foot?[foot]:[]).map(r=>Array.isArray(r)?{cells:r}:r).forEach((r,i)=>{const cells=r.cells,isF=foot&&i===rows.length;
   const L=cells.map((t,j)=>wrap(t,cols[j].w-2*pad,fs,isF||r.b)),h=Math.max(...L.map(l=>l.length))*3.8+2.6;
   if(y+h>BOT){newPage();hdr()}
   const fill=isF?[240,232,222]:r.fill||(i%2?WSP_SOFT:null);if(fill){d.setFillColor(...fill);d.rect(M,y-3.4,CW,h,"F")}
   let x=M;L.forEach((l,j)=>{const c=cols[j];T(l,c.a==="right"?x+c.w-pad:x+pad,y,{s:fs,b:isF||r.b,a:c.a||"left",c:r.c||WSP_INK});x+=c.w});
   d.setDrawColor(...WSP_LINE);d.setLineWidth(.15);d.line(M,y-3.4+h,W-M,y-3.4+h);y+=h});y+=3};
 const lbl=l=>{need(18);y+=1;T(l,M,y,{b:1,s:8.8,c:WSP_GR});y+=6};

 head();
 /* title block */
 T("WORKSHOP PROPOSAL",W/2,y,{f:"times",b:1,s:17,a:"center",cs:2});y+=5.6;
 T(`Form RIC/ME&T/F-06${o.ver==="sub"?" · as proposed by the focal person":""}`,W/2,y,{s:8.6,c:WSP_GR,a:"center"});y+=7;
 const sub=w.proposal&&w.proposal.submitted;
 T(sub?`Submitted by ${wspNoOther(sub.by||"")} on ${fd(dDay(sub.at))}${w.proposal.versions>1?` (version ${w.proposal.versions})`:""}`:"",M,y,{s:8.4,c:WSP_GR});
 T(`Date: ${new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}`,W-M,y,{s:8.4,c:WSP_GR,a:"right"});y+=4;
 const TL=wrap(title,CW-60,11.5,1),bh=TL.length*5+5.5;d.setFillColor(...WSP_BR);d.rect(M,y,CW,bh,"F");T(TL,M+4,y+6,{b:1,s:11.5,c:[255,255,255]});
 const st=w.stage>=3?"Approved by the DME&T office":w.stage===2?"Under review by the DME&T office":"Not yet reviewed";T(st,W-M-4,y+6,{s:8.4,c:[255,255,255],a:"right"});y+=bh+7;
 /* key facts */
 const qOf=k=>qs.find(q=>q.k===k),kf=[["Date",V.date?wspLongD(V.date).replace(/^(\w+), /,"$1\n"):"—"],["Venue",wspNoOther(V.venue)||"—"],["Seats",qEmpty(V.seats)?"—":String(V.seats)+(qEmpty(V.ricSeats)?"":`\n${V.ricSeats} for RIC`)],["Fee",wspNoOther(V.fee)||"—"]];
 {const cw=CW/4,lines=kf.map(([,v])=>String(v).split("\n").flatMap(s=>wrap(s,cw-6,10,1))),h=Math.max(...lines.map(l=>l.length))*4.4+10;need(h+4);
  kf.forEach(([l],i)=>{const x=M+i*cw;d.setFillColor(...WSP_SOFT);d.rect(x+(i?1:0),y,cw-(i?1:0),h,"F");d.setFillColor(...WSP_GOLD);d.rect(x+(i?1:0),y,cw-(i?1:0),.8,"F");
   T(l.toUpperCase(),x+3.5,y+5,{b:1,s:7.4,c:WSP_GR,cs:.4});T(lines[i],x+3.5,y+10,{b:1,s:10})});y+=h+6}
 /* sections in the form's order */
 const secs=[];qs.forEach(q=>{const s=q.section||"Details";if(!secs.includes(s))secs.push(s)});
 secs.forEach(s=>{const Q=qs.filter(q=>(q.section||"Details")===s&&(!qEmpty(V[q.k])||q.req));if(!Q.length)return;sec(s);
  Q.forEach(q=>{const v=V[q.k];
   if(q.type==="split"){lbl("Share of the net income (income less expenses)");table([{h:"To",w:62},{h:"Name",w:CW-130},{h:"Of the director's share",w:40,a:"right"},{h:"Of net income",w:28,a:"right"}],wsdPdfRows(w,o.ver==="sub"?v:wsdVal(w)||v),["Total","","","100%"]);return}
   if(PB_KINDS.has(q.type)&&!qEmpty(v)&&!pbIsLegacy(v)){
    if(q.type==="roster"){lbl(q.t);table([{h:"No.",w:10},{h:"Name",w:50},{h:"Designation",w:36},{h:"Institution",w:42},{h:"Role",w:CW-138}],pbRoster(v).map((r,i)=>[String(i+1),wspNoOther(r.name),r.desig||"",r.inst===PB_RIC?"RIC":r.inst||"",r.role||""]));return}
    if(q.type==="sched"){const R=pbSched(v),days=Math.max(1,...R.map(r=>r.day));lbl(q.t);
     const rows=[];for(let dd=1;dd<=days;dd++){const D=R.filter(r=>r.day===dd);if(!D.length)continue;if(days>1)rows.push({cells:[`Day ${dd}`,"","","",""],b:1,fill:[240,232,222]});
      D.forEach(r=>{const t=pbT(r.type),a=pbMin(r.start),b=pbMin(r.end);rows.push({cells:[`${pb12(r.start)}${r.end?" – "+pb12(r.end):""}`,a!=null&&b!=null&&b>a?pbDur(b-a):"",t.l,t.brk?"":r.topic||"",t.brk?"":wspNoOther(r.by||"")],fill:t.brk?[244,240,234]:null,c:t.brk?WSP_GR:null})})}
     table([{h:"Time",w:34},{h:"Duration",w:20},{h:"Session",w:38},{h:"Topic",w:CW-142},{h:"Facilitator / speaker",w:50}],rows);return}
    if(q.type==="items"){const R=pbItems(v);lbl(q.t);table([{h:"No.",w:10},{h:"Item",w:CW-96},{h:"Qty",w:18,a:"right"},{h:"Unit cost",w:32,a:"right"},{h:"Amount",w:36,a:"right"}],
      R.map((r,i)=>[String(i+1),r.item||"",String(r.qty??""),r.unit!==""?pbPKR(r.unit):"",r.unit!==""?pbPKR((+r.qty||0)*(+r.unit||0)):""]),["","Total","","",pbPKR(pbItemsTotal(R))]);return}}
   if(q.type==="list"&&Array.isArray(v)&&v.length){const L=v.map(wspNoOther).filter(Boolean).map((t,i)=>wrap(`${i+1}.  ${t}`,CW-LW,9.5));
    need(L[0].length*4.3+4);T(wrap(q.t,LW-3,8.8,1),M,y,{b:1,s:8.8,c:WSP_GR});L.forEach(l=>{need(l.length*4.3+1);T(l,M+LW,y,{s:9.5});y+=l.length*4.3+.8});
    d.setDrawColor(...WSP_LINE);d.setLineWidth(.15);d.line(M,y-1.2,W-M,y-1.2);y+=2.6;return}
   field(q.t,qEmpty(v)?"—":PB_KINDS.has(q.type)?qText(q,v):wspText(q,v))})});
 /* signatories, only those ticked (none by default) */
 const S=wspSigs(w,o.sg,o.nm);if(S.length){need(44);y+=16;const cw=CW/S.length;
  S.forEach((g,i)=>{const cx=M+i*cw+cw/2,lw=Math.min(cw-10,58);d.setDrawColor(...WSP_INK);d.setLineWidth(.3);d.line(cx-lw/2,y,cx+lw/2,y);
   let yy=y+4.6;if(g.n){T(wrap(g.n,cw-6,9,1),cx,yy,{b:1,s:9,a:"center"});yy+=wrap(g.n,cw-6,9,1).length*4}
   T(wrap(g.t,cw-6,8.4),cx,yy,{s:8.4,c:WSP_GR,a:"center"});yy+=wrap(g.t,cw-6,8.4).length*3.8;T("Date: ____________",cx,yy+1.5,{s:8.2,c:WSP_GR,a:"center"})});y+=24}
 /* footers */
 const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);d.setDrawColor(...WSP_GOLD);d.setLineWidth(.3);d.line(M,H-12,W-M,H-12);
  T("DME&T, Rawalpindi Institute of Cardiology",M,H-8,{s:7.4,c:WSP_GR});T(`Page ${i} of ${n}`,W-M,H-8,{s:7.4,c:WSP_GR,a:"right"})}
 return d}

async function wspMake(w,o){try{await bioLoadPdf()}catch(e){toast(e.message);return null}try{return wspDraw(w,o)}catch(e){console.error(e);toast("The proposal could not be made");return null}}
async function wspDownload(w,o){const d=await wspMake(w,o);if(!d)return;await obsDl(wspFile(w),d.output("blob"));
 wlog(w,`Proposal ${o&&o.ver==="sub"?"(as proposed) ":""}downloaded for the Executive Director`);if(!isViewer())persist();toast("Proposal downloaded")}
async function wspPrint(w,o){const win=window.open("","_blank");const d=await wspMake(w,o);if(!d){if(win)win.close();return}
 d.autoPrint();const u=d.output("bloburl");if(win){win.location.href=u}else{toast("Allow pop-ups to print. The PDF is downloaded instead.");await obsDl(wspFile(w),d.output("blob"))}
 wlog(w,"Proposal printed for the Executive Director");if(!isViewer())persist()}

/* ---------- the sheet ---------- */
function sheetWsp(w){if(!w.proposal)return toast("No proposal has been submitted yet");
 openSheet("Print proposal",`<p class="subt" style="margin:0">An A4 copy of the proposal with the RIC and DME&T letterhead, to show the Executive Director. ${w.stage<3?'<b class="d-amber">The DME&T office has not approved it yet.</b>':""}</p>
 <label class="f">Version<select name="ver" id="wsp-ver"><option value="fin">Final version</option><option value="sub">As proposed by the focal person</option></select></label>
 <fieldset class="f" id="wsp-sg" style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:13px;margin-bottom:4px">Signatures at the bottom</legend>
 ${WSP_SG.map(g=>`<div class="wsp-sgr"><label><input type="checkbox" name="sg" value="${g.k}"${wspSgSaved().includes(g.k)?" checked":""}> ${esc(g.t)}</label>
  <input type="text" data-wspn="${g.k}" value="${esc(wspSigs(w,[g.k])[0].n)}" placeholder="Name of the ${esc(g.t)}" aria-label="Name of the ${esc(g.t)}"></div>`).join("")}
 <p class="subt" style="margin:2px 0 0">Tick the ones to add. None ticked: no signatures. The names are kept for next time.</p></fieldset>
 <style>.wsp-sgr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:6px 10px;align-items:center;margin:4px 0}.wsp-sgr label{display:flex;gap:8px;align-items:center;margin:0}
 .wsp-sgr input[type=text]{width:100%;min-width:0}@media(max-width:560px){.wsp-sgr{grid-template-columns:minmax(0,1fr)}}</style>
 <div class="actions" style="margin-top:4px"><button type="button" class="btn primary" data-act="wsp-dl" data-id="${w.id}">Download PDF</button><button type="button" class="btn" data-act="wsp-print" data-id="${w.id}">Print</button></div>`,
 ()=>{wspGo(w,"dl");return false},"Download PDF")}
function wspOpts(w){const g=document.getElementById("wsp-ver"),sg=[...document.querySelectorAll('#wsp-sg input[name="sg"]:checked')].map(i=>i.value),nm={};
 document.querySelectorAll('#wsp-sg [data-wspn]').forEach(i=>{nm[i.dataset.wspn]=i.value.trim()});
 try{localStorage.setItem("dme-wsp-sg",JSON.stringify(sg))}catch(e){}
 if(!isViewer()&&DB.settings){const S=DB.settings.wspNames||(DB.settings.wspNames={});let ch=false;
  const C=(DB.certCfg&&DB.certCfg.sigs)||[];["ed","dme"].forEach(k=>{if(!(k in nm))return;const g=WSP_SG.find(x=>x.k===k),c=C.find(x=>x&&g.re.test(x.t||"")),f=c&&c.n&&!/^name$/i.test(c.n.trim())?c.n:"";
   const v=nm[k]&&nm[k]!==f?nm[k]:undefined;if((S[k]||undefined)!==v){if(v)S[k]=v;else delete S[k];ch=true}});
  if("cd" in nm){const auto=wspNoOther((wspVals(w)||{}).director||w.director||w.focal||"");const v=nm.cd&&nm.cd!==auto?nm.cd:undefined;if((w.wspCd||undefined)!==v){if(v)w.wspCd=v;else delete w.wspCd;ch=true}}
  if(ch)persist()}
 return{ver:g&&g.value==="sub"?"sub":"fin",sg,nm}}
function wspGo(w,how){const o=wspOpts(w);closeSheet();return how==="print"?wspPrint(w,o):wspDownload(w,o)}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest('[data-act^="wsp-"]');if(!b)return;const w=DB.workshops.find(x=>x.id===b.dataset.id);if(!w)return;
 e.preventDefault();e.stopImmediatePropagation();const a=b.dataset.act;
 if(a==="wsp-open")return sheetWsp(w);if(a==="wsp-dl")return wspGo(w,"dl");if(a==="wsp-print")return wspGo(w,"print")},true);
["wsp-open","wsp-dl","wsp-print"].forEach(a=>VIEW_ACTS.add(a));

/* ---------- the buttons ---------- */
const wspBtn=w=>`<button class="btn" data-act="wsp-open" data-id="${w.id}">Print proposal</button>`;
{const _v=vWs;vWs=function(){const h=_v.apply(this,arguments),w=DB.workshops.find(x=>x.id===route.id);if(!w||!w.proposal||h.includes('data-act="wsp-open"'))return h;
 const k=`<a class="btn" href="#prop-${w.id}">Proposal</a>`;return h.includes(k)?h.replace(k,k+wspBtn(w)):h}}
{const _v=vProp;vProp=function(){const h=_v.apply(this,arguments),w=DB.workshops.find(x=>x.id===route.id);if(!w||!w.proposal||h.includes('data-act="wsp-open"'))return h;
 const k='<div class="actions">';const i=h.indexOf(k);return i<0?h:h.slice(0,i+k.length)+wspBtn(w)+h.slice(i+k.length)}}
