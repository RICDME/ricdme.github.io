/* =====================================================================
   P114 · POST-WORKSHOP REPORT FOR THE EXECUTIVE DIRECTOR
   An A4 PDF of the workshop report with the RIC and DME&T letterhead (like
   the proposal in p107): key facts, a summary paragraph written from the
   records, the workshop details and learning objectives, every faculty
   member (course director, academic focal person, the proposal's faculty
   list, facilitators named in the schedule, faculty added for certificates)
   with designation, institution, role and the sessions they took, the
   programme delivered, participation and who attended, feedback, the
   financial statement, the Director's remarks (w.wrpNote) and the
   signatures ticked on the sheet (remembered on the device, "dme-wrp-sg";
   names shared with the proposal: DB.settings.wspNames, w.wspCd).
   "Print report" on the report panel (data-act "wrp-open"; viewers too).
   The screen report, the text copy and Excel also list the faculty. No SQL.
   ===================================================================== */
const wrpKey=n=>String(n||"").toLowerCase().replace(/^\s*(prof(essor)?\.?\s+)?(dr\.?\s+)?/,"").replace(/[^a-z ]/g," ").replace(/\s+/g," ").trim();
const WRP_ROLE={"Course director":1,"Academic focal person":2};
/* every faculty member: [{name,desig,inst,roles[],sessions[]}] */
function wrpFaculty(w){const V=wspVals(w)||{},qs=w.pfq||[],L=[];
 const add=o=>{const name=wspNoOther(o.name).replace(/\s+/g," ").trim();if(name.length<2)return null;const k=wrpKey(name);if(!k)return null;
  let p=L.find(x=>x.k===k);if(!p){p={k,name,desig:"",inst:"",roles:[],sessions:[]};L.push(p)}
  if(o.desig&&!p.desig)p.desig=wspNoOther(o.desig);if(o.inst&&!p.inst)p.inst=o.inst;
  if(o.role&&!p.roles.some(r=>r.toLowerCase()===o.role.toLowerCase())&&(!o.soft||!p.roles.length))p.roles.push(o.role);return p};
 const cd=wspNoOther(V.director||w.director||w.focal||""),fo=wspNoOther(V.focal||w.focal||"");
 if(cd)add({name:cd,role:"Course director"});if(fo)add({name:fo,role:"Academic focal person",desig:fo===cd?"":V.focalDesig});
 if(fo&&fo===cd){const p=L.find(x=>x.k===wrpKey(fo));if(p&&V.focalDesig&&!p.desig)p.desig=wspNoOther(V.focalDesig)}
 qs.filter(q=>q&&q.type==="roster").forEach(q=>{const v=V[q.k];if(!Array.isArray(v))return;
  if(pbIsLegacy(v))v.forEach(s=>add({name:String(s).split(",")[0],soft:1,role:"Facilitator"}));
  else pbRoster(v).forEach(r=>add({name:r.name,desig:r.desig,inst:r.inst,role:r.role||"Facilitator",soft:!r.role}))});
 qs.filter(q=>q&&q.type==="sched").forEach(q=>{const v=V[q.k];if(!Array.isArray(v)||pbIsLegacy(v))return;
  pbSched(v).forEach(r=>{const t=pbT(r.type);if(t.brk||!r.by)return;const p=add({name:r.by,role:["lecture","panel"].includes(r.type)?"Speaker":"Facilitator",soft:1});
   if(p&&r.topic&&!p.sessions.includes(r.topic))p.sessions.push(r.topic)})});
 ((w.cert&&w.cert.extra)||[]).filter(x=>x&&x.group==="faculty").forEach(x=>add({name:x.name,role:x.role||"Facilitator",soft:1}));
 /* RIC faculty from the faculty list: fill in a missing designation */
 L.forEach(p=>{if(!p.desig){const f=(DB.faculty||[]).find(f=>(wrpKey(typeof facName==="function"?facName(f):f.name)===p.k||wrpKey(f.name)===p.k));if(f&&f.desig)p.desig=f.desig;if(f&&!p.inst)p.inst=PB_RIC}});
 return L.sort((a,b)=>(Math.min(...a.roles.map(r=>WRP_ROLE[r]||9),9))-(Math.min(...b.roles.map(r=>WRP_ROLE[r]||9),9)))}
const wrpInst=p=>!p.inst?"—":wrpIsRic(p)?"RIC":p.inst;
const wrpIsRic=p=>!!p.inst&&(p.inst===PB_RIC||/^ric$|rawalpindi institute of cardiology/i.test(p.inst));
function wrpFacLine(F){const r=F.filter(wrpIsRic).length,x=F.filter(p=>p.inst&&!wrpIsRic(p)).length,P=[r?`${r} from RIC`:"",x?`${x} from ${x===1?"another institution":"other institutions"}`:""].filter(Boolean);
 return`${F.length} faculty member${F.length===1?"":"s"}${P.length&&r+x===F.length?` (${P.join(", ")})`:""}`}

/* who attended: marked present (or confirmed when no attendance was marked) */
function wrpAttendees(w){const R=regsOf(w).filter(r=>r&&r.status==="Confirmed"),att=R.some(r=>r.present);return att?R.filter(r=>r.present):R}
function wrpCount(list,f){const c={};list.forEach(r=>{let v=f(r);if(Array.isArray(v))v=v[0];v=wspNoOther(v||"").trim();if(!v)return;c[v]=(c[v]||0)+1});return Object.entries(c).sort((a,b)=>b[1]-a[1])}
const wrpWhere=r=>{const a=r.a||{};return a.atric==="At RIC"?"RIC":a.inst||(a.atric?"Another institution":"")};

/* the summary paragraph */
function wrpSummary(w,F,S,FAC){const V=wspVals(w)||{},title=wspNoOther(V.title||w.title||"workshop"),venue=wspNoOther(V.venue||w.venue||"RIC");
 const cd=wspNoOther(V.director||w.director||w.focal||""),reg=+w.reg.registered||0,att=+w.reg.attended||0,pct=reg?Math.round(att/reg*100):null;
 const coll=Array.isArray(V.collab)?V.collab.map(wspNoOther).filter(Boolean):[];
 const L=[`The workshop "${title}" was held${w.date?` on ${wspLongD(w.date)}`:""} at ${venue}, organised by the ${w.dept||"lead"} department${coll.length?` with ${coll.join(", ")}`:""}${cd?` under the course director ${cd}`:""}.`];
 if(FAC.length)L.push(`${wrpFacLine(FAC)} took part.`);
 L.push(`${att} participant${att===1?"":"s"} attended out of ${reg} registered${w.seats?` for ${w.seats} seats`:""}${pct!=null?` (${pct}% attendance)`:""}${w.certs?`; ${w.certs} certificates were issued`:""}.`);
 if(S){L.push(`${S.n} participant${S.n===1?"":"s"} gave feedback${S.rate!=null?` (${S.rate}% of those who attended)`:""}: the overall rating was ${f1(S.overall)} out of 5${S.rec!=null?` and ${S.rec}% would recommend the workshop to a colleague`:""}.`);
  if(S.pre!=null&&S.post!=null)L.push(`Self-rated confidence went from ${f1(S.pre)} before the workshop to ${f1(S.post)} after it.`);
  L.push(S.low.length?`Items rated below 3.5: ${S.low.join("; ")}.`:S.rating.length?"Every rated item scored 3.5 or above.":"")}
 else L.push("No feedback was recorded.");
 const Fi=fin(w);L.push(`Total income was ${pbPKR(Fi.totalIn)} and expenses ${pbPKR(Fi.totalOut)}, leaving a net ${Fi.net<0?"loss":"income"} of ${pbPKR(Math.abs(Fi.net))}.`);
 return L.filter(Boolean).join(" ")}
const wrpFile=w=>`Workshop report - ${String(w.title||"workshop").replace(/[\\/:*?"<>|·]+/g," ").replace(/\s+/g," ").trim()}${w.date?" - "+w.date:""}.pdf`;

/* ---------- the document ---------- */
function wrpDraw(w,o){o=o||{};const{jsPDF}=window.jspdf,d=new jsPDF({unit:"mm",format:"a4"}),W=210,H=297,M=16,CW=W-2*M,BOT=H-18;
 const V=wspVals(w)||{},title=wspNoOther(V.title||w.title||"Workshop"),Fi=fin(w),S=fbSummary(w),FAC=wrpFaculty(w);
 const T=(t,x,y,q={})=>{d.setFont(q.f||"helvetica",q.b&&q.i?"bolditalic":q.b?"bold":q.i?"italic":"normal");d.setFontSize(q.s||9.5);d.setTextColor(...(q.c||WSP_INK));d.text(t,x,y,{align:q.a||"left",charSpace:q.cs||0})};
 const wrap=(t,w0,s,b)=>{d.setFont("helvetica",b?"bold":"normal");d.setFontSize(s||9.5);return d.splitTextToSize(String(t??""),w0)};
 const ric=document.querySelector('img[alt="RIC logo"]')?.src;let y=0;
 const head=()=>{if(ric&&ric.startsWith("data:"))try{d.addImage(ric,"JPEG",M,9,22,22)}catch(e){}
  if(typeof dmetPdfLogo==="function")dmetPdfLogo(d,W-M-22,9,22);
  T("RAWALPINDI INSTITUTE OF CARDIOLOGY",W/2,16,{f:"times",b:1,s:15.5,c:WSP_BR,a:"center"});T("RAWAL ROAD, RAWALPINDI",W/2,21.3,{s:7.8,c:WSP_GR,a:"center",cs:.6});
  T("Department of Medical Education and Training",W/2,27,{f:"times",i:1,s:11.2,a:"center"});
  d.setDrawColor(...WSP_BR);d.setLineWidth(.7);d.line(M,34,W-M,34);d.setDrawColor(...WSP_GOLD);d.setLineWidth(.3);d.line(M,35.3,W-M,35.3);y=44};
 const contHead=()=>{if(ric&&ric.startsWith("data:"))try{d.addImage(ric,"JPEG",M,7,10,10)}catch(e){}
  T("RAWALPINDI INSTITUTE OF CARDIOLOGY",M+13,11,{f:"times",b:1,s:10,c:WSP_BR});T("Post-workshop report · "+(title.length>66?title.slice(0,64)+"…":title),M+13,15.5,{s:7.8,c:WSP_GR});
  d.setDrawColor(...WSP_BR);d.setLineWidth(.4);d.line(M,19.5,W-M,19.5);y=27};
 const need=h=>{if(y+h>BOT){d.addPage();contHead()}};
 let sn=0;const sec=t=>{need(18);y+=2;sn++;T(`${sn}.  ${t.toUpperCase()}`,M,y,{b:1,s:9.6,c:WSP_BR,cs:.5});d.setDrawColor(...WSP_GOLD);d.setLineWidth(.35);d.line(M,y+1.8,W-M,y+1.8);y+=7};
 const para=(t,s)=>{const L=wrap(t,CW,s||9.6);L.forEach(l=>{need(5);T(l,M,y,{s:s||9.6});y+=4.5});y+=2};
 const LW=50;const field=(l,v)=>{const L=wrap(l,LW-3,8.8,1),R=wrap(v,CW-LW,9.5),h=Math.max(L.length*3.9,R.length*4.3)+2.6;need(h);
  T(L,M,y,{b:1,s:8.8,c:WSP_GR});T(R,M+LW,y,{s:9.5});d.setDrawColor(...WSP_LINE);d.setLineWidth(.15);d.line(M,y+h-3.2,W-M,y+h-3.2);y+=h};
 const table=(cols,rows,foot)=>{const pad=1.6,fs=8.6;
  const hdr=()=>{need(14);d.setFillColor(...WSP_BR);d.rect(M,y-4,CW,6.6,"F");let x=M;cols.forEach(c=>{T(c.h,c.a==="right"?x+c.w-pad:x+pad,y,{b:1,s:8.2,c:[255,255,255],a:c.a||"left"});x+=c.w});y+=6.4};
  hdr();rows.concat(foot?[foot]:[]).map(r=>Array.isArray(r)?{cells:r}:r).forEach((r,i)=>{const cells=r.cells,isF=foot&&i===rows.length;
   const L=cells.map((t,j)=>wrap(t,cols[j].w-2*pad,fs,isF||r.b)),h=Math.max(...L.map(l=>l.length))*3.8+2.6;
   if(y+h>BOT){d.addPage();contHead();hdr()}
   const fill=isF?[240,232,222]:r.fill||(i%2?WSP_SOFT:null);if(fill){d.setFillColor(...fill);d.rect(M,y-3.4,CW,h,"F")}
   let x=M;L.forEach((l,j)=>{const c=cols[j];T(l,c.a==="right"?x+c.w-pad:x+pad,y,{s:fs,b:isF||r.b,a:c.a||"left",c:r.c||WSP_INK});x+=c.w});
   d.setDrawColor(...WSP_LINE);d.setLineWidth(.15);d.line(M,y-3.4+h,W-M,y-3.4+h);y+=h});y+=3};
 const lbl=l=>{need(26);y+=1;T(l,M,y,{b:1,s:8.8,c:WSP_GR});y+=5.5};

 head();
 T("POST-WORKSHOP REPORT",W/2,y,{f:"times",b:1,s:17,a:"center",cs:2});y+=5.6;
 T(w.stage>=6?"Final report":"Draft report",W/2,y,{s:8.6,c:WSP_GR,a:"center"});y+=7;
 T(`Submitted to the Executive Director`,M,y,{s:8.4,c:WSP_GR});
 T(`Date: ${new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}`,W-M,y,{s:8.4,c:WSP_GR,a:"right"});y+=4;
 const TL=wrap(title,CW-50,11.5,1),bh=TL.length*5+5.5;d.setFillColor(...WSP_BR);d.rect(M,y,CW,bh,"F");T(TL,M+4,y+6,{b:1,s:11.5,c:[255,255,255]});
 T(w.dept||"",W-M-4,y+6,{s:8.4,c:[255,255,255],a:"right"});y+=bh+7;
 /* key facts */
 const reg=+w.reg.registered||0,att=+w.reg.attended||0,pct=reg?Math.round(att/reg*100):null;
 const kf=[["Date",w.date?wspLongD(w.date).replace(/^(\w+), /,"$1\n"):"—"],["Venue",wspNoOther(V.venue||w.venue)||"RIC"],["Attended",`${att} of ${reg} registered${pct!=null?`\n${pct}% attendance`:""}`],["Overall rating",S?`${f1(S.overall)} / 5\n${S.n} responses`:"No feedback"]];
 {const cw=CW/4,lines=kf.map(([,v])=>String(v).split("\n").flatMap((s,k)=>wrap(s,cw-6,k?8.6:10,!k))),h=Math.max(...lines.map(l=>l.length))*4.4+10;need(h+4);
  kf.forEach(([l,v],i)=>{const x=M+i*cw;d.setFillColor(...WSP_SOFT);d.rect(x+(i?1:0),y,cw-(i?1:0),h,"F");d.setFillColor(...WSP_GOLD);d.rect(x+(i?1:0),y,cw-(i?1:0),.8,"F");
   T(l.toUpperCase(),x+3.5,y+5,{b:1,s:7.4,c:WSP_GR,cs:.4});let yy=y+10;String(v).split("\n").forEach((s,k)=>{const ln=wrap(s,cw-6,k?8.6:10,!k);T(ln,x+3.5,yy,{b:!k,s:k?8.6:10,c:k?WSP_GR:WSP_INK});yy+=ln.length*4.4})});y+=h+6}

 /* 1 summary */
 sec("Summary");para(wrpSummary(w,Fi,S,FAC));
 /* 2 details */
 sec("Workshop details");
 const coll=Array.isArray(V.collab)?V.collab.map(wspNoOther).filter(Boolean).join(", "):"";
 const aud=Array.isArray(V.audience)?V.audience.map(wspNoOther).filter(Boolean).join(", "):wspNoOther(V.audience||"");
 [["Lead department",w.dept],["Collaborating departments",coll],["Format",wspNoOther(V.format||w.format)],["Length",wspNoOther(V.length)],["Date and venue",`${w.date?wspLongD(w.date):"—"} · ${wspNoOther(V.venue||w.venue)||"RIC"}`],
  ["Course director",wspNoOther(V.director||w.director||w.focal)],["Academic focal person",wspNoOther(V.focal||w.focal)],["Target audience",aud],["Assessment",Array.isArray(V.assessment)?V.assessment.map(wspNoOther).join(", "):wspNoOther(V.assessment||"")],
  ["CME accreditation requested",V.cme||""],["Sponsorship",[wspNoOther(V.sponsor||""),wspNoOther(V.sponsorName||"")].filter(x=>x&&x!=="No sponsor").join(" · ")||(V.sponsor?"None":"")]]
  .filter(([,v])=>String(v||"").trim()).forEach(([l,v])=>field(l,String(v)));
 const obj=Array.isArray(V.objectives)?V.objectives.map(wspNoOther).filter(Boolean):[];
 if(obj.length){const L=obj.map((t,i)=>wrap(`${i+1}.  ${t}`,CW-LW,9.5));need(L[0].length*4.3+4);T(wrap("Learning objectives",LW-3,8.8,1),M,y,{b:1,s:8.8,c:WSP_GR});
  L.forEach(l=>{need(l.length*4.3+1);T(l,M+LW,y,{s:9.5});y+=l.length*4.3+.8});d.setDrawColor(...WSP_LINE);d.setLineWidth(.15);d.line(M,y-1.2,W-M,y-1.2);y+=2.6}
 /* 3 faculty */
 sec("Faculty and facilitators");
 if(FAC.length){para(wrpFacLine(FAC)+".",9);if(FAC.length<=14)need(12+FAC.length*8);
  table([{h:"No.",w:9},{h:"Name",w:42},{h:"Designation",w:31},{h:"Institution",w:30},{h:"Role",w:30},{h:"Sessions",w:CW-142}],
   FAC.map((p,i)=>[String(i+1),p.name,p.desig||"",wrpInst(p),p.roles.join(", "),p.sessions.join("; ")]))}
 else para("No faculty were recorded for this workshop.",9);
 /* 4 programme */
 if(o.sched!==false){const q=(w.pfq||[]).find(q=>q&&q.type==="sched"),v=q&&V[q.k];
  if(Array.isArray(v)&&v.length&&!pbIsLegacy(v)){sec("Programme delivered");const R=pbSched(v),days=Math.max(1,...R.map(r=>r.day)),rows=[];
   for(let dd=1;dd<=days;dd++){const D=R.filter(r=>r.day===dd);if(!D.length)continue;if(days>1)rows.push({cells:[`Day ${dd}`,"","",""],b:1,fill:[240,232,222]});
    D.forEach(r=>{const t=pbT(r.type);rows.push({cells:[`${pb12(r.start)}${r.end?" – "+pb12(r.end):""}`,t.l,t.brk?"":r.topic||"",t.brk?"":wspNoOther(r.by||"")],fill:t.brk?[244,240,234]:null,c:t.brk?WSP_GR:null})})}
   table([{h:"Time",w:34},{h:"Session",w:34},{h:"Topic",w:CW-118},{h:"Facilitator / speaker",w:50}],rows)}}
 /* 5 participation */
 sec("Participation");
 const R=regsOf(w),conf=R.filter(r=>r&&r.status==="Confirmed").length,wait=R.filter(r=>r&&r.status==="Waiting list").length,iss=(w.cert&&w.cert.issued)||[];
 const fc=iss.filter(x=>x.group==="faculty"||x.group==="organiser").length;
 table([{h:"Measure",w:CW-40},{h:"Number",w:40,a:"right"}],[
  ["Seats",w.seats!=null&&w.seats!==""?String(w.seats):"—"],["Registered",String(reg)],...(R.length?[["Confirmed",String(conf)]]:[]),...(wait?[["Still on the waiting list",String(wait)]]:[]),
  ...(w.fee?[["Paid the fee",String(+w.reg.paid||0)]]:[]),["Attended",`${att}${pct!=null?` (${pct}%)`:""}`],
  ["Certificates issued",`${+w.certs||0}${iss.length&&fc?` (${iss.length-fc} participants, ${fc} faculty and organisers)`:""}`]]);
 const A=wrpAttendees(w);
 if(A.length){const cat=wrpCount(A,r=>(r.a||{}).cat),wh=wrpCount(A,wrpWhere);
  if(cat.length){lbl(`Who attended, by category (${A.length})`);table([{h:"Category",w:CW-40},{h:"Number",w:40,a:"right"}],cat.map(([k,n])=>[k,String(n)]))}
  if(wh.length){lbl("Where they work");table([{h:"Institution",w:CW-40},{h:"Number",w:40,a:"right"}],wh.slice(0,8).map(([k,n])=>[k,String(n)]).concat(wh.length>8?[["Others",String(wh.slice(8).reduce((s,x)=>s+x[1],0))]]:[]))}}
 /* 6 feedback */
 sec("Participants' feedback");
 if(S){para(`${S.n} response${S.n===1?"":"s"}${S.rate!=null?` (${S.rate}% of those who attended)`:""}. Overall rating ${f1(S.overall)} out of 5${S.rec!=null?`; ${S.rec}% would recommend the workshop`:""}.${S.pre!=null&&S.post!=null?` Self-rated confidence: ${f1(S.pre)} before, ${f1(S.post)} after.`:""}`,9.4);
  if(S.rating.length){const bw=46,vw=22,tw=CW-bw-vw;need(14);d.setFillColor(...WSP_BR);d.rect(M,y-4,CW,6.6,"F");
   T("Rated item",M+1.6,y,{b:1,s:8.2,c:[255,255,255]});T("Average out of 5",W-M-1.6,y,{b:1,s:8.2,c:[255,255,255],a:"right"});y+=6.4;
   S.rating.forEach((x,i)=>{const v=x.avg/(+x.q.max||5)*5,L=wrap(x.q.t,tw-4,8.6),h=L.length*3.8+2.6;need(h);if(i%2){d.setFillColor(...WSP_SOFT);d.rect(M,y-3.4,CW,h,"F")}
    T(L,M+1.6,y,{s:8.6});const bx=M+tw,by=y-2.4;d.setFillColor(232,226,218);d.rect(bx,by,bw-4,2.6,"F");d.setFillColor(...(v<3.5?WSP_GOLD:WSP_BR));d.rect(bx,by,Math.max(.5,(bw-4)*Math.min(1,v/5)),2.6,"F");
    T(f1(v)+(v<3.5?"  (low)":""),W-M-1.6,y,{s:8.6,b:1,a:"right"});d.setDrawColor(...WSP_LINE);d.setLineWidth(.15);d.line(M,y-3.4+h,W-M,y-3.4+h);y+=h});y+=3}
  const ch=S.qs.filter(x=>x.counts&&x.n&&x.q.k!=="rec");
  if(ch.length){lbl("Most frequent answers");table([{h:"Question",w:CW*.42},{h:"Answers (number of participants)",w:CW*.58}],ch.map(x=>[x.q.t,x.counts.slice(0,4).map(([k,n])=>`${k} (${n})`).join(", ")]))}
  if(o.comments!==false){const tx=S.qs.filter(x=>x.texts&&x.n);tx.forEach(x=>{const C=x.texts.slice(0,6);if(!C.length)return;lbl(x.q.t);
   C.forEach(([t,n])=>{const L=wrap(`•  ${t}${n>1?` (${n})`:""}`,CW-4,9);need(L.length*4.2+1);T(L,M+2,y,{s:9,i:1});y+=L.length*4.2+.8});y+=2})}}
 else para("No feedback responses were recorded.",9.4);
 /* 7 finance */
 sec("Financial statement");
 const fr=[[`Registration fees${w.feeCollected!=null?" (amount collected)":w.fee?` (${+w.reg.paid||0} × ${pbPKR(w.fee)})`:" (free workshop)"}`,pbPKR(Fi.fees)],
  ...(w.incomes||[]).map(x=>[`${x.source||"Other income"}${x.note?" · "+x.note:""}`,pbPKR(x.amount)]),{cells:["Total income",pbPKR(Fi.totalIn)],b:1,fill:[240,232,222]},
  ...Object.entries(Fi.byCat).map(([c,es])=>[`${c}${es.some(e=>e.item)?": "+es.map(e=>e.item||"").filter(Boolean).join(", "):""}`,`(${pbPKR(es.reduce((s,e)=>s+(+e.amount||0),0))})`]),
  {cells:["Total expenses",`(${pbPKR(Fi.totalOut)})`],b:1,fill:[240,232,222]}];
 table([{h:"Item",w:CW-46},{h:"Amount (PKR)",w:46,a:"right"}],fr,[Fi.net<0?"Net loss":"Net income",Fi.net<0?`(${pbPKR(-Fi.net)})`:pbPKR(Fi.net)]);
 if(Fi.net>0){lbl("Distribution of the net income");table([{h:"To",w:CW-46},{h:"Amount (PKR)",w:46,a:"right"}],[[`Course director, ${wspNoOther(w.director||w.focal||"")} (${Fi.share}%)`,pbPKR(Fi.dir)],[`DME&T fund (${100-Fi.share}%)`,pbPKR(Fi.dme)]])}
 /* 8 remarks */
 const note=String(o.note??w.wrpNote??"").trim();if(note){sec("Remarks and recommendations");note.split(/\n+/).forEach(p=>para(p))}
 /* signatures */
 const SG=wspSigs(w,o.sg,o.nm);if(SG.length){need(44);y+=16;const cw=CW/SG.length;
  SG.forEach((g,i)=>{const cx=M+i*cw+cw/2,lw=Math.min(cw-10,58);d.setDrawColor(...WSP_INK);d.setLineWidth(.3);d.line(cx-lw/2,y,cx+lw/2,y);
   let yy=y+4.6;if(g.n){T(wrap(g.n,cw-6,9,1),cx,yy,{b:1,s:9,a:"center"});yy+=wrap(g.n,cw-6,9,1).length*4}
   T(wrap(g.t,cw-6,8.4),cx,yy,{s:8.4,c:WSP_GR,a:"center"});yy+=wrap(g.t,cw-6,8.4).length*3.8;T("Date: ____________",cx,yy+1.5,{s:8.2,c:WSP_GR,a:"center"})});y+=24}
 const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);d.setDrawColor(...WSP_GOLD);d.setLineWidth(.3);d.line(M,H-12,W-M,H-12);
  T("DME&T, Rawalpindi Institute of Cardiology",M,H-8,{s:7.4,c:WSP_GR});T(`Page ${i} of ${n}`,W-M,H-8,{s:7.4,c:WSP_GR,a:"right"})}
 return d}

async function wrpMake(w,o){try{await bioLoadPdf()}catch(e){toast(e.message);return null}try{return wrpDraw(w,o)}catch(e){console.error(e);toast("The report could not be made");return null}}
async function wrpDownload(w,o){const d=await wrpMake(w,o);if(!d)return;await obsDl(wrpFile(w),d.output("blob"));
 wlog(w,"Report downloaded for the Executive Director");if(!isViewer())persist();toast("Report downloaded")}
async function wrpPrint(w,o){const win=window.open("","_blank");const d=await wrpMake(w,o);if(!d){if(win)win.close();return}
 d.autoPrint();const u=d.output("bloburl");if(win){win.location.href=u}else{toast("Allow pop-ups to print. The PDF is downloaded instead.");await obsDl(wrpFile(w),d.output("blob"))}
 wlog(w,"Report printed for the Executive Director");if(!isViewer())persist()}

/* ---------- the sheet ---------- */
function wrpSgSaved(){try{const a=JSON.parse(localStorage.getItem("dme-wrp-sg")||'["dme"]');return Array.isArray(a)?a:["dme"]}catch(e){return["dme"]}}
function sheetWrp(w){const vw=isViewer();
 openSheet("Print report",`<p class="subt" style="margin:0">An A4 report with the RIC and DME&T letterhead, to present to the Executive Director: summary, details, every faculty member, programme, participation, feedback and accounts. ${w.stage<6?'<b class="d-amber">This report is still a draft.</b>':""}</p>
 <label class="f" style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" id="wrp-sched" checked> Include the programme schedule</label>
 <label class="f" style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" id="wrp-cm" checked> Include participants' comments</label>
 <label class="f">Remarks and recommendations <span class="subt">(optional; printed at the end${vw?"":" and kept with the workshop"})</span><textarea id="wrp-note" rows="4" placeholder="For example: run it again for house officers; more hands-on time.">${esc(w.wrpNote||"")}</textarea></label>
 <fieldset class="f" id="wrp-sg" style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:13px;margin-bottom:4px">Signatures at the bottom</legend>
 ${WSP_SG.map(g=>`<div class="wsp-sgr"><label><input type="checkbox" name="sg" value="${g.k}"${wrpSgSaved().includes(g.k)?" checked":""}> ${esc(g.t)}</label>
  <input type="text" data-wrpn="${g.k}" value="${esc(wspSigs(w,[g.k])[0].n)}" placeholder="Name of the ${esc(g.t)}" aria-label="Name of the ${esc(g.t)}"></div>`).join("")}
 <p class="subt" style="margin:2px 0 0">Tick the ones to add. The names are kept for next time.</p></fieldset>
 <style>.wsp-sgr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:6px 10px;align-items:center;margin:4px 0}.wsp-sgr label{display:flex;gap:8px;align-items:center;margin:0}
 .wsp-sgr input[type=text]{width:100%;min-width:0}@media(max-width:560px){.wsp-sgr{grid-template-columns:minmax(0,1fr)}}</style>
 <div class="actions" style="margin-top:4px"><button type="button" class="btn primary" data-act="wrp-dl" data-id="${w.id}">Download PDF</button><button type="button" class="btn" data-act="wrp-print" data-id="${w.id}">Print</button></div>`,
 ()=>{wrpGo(w,"dl");return false},"Download PDF")}
function wrpOpts(w){const sg=[...document.querySelectorAll('#wrp-sg input[name="sg"]:checked')].map(i=>i.value),nm={};
 document.querySelectorAll('#wrp-sg [data-wrpn]').forEach(i=>{nm[i.dataset.wrpn]=i.value.trim()});
 try{localStorage.setItem("dme-wrp-sg",JSON.stringify(sg))}catch(e){}
 const ne=document.getElementById("wrp-note"),note=ne?ne.value.trim():undefined;
 if(!isViewer()){let ch=false;
  if(note!==undefined&&(w.wrpNote||"")!==note){if(note)w.wrpNote=note;else delete w.wrpNote;ch=true}
  if(DB.settings){const S=DB.settings.wspNames||(DB.settings.wspNames={}),C=(DB.certCfg&&DB.certCfg.sigs)||[];
   ["ed","dme"].forEach(k=>{if(!(k in nm))return;const g=WSP_SG.find(x=>x.k===k),c=C.find(x=>x&&g.re.test(x.t||"")),f=c&&c.n&&!/^name$/i.test(c.n.trim())?c.n:"";
    const v=nm[k]&&nm[k]!==f?nm[k]:undefined;if((S[k]||undefined)!==v){if(v)S[k]=v;else delete S[k];ch=true}});
   if("cd" in nm){const auto=wspNoOther((wspVals(w)||{}).director||w.director||w.focal||"");const v=nm.cd&&nm.cd!==auto?nm.cd:undefined;if((w.wspCd||undefined)!==v){if(v)w.wspCd=v;else delete w.wspCd;ch=true}}}
  if(ch)persist()}
 return{sg,nm,note,sched:!!document.getElementById("wrp-sched")?.checked,comments:!!document.getElementById("wrp-cm")?.checked}}
function wrpGo(w,how){const o=wrpOpts(w);closeSheet();return how==="print"?wrpPrint(w,o):wrpDownload(w,o)}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest('[data-act^="wrp-"]');if(!b)return;const w=DB.workshops.find(x=>x.id===b.dataset.id);if(!w)return;
 e.preventDefault();e.stopImmediatePropagation();const a=b.dataset.act;
 if(a==="wrp-open")return sheetWrp(w);if(a==="wrp-dl")return wrpGo(w,"dl");if(a==="wrp-print")return wrpGo(w,"print")},true);
["wrp-open","wrp-dl","wrp-print"].forEach(a=>VIEW_ACTS.add(a));

/* ---------- the screen report, the text copy and Excel list the faculty ---------- */
function wrpFacHtml(w){const F=wrpFaculty(w);if(!F.length)return`<h4>2 · Faculty and facilitators</h4><p class="subt">No faculty recorded. Add them to the proposal's faculty list.</p>`;
 return`<h4>2 · Faculty and facilitators</h4><p class="subt" style="margin:0 0 6px">${esc(wrpFacLine(F))}</p><div class="tblwrap" id="wrp-fac"><table><thead><tr><th>Name</th><th>Designation</th><th>Institution</th><th>Role</th><th>Sessions</th></tr></thead><tbody>
 ${F.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.desig)||"—"}</td><td>${esc(wrpInst(p))}</td><td>${esc(p.roles.join(", "))}</td><td class="wrapcell">${esc(p.sessions.join("; "))||"—"}</td></tr>`).join("")}</tbody></table></div>`}
{const _r=reportDoc;reportDoc=function(w){let h=_r.apply(this,arguments);if(h.includes('data-act="wrp-open"'))return h;
 h=h.replace("<h4>4 · Financial statement</h4>","<h4>5 · Financial statement</h4>").replace("<h4>3 · Feedback</h4>","<h4>4 · Feedback</h4>").replace("<h4>2 · Participation</h4>",wrpFacHtml(w)+"<h4>3 · Participation</h4>");
 return h.replace('<button class="btn small" data-act="ws-copyrep">',`<button class="btn small primary" data-act="wrp-open" data-id="${w.id}">Print report</button><button class="btn small" data-act="ws-copyrep">`)}}
{const _t=reportText;reportText=function(w){const t=_t.apply(this,arguments),F=wrpFaculty(w);
 const fac=["2. FACULTY AND FACILITATORS",F.length?wrpFacLine(F):"None recorded",...F.map((p,i)=>`  ${i+1}. ${p.name}${p.desig?", "+p.desig:""} (${wrpInst(p)}) – ${p.roles.join(", ")}${p.sessions.length?"; sessions: "+p.sessions.join("; "):""}`),""];
 return t.replace("\n4. FINANCIAL STATEMENT","\n5. FINANCIAL STATEMENT").replace("\n3. FEEDBACK","\n4. FEEDBACK").replace("\n2. PARTICIPATION","\n"+fac.join("\n")+"\n3. PARTICIPATION")}}
{const _e=EXPORTS.ws;EXPORTS.ws=function(id){const r=_e.apply(this,arguments),w=DB.workshops.find(x=>x.id===id);if(!w||!r||!r.sheets)return r;
 const F=wrpFaculty(w);r.sheets.splice(1,0,sheetFrom("Faculty",F.length?F.map((p,i)=>({"No.":i+1,"Name":p.name,"Designation":p.desig,"Institution":wrpInst(p),"Role":p.roles.join(", "),"Sessions":p.sessions.join("; ")})):[{"Faculty":"None recorded"}]));return r}}
