/* =====================================================================
   P116 · ATTENDANCE TRENDS (PGT attendance → "Trends", next to Daily review)
   How presence, lateness and absence change over time, to see whether the
   attendance policies are working. Uses the same rules as the daily report
   (morning check-in, approved post-call days off and excuses not counted as
   absent, leave apart): each day is worked out once with `mcRange` and kept
   in memory (`TR.days`). Punches are read 60 days at a time (`dme_bio_get`
   allows 62), so any range works; "All" reads back until a stretch of 60
   days has no punches (or 3 years). Today is left out (the day is not over).
   - Dates: from / to, quick ranges (`data-trq`), "All" (`UI.trAll`), group
     by day / week / month (`UI.trBy`, auto by length); the department chips
     of the page narrow it (`UI.bioSp`).
   - Key figures with the change from the first to the last period, two
     charts (share on time / late / absent per period; late % and absent %
     lines), a table per period (`#tr-tbl`) and per department (`#tr-dep`).
   - "Download PDF" (`tr-pdf`, jsPDF, A4) and Excel (`EXPORTS.trend`).
   No SQL.
   ===================================================================== */
const TR={days:{},sig:"",busy:false,err:"",prog:"",allFrom:null,allDone:false,gen:0};
const TR_CHUNK=60,TR_BACK=3*365;
const trYest=()=>bioAdd(iso(TODAY),-1);
function trSig(){return[(DB.bioduty||[]).length,(DB.bioex||[]).length,(DB.biorev||[]).filter(r=>r.applied).length,(DB.pgts||[]).length,(DB.leaves||[]).length,LIVE?"":(DB.bioLocal||[]).length,JSON.stringify((DB.settings.bio||{}).mc||{}),(DB.settings.bioHol||[]).length].join("|")}
function trCheck(){const s=trSig();if(s!==TR.sig){TR.days={};TR.sig=s;TR.allFrom=null;TR.allDone=false;TR.gen++}}
function trCfg(){if(!UI.trBy)UI.trBy="auto";const y=trYest();if(!UI.trT||UI.trT>y)UI.trT=y;if(!UI.trF)UI.trF=bioAdd(UI.trT,-29);if(UI.trF>UI.trT)UI.trF=UI.trT;
 if(UI.trAll&&TR.allDone&&TR.allFrom){UI.trF=TR.allFrom;UI.trT=y}return{f:UI.trF,t:UI.trT}}

/* punches for a stretch of days (with the day before, as the attendance page loads them) */
async function trRows(a,b){if(LIVE&&SYNC&&SYNC.sb){const{data,error}=await SYNC.sb.rpc("dme_bio_get",{p_from:bioAdd(a,-1),p_to:b});if(error||!data||data.error)throw new Error(error?error.message:data?data.error:"no answer");return data.rows||[]}
 const end=bioAdd(b,2),from=bioAdd(a,-1);return(DB.bioLocal||[]).filter(r=>r.t>=from&&r.t<end).sort((x,y)=>x.t<y.t?-1:1)}
/* each day's figures by department, with the PGTs absent and late */
function trDayCalc(D){const by={};brdAll(()=>mcRange(D,D)).forEach(o=>{const s=o.p.spec||"No department",x=by[s]||(by[s]={ok:0,late:0,abs:0,lv:0,exc:0,A:[],L:[]});
 x.ok+=o.ok;x.late+=o.late.length;x.abs+=o.abs.length;x.exc+=o.exc.length;if(o.lv.length)x.lv++;if(o.abs.length)x.A.push(o.p.id);if(o.late.length)x.L.push(o.p.id)});return by}
function trCompute(rows,a,b){const keep={rows:BIO.rows,key:BIO.key,at:BIO.at,err:BIO.err};BIO.rows=rows;BIO.key="tr|"+a+"|"+b;BIO.at=Date.now();
 try{for(let D=a;D<=b;D=bioAdd(D,1))TR.days[D]=trDayCalc(D)}finally{BIO.rows=keep.rows;BIO.key=keep.key;BIO.at=keep.at;BIO.err=keep.err}}
async function trLoad(f,t){if(TR.busy)return;TR.busy=true;TR.err="";const g=TR.gen;
 try{const miss=[];for(let D=f;D<=t;D=bioAdd(D,1))if(!TR.days[D])miss.push(D);
  const parts=[];let s=null,p=null;miss.forEach(D=>{if(s&&bioAdd(p,1)===D&&rgDays(s,D)<=TR_CHUNK)p=D;else{if(s)parts.push([s,p]);s=p=D}});if(s)parts.push([s,p]);
  for(let i=0;i<parts.length;i++){TR.prog=`Reading the machine records… ${i+1} of ${parts.length}`;if(route.v==="bio")render();const[a,b]=parts[i],rows=await trRows(a,b);if(g!==TR.gen)return;trCompute(rows,a,b);await new Promise(r=>setTimeout(r,0))}}
 catch(e){TR.err=String(e.message||e)}finally{TR.busy=false;TR.prog="";if(route.v==="bio")setTimeout(()=>render(),0)}}
/* "All": back from yesterday until 60 days with no punches */
async function trLoadAll(){if(TR.busy||TR.allDone)return;TR.busy=true;TR.err="";const g=TR.gen;
 try{if(!LIVE){const L=(DB.bioLocal||[]).map(r=>String(r.t).slice(0,10)).sort();TR.allFrom=L.length?(L[0]<trYest()?L[0]:trYest()):null;TR.allDone=true;return}
  let b=trYest(),first=null,n=0;
  while(rgDays(b,trYest())<TR_BACK){const a=bioAdd(b,-(TR_CHUNK-1));n++;TR.prog=`Looking for the first records… ${fd(a)} to ${fd(b)}`;if(route.v==="bio")render();
   const rows=await trRows(a,b);if(g!==TR.gen)return;const own=rows.filter(r=>String(r.t).slice(0,10)>=a);if(!own.length)break;
   first=own.map(r=>String(r.t).slice(0,10)).sort()[0];trCompute(rows,a,b);b=bioAdd(a,-1);await new Promise(r=>setTimeout(r,0))}
  TR.allFrom=first;TR.allDone=true}
 catch(e){TR.err=String(e.message||e)}finally{TR.busy=false;TR.prog="";if(route.v==="bio")setTimeout(()=>render(),0)}}

/* periods */
function trBy(f,t){const n=rgDays(f,t),b=UI.trBy||"auto";return b!=="auto"?b:n<=45?"day":n<=190?"week":"month"}
const trMon=D=>{const d=P(D),k=(d.getDay()+6)%7;return bioAdd(D,-k)};
function trKey(D,by){return by==="month"?D.slice(0,7):by==="week"?trMon(D):D}
function trLbl(k,by,long){if(by==="month")return P(k+"-01").toLocaleDateString("en-GB",{month:long?"long":"short",year:"numeric"});
 const o=P(k).toLocaleDateString("en-GB",{day:"numeric",month:"short",...(long?{year:"numeric"}:{})});return by==="week"?(long?"Week from ":"w/c ")+o:o}
const trZ=()=>({ok:0,late:0,abs:0,lv:0,exc:0,days:0,A:new Set(),L:new Set()});
const trAdd=(x,y)=>{x.ok+=y.ok;x.late+=y.late;x.abs+=y.abs;x.lv+=y.lv;x.exc+=y.exc;y.A.forEach(i=>x.A.add(i));y.L.forEach(i=>x.L.add(i))};
const trDuty=x=>x.ok+x.late+x.abs;
const trP=(v,x)=>{const d=trDuty(x);return d?v/d*100:null};
const trPc=v=>v==null?"—":(Math.round(v*10)/10).toFixed(1)+"%";
function trData(f,t){const by=trBy(f,t),sp=UI.bioSp||"",B=new Map(),Dp=new Map(),T=trZ();let missing=0;
 for(let D=f;D<=t;D=bioAdd(D,1)){const day=TR.days[D];if(!day){missing++;continue}const k=trKey(D,by);if(!B.has(k))B.set(k,trZ());const b=B.get(k);let any=false;
  Object.entries(day).forEach(([s,x])=>{if(sp&&s!==sp)return;const y={...x,A:x.A,L:x.L};if(trDuty(y))any=true;trAdd(b,y);trAdd(T,y);if(!Dp.has(s))Dp.set(s,{all:trZ(),B:new Map()});const dp=Dp.get(s);trAdd(dp.all,y);if(!dp.B.has(k))dp.B.set(k,trZ());trAdd(dp.B.get(k),y)});
  if(any){b.days++;T.days++}}
 const P_=[...B.entries()].filter(([,x])=>trDuty(x)).map(([k,x])=>({k,x}));
 const deps=[...Dp.entries()].filter(([,v])=>trDuty(v.all)).sort((a,b)=>specIdx(a[0])-specIdx(b[0])||a[0].localeCompare(b[0])).map(([s,v])=>{const ks=P_.map(p=>p.k).filter(k=>v.B.has(k)&&trDuty(v.B.get(k)));
  const hv=trHalves(P_,p=>v.B.get(p.k));return{s,x:v.all,first:hv?hv.A:null,last:hv?hv.B:null}});
 return{by,P:P_,deps,T,missing,f,t}}
/* first half of the periods against the second half (the middle one left out when odd) */
function trHalves(Ps,get){const n=Ps.length;if(n<2)return null;const h=Math.floor(n/2),A=trZ(),B=trZ();let a0=null,a1=null,b0=null,b1=null;
 Ps.slice(0,h).forEach(p=>{const x=get(p);if(x){trAdd(A,x);a0=a0||p.k;a1=p.k}});Ps.slice(n-h).forEach(p=>{const x=get(p);if(x){trAdd(B,x);b0=b0||p.k;b1=p.k}});
 return trDuty(A)&&trDuty(B)?{A,B,a0,a1,b0,b1}:null}
const trSpan=(a,b,by)=>a===b?trLbl(a,by,true):`${trLbl(a,by,true)} to ${by==="week"?trLbl(b,by,true).replace(/^Week from /,"week from "):trLbl(b,by,true)}`;
function trChange(a,b,k){if(!a||!b)return null;const x=trP(a[k],a),y=trP(b[k],b);return x==null||y==null?null:y-x}
const trNice=mx=>{const st=[1,2,5,10,20,25].find(s=>mx/s<=5)||25;return{top:Math.max(st,Math.ceil(mx/st)*st),st}};
const trEnds=(ya,yb,gap)=>{if(Math.abs(ya-yb)>=gap)return[ya,yb];const m=(ya+yb)/2;return ya<=yb?[m-gap/2,m+gap/2]:[m+gap/2,m-gap/2]};
const trChTxt=(c,good)=>c==null?"":Math.abs(c)<0.05?"no change":`${c>0?"up":"down"} ${Math.abs(c).toFixed(1)} points`;
function trSummary(Dt){const{P:Ps,T,by,f,t}=Dt;if(!Ps.length)return[];const hv=trHalves(Ps,p=>p.x);
 const L=[`${fd(f)} to ${fd(t)}${UI.bioSp?` · ${UI.bioSp}`:""}: ${T.days} working day${T.days===1?"":"s"}, ${trDuty(T).toLocaleString()} PGT duty days. ${trPc(trP(T.ok,T))} on time, ${trPc(trP(T.late,T))} late and ${trPc(trP(T.abs,T))} absent.`];
 if(hv){const{A,B}=hv,ca=trChange(A,B,"abs"),cl=trChange(A,B,"late");
  L.push(`First half (${trSpan(hv.a0,hv.a1,by)}) against second half (${trSpan(hv.b0,hv.b1,by)}):`);
  L.push(`Absence ${trPc(trP(A.abs,A))} → ${trPc(trP(B.abs,B))}, ${trChTxt(ca)}. Late arrivals ${trPc(trP(A.late,A))} → ${trPc(trP(B.late,B))}, ${trChTxt(cl)}. On time ${trPc(trP(A.ok,A))} → ${trPc(trP(B.ok,B))}.`)}
 return L}

/* ---------- charts (SVG) ---------- */
const TR_COL={ok:"var(--ok)",late:"var(--warn)",abs:"var(--bad)"};
function trStackSvg(Ps,by){const n=Ps.length,W=Math.max(320,Math.min(1100,n*28+60)),H=210,l=36,r=8,tp=10,bt=40,cw=(W-l-r)/n,bw=Math.max(3,Math.min(34,cw*.72)),ph=H-tp-bt,step=Math.ceil(n/Math.max(4,Math.floor((W-l-r)/62)));
 let g="";[0,25,50,75,100].forEach(v=>{const y=tp+ph*(1-v/100);g+=`<line x1="${l}" x2="${W-r}" y1="${y}" y2="${y}" class="tr-grid"/><text x="${l-5}" y="${y+3.5}" class="tr-ax" text-anchor="end">${v}%</text>`});
 Ps.forEach((p,i)=>{const d=trDuty(p.x),x=l+i*cw+(cw-bw)/2;let y=tp+ph;
  [["ok","On time"],["late","Late"],["abs","Absent"]].forEach(([k,lb])=>{const h=d?p.x[k]/d*ph:0;if(h<=0)return;y-=h;g+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${TR_COL[k]}" class="tr-seg"><title>${esc(trLbl(p.k,by,true))} · ${lb}: ${p.x[k]} (${trPc(p.x[k]/d*100)})</title></rect>`});
  if(i%step===0)g+=`<text x="${(l+i*cw+cw/2).toFixed(1)}" y="${H-bt+14}" class="tr-ax" text-anchor="middle">${esc(trLbl(p.k,by))}</text>`});
 return`<svg viewBox="0 0 ${W} ${H}" class="tr-svg" role="img" aria-label="Share of PGTs on duty who were on time, late or absent, by ${by}">${g}</svg>`}
function trLineSvg(Ps,by){const n=Ps.length,W=Math.max(360,Math.min(1100,n*28+60)),H=200,l=36,r=104,tp=12,bt=36,ph=H-tp-bt,cw=n>1?(W-l-r)/(n-1):0,step=Math.ceil(n/Math.max(4,Math.floor((W-l-r)/62)));
 const V=k=>Ps.map(p=>trP(p.x[k],p.x)||0),{top,st}=trNice(Math.max(5,...V("abs"),...V("late"))),X=i=>n>1?l+i*cw:l+(W-l-r)/2,Y=v=>tp+ph*(1-v/top);
 const ends=trEnds(Y(V("late")[n-1]),Y(V("abs")[n-1]),13);
 let g="";for(let v=0;v<=top;v+=st){const y=Y(v);g+=`<line x1="${l}" x2="${W-r}" y1="${y}" y2="${y}" class="tr-grid"/><text x="${l-5}" y="${y+3.5}" class="tr-ax" text-anchor="end">${Math.round(v)}%</text>`}
 Ps.forEach((p,i)=>{if(i%step===0)g+=`<text x="${X(i).toFixed(1)}" y="${H-bt+14}" class="tr-ax" text-anchor="middle">${esc(trLbl(p.k,by))}</text>`});
 [["late","Late"],["abs","Absent"]].forEach(([k,lb])=>{const v=V(k);g+=`<polyline fill="none" stroke="${TR_COL[k]}" stroke-width="2" points="${v.map((y,i)=>X(i).toFixed(1)+","+Y(y).toFixed(1)).join(" ")}"/>`;
  v.forEach((y,i)=>{g+=`<circle cx="${X(i).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="${n>40?2:3.5}" fill="${TR_COL[k]}" class="tr-dot"><title>${esc(trLbl(Ps[i].k,by,true))} · ${lb}: ${trPc(y)}</title></circle>`});
  g+=`<text x="${X(n-1)+8}" y="${ends[k==="late"?0:1]+4}" class="tr-end">${lb} ${trPc(v[n-1])}</text>`});
 return`<svg viewBox="0 0 ${W} ${H}" class="tr-svg" role="img" aria-label="Late and absent, percent of PGTs on duty, by ${by}">${g}</svg>`}

/* ---------- the page ---------- */
const TR_Q=[["30","Last 30 days"],["90","Last 3 months"],["m0","This month"],["m1","Last month"],["y","This year"],["all","All"]];
function trHtml(){trCheck();const{f,t}=trCfg(),n=rgDays(f,t);
 const ctl=`<div class="tr-ctl"><label>From <input type="date" id="tr-f" value="${f}" max="${trYest()}"></label><label>To <input type="date" id="tr-t" value="${t}" max="${trYest()}"></label>
  <label>Show by <select id="tr-by">${[["auto","Best fit"],["day","Day"],["week","Week"],["month","Month"]].map(([k,l])=>`<option value="${k}"${(UI.trBy||"auto")===k?" selected":""}>${l}</option>`).join("")}</select></label>
  <span class="tr-q" role="group" aria-label="Quick dates">${TR_Q.map(([k,l])=>`<button class="chip" data-trq="${k}" aria-pressed="${k==="all"?!!UI.trAll:UI.trQ===k&&!UI.trAll}">${l}</button>`).join("")}</span>
  <span class="actions"><button class="btn small primary" data-act="tr-pdf">Download PDF</button>${xbtn("trend","Excel")}<button class="btn small" data-act="tr-refresh">Refresh</button></span></div>`;
 const head=`<div class="panel tr" id="tr" style="display:grid;gap:12px"><div><h3 style="margin:0">Attendance trends${UI.bioSp?` · ${esc(UI.bioSp)}`:" · all departments"}</h3><p class="subt" style="margin:2px 0 0">The same rules as the daily report: morning check-in; approved post-call days off and excuses are not absences; leave is apart. Today is left out. Use the department buttons above for one department.</p></div>${ctl}`;
 if(UI.trAll&&!TR.allDone){if(!TR.busy)trLoadAll();return head+`<p class="subt" id="tr-wait" style="margin:0">${esc(TR.prog||"Looking for the first records…")}</p></div>`}
 if(UI.trAll&&TR.allDone&&!TR.allFrom)return head+`<p class="subt" style="margin:0">No punches found.</p></div>`;
 const miss=[];for(let D=f;D<=t;D=bioAdd(D,1))if(!TR.days[D])miss.push(D);
 if(miss.length){if(!TR.busy&&!TR.err)trLoad(f,t);return head+(TR.err?`<div class="flag" style="margin:0">Could not read the records: ${esc(TR.err)} <button class="btn small" data-act="tr-refresh">Try again</button></div>`:`<p class="subt" id="tr-wait" style="margin:0">${esc(TR.prog||"Reading the machine records…")} (${n} days)</p>`)+`</div>`}
 const Dt=trData(f,t),{P:Ps,deps,T,by}=Dt;
 if(!Ps.length)return head+`<p class="subt" style="margin:0">No PGTs on duty in these dates.</p></div>`;
 const hv=trHalves(Ps,p=>p.x),tile=(k,l,cls)=>{const c=hv?trChange(hv.A,hv.B,k):null,good=k==="ok"?c>0:c<0;
  return`<div class="dms-tile ${cls}"><b>${trPc(trP(T[k],T))}</b><span>${l} · ${T[k].toLocaleString()}</span>${c!=null&&Math.abs(c)>=0.05?`<span class="tr-ch ${good?"g":"b"}">${c>0?"▲":"▼"} ${Math.abs(c).toFixed(1)} points, first half to second half</span>`:""}</div>`};
 const tiles=`<div class="dms-tiles" id="tr-tiles"><div class="dms-tile"><b>${T.days}</b><span>working days · ${trDuty(T).toLocaleString()} PGT duty days</span></div>${tile("ok","on time","ok")}${tile("late","late","warn")}${tile("abs","absent","bad")}</div>`;
 const sum=`<div id="tr-sum">${trSummary(Dt).map(l=>`<p style="margin:0">${esc(l)}</p>`).join("")}</div>`;
 const leg=`<div class="tr-leg"><span><i style="background:var(--ok)"></i>On time</span><span><i style="background:var(--warn)"></i>Late</span><span><i style="background:var(--bad)"></i>Absent</span></div>`;
 const charts=`<div class="tr-charts"><figure class="tr-fig"><figcaption><b>On time, late and absent</b> <span class="subt">share of PGTs on duty, by ${by}</span></figcaption>${leg}<div class="tr-scroll">${trStackSvg(Ps,by)}</div></figure>
  <figure class="tr-fig"><figcaption><b>Late and absent</b> <span class="subt">% of PGTs on duty, by ${by}</span></figcaption><div class="tr-leg"><span><i style="background:var(--warn)"></i>Late</span><span><i style="background:var(--bad)"></i>Absent</span></div><div class="tr-scroll">${trLineSvg(Ps,by)}</div></figure></div>`;
 const per=`<h4 style="margin:4px 0 0">By ${by}</h4><div class="tblwrap"><table id="tr-tbl"><thead><tr><th>${by==="day"?"Day":by==="week"?"Week":"Month"}</th><th class="num">Working days</th><th class="num">PGT duty days</th><th class="num">On time</th><th class="num">Late</th><th class="num">Absent</th><th class="num">On time %</th><th class="num">Late %</th><th class="num">Absent %</th><th class="num">PGTs absent</th><th class="num">PGTs late</th></tr></thead><tbody>
  ${Ps.map(p=>`<tr><td>${esc(trLbl(p.k,by,true))}</td><td class="num">${p.x.days}</td><td class="num">${trDuty(p.x)}</td><td class="num">${p.x.ok}</td><td class="num">${p.x.late}</td><td class="num">${p.x.abs}</td><td class="num">${trPc(trP(p.x.ok,p.x))}</td><td class="num">${trPc(trP(p.x.late,p.x))}</td><td class="num"><b>${trPc(trP(p.x.abs,p.x))}</b></td><td class="num">${p.x.A.size}</td><td class="num">${p.x.L.size}</td></tr>`).join("")}
  ${Ps.length>1?`<tr class="tot"><td><b>All</b></td><td class="num">${T.days}</td><td class="num">${trDuty(T)}</td><td class="num">${T.ok}</td><td class="num">${T.late}</td><td class="num">${T.abs}</td><td class="num">${trPc(trP(T.ok,T))}</td><td class="num">${trPc(trP(T.late,T))}</td><td class="num"><b>${trPc(trP(T.abs,T))}</b></td><td class="num">${T.A.size}</td><td class="num">${T.L.size}</td></tr>`:""}</tbody></table></div>`;
 const chg=(d,k)=>{const c=trChange(d.first,d.last,k);if(c==null)return"—";if(Math.abs(c)<0.05)return"no change";const good=c<0;return`<span class="tr-ch ${good?"g":"b"}">${c>0?"▲":"▼"} ${Math.abs(c).toFixed(1)}</span>`};
 const dep=deps.length?`<h4 style="margin:4px 0 0">By department</h4><div class="tblwrap"><table id="tr-dep"><thead><tr><th>Department</th><th class="num">PGT duty days</th><th class="num">On time %</th><th class="num">Late %</th><th class="num">Absent %</th><th class="num">Absent %, first half</th><th class="num">Absent %, second half</th><th class="num">Change in absence (points)</th><th class="num">Change in lateness (points)</th></tr></thead><tbody>
  ${deps.map(d=>`<tr><td>${esc(d.s)}</td><td class="num">${trDuty(d.x)}</td><td class="num">${trPc(trP(d.x.ok,d.x))}</td><td class="num">${trPc(trP(d.x.late,d.x))}</td><td class="num"><b>${trPc(trP(d.x.abs,d.x))}</b></td><td class="num">${d.first?trPc(trP(d.first.abs,d.first)):"—"}</td><td class="num">${d.last?trPc(trP(d.last.abs,d.last)):"—"}</td><td class="num">${chg(d,"abs")}</td><td class="num">${chg(d,"late")}</td></tr>`).join("")}</tbody></table></div>`:"";
 return head+tiles+sum+charts+per+dep+`<p class="subt" style="margin:0">Percentages are of PGTs on duty (on time + late + absent). ▲ / ▼: change from the first half of the dates chosen to the second half; for lateness and absence, down is better.</p></div>`}

/* ---------- controls ---------- */
function trQuick(k){const y=trYest(),d=P(y);UI.trAll=false;UI.trQ=k;
 if(k==="30"){UI.trF=bioAdd(y,-29);UI.trT=y}else if(k==="90"){UI.trF=bioAdd(y,-89);UI.trT=y}
 else if(k==="m0"){UI.trF=iso(TODAY).slice(0,8)+"01";UI.trT=y;if(UI.trF>y)UI.trF=y.slice(0,8)+"01"}
 else if(k==="m1"){const m=new Date(TODAY.getFullYear(),TODAY.getMonth()-1,1);UI.trF=iso(m);UI.trT=iso(new Date(TODAY.getFullYear(),TODAY.getMonth(),0))}
 else if(k==="y"){UI.trF=iso(TODAY).slice(0,4)+"-01-01";UI.trT=y;if(UI.trF>y)UI.trF=y.slice(0,4)+"-01-01"}
 else if(k==="all"){UI.trAll=true;UI.trQ="all"}}
document.addEventListener("click",e=>{const q=e.target.closest&&e.target.closest("[data-trq]");if(q&&DB){trQuick(q.dataset.trq);render();return}
 const b=e.target.closest&&e.target.closest('[data-act^="tr-"]');if(!b||!DB)return;const a=b.dataset.act;
 if(a==="tr-refresh"){TR.days={};TR.allDone=false;TR.allFrom=null;TR.err="";TR.gen++;render();return}
 if(a==="tr-pdf"){e.preventDefault();trPdf();return}});
document.addEventListener("change",e=>{const t=e.target;if(!t||!DB)return;
 if(t.id==="tr-f"||t.id==="tr-t"){const v=t.value;if(!v)return;UI.trAll=false;UI.trQ="";if(t.id==="tr-f")UI.trF=v;else UI.trT=v;if(UI.trF>UI.trT)[UI.trF,UI.trT]=[UI.trT,UI.trF];render();return}
 if(t.id==="tr-by"){UI.trBy=t.value;render()}});
["tr-pdf","tr-refresh"].forEach(a=>VIEW_ACTS.add(a));
{const v=BIO_VIEWS.findIndex(x=>x[0]==="week");if(v>=0&&!BIO_VIEWS.some(x=>x[0]==="trend"))BIO_VIEWS.splice(v+1,0,["trend","Trends","dept"])}

/* ---------- Excel ---------- */
EXPORTS.trend=()=>{trCheck();const{f,t}=trCfg(),Dt=trData(f,t),{P:Ps,deps,by}=Dt,pc=(v,x)=>{const p=trP(v,x);return p==null?"":Math.round(p*10)/10};
 const days=[];for(let D=f;D<=t;D=bioAdd(D,1)){const day=TR.days[D];if(!day)continue;Object.entries(day).forEach(([s,x])=>{if(UI.bioSp&&s!==UI.bioSp)return;if(!trDuty(x)&&!x.lv)return;days.push({"Date":fd(D),"Department":s,"On time":x.ok,"Late":x.late,"Absent":x.abs,"On leave":x.lv,"Excused":x.exc,"Absent %":pc(x.abs,x)})})}
 return{file:`PGT attendance trends ${f} to ${t}${UI.bioSp?" - "+UI.bioSp:""}`,sheets:[
  sheetFrom("By "+by,Ps.map(p=>({[by==="day"?"Day":by==="week"?"Week from":"Month"]:trLbl(p.k,by,true),"Working days":p.x.days,"PGT duty days":trDuty(p.x),"On time":p.x.ok,"Late":p.x.late,"Absent":p.x.abs,"On time %":pc(p.x.ok,p.x),"Late %":pc(p.x.late,p.x),"Absent %":pc(p.x.abs,p.x),"PGTs absent":p.x.A.size,"PGTs late":p.x.L.size}))),
  sheetFrom("By department",deps.map(d=>({"Department":d.s,"PGT duty days":trDuty(d.x),"On time %":pc(d.x.ok,d.x),"Late %":pc(d.x.late,d.x),"Absent %":pc(d.x.abs,d.x),["Absent %, first half"]:d.first?pc(d.first.abs,d.first):"",["Absent %, second half"]:d.last?pc(d.last.abs,d.last):""}))),
  sheetFrom("Each day",days)]}};

/* ---------- PDF ---------- */
async function trPdf(){trCheck();const{f,t}=trCfg(),Dt=trData(f,t);if(!Dt.P.length)return toast(TR.busy?"Still reading the records… press again in a moment":"No PGTs on duty in these dates");
 try{await bioLoadPdf()}catch(e){toast(e.message);return}let d;try{d=trDraw(Dt)}catch(e){console.error(e);return toast("The PDF could not be made")}
 await obsDl(`PGT attendance trends - ${f} to ${t}${UI.bioSp?" - "+UI.bioSp.replace(/[\\/:*?"<>|]+/g," "):""}.pdf`,d.output("blob"));log(`Attendance trends downloaded (${fd(f)} to ${fd(t)}${UI.bioSp?", "+UI.bioSp:""})`,"bio");toast("PDF downloaded")}
function trDraw(Dt){const{jsPDF}=window.jspdf,d=new jsPDF({unit:"mm",format:"a4"}),W=210,H=297,M=14,CW=W-2*M,BOT=H-16,{P:Ps,deps,T,by,f,t}=Dt;
 const OK=[29,107,51],LT=[176,120,0],AB=[164,0,0],INK=[28,28,28],GR=[105,105,105],LINE=[205,198,190],SOFT=[248,244,238],BR=[109,31,43],GOLD=[176,141,87];
 const T_=(s,x,y,q={})=>{d.setFont(q.f||"helvetica",q.b?"bold":q.i?"italic":"normal");d.setFontSize(q.s||9);d.setTextColor(...(q.c||INK));
  if(q.cs&&q.a==="center"&&typeof s==="string"){d.text(s,x-(d.getTextWidth(s)+q.cs*(s.length-1))/2,y,{charSpace:q.cs});return}d.text(s,x,y,{align:q.a||"left"})};
 const wrap=(s,w,sz,b)=>{d.setFont("helvetica",b?"bold":"normal");d.setFontSize(sz||9);return d.splitTextToSize(String(s??""),w)};
 const ric=document.querySelector('img[alt="RIC logo"]')?.src;let y=0;
 const head=()=>{if(ric&&ric.startsWith("data:"))try{d.addImage(ric,"JPEG",M,8,20,20)}catch(e){}if(typeof dmetPdfLogo==="function")dmetPdfLogo(d,W-M-20,8,20);
  T_("RAWALPINDI INSTITUTE OF CARDIOLOGY",W/2,15,{f:"times",b:1,s:14.5,c:BR,a:"center"});T_("Department of Medical Education and Training",W/2,21,{f:"times",i:1,s:10.5,a:"center"});
  d.setDrawColor(...BR);d.setLineWidth(.6);d.line(M,30,W-M,30);d.setDrawColor(...GOLD);d.setLineWidth(.3);d.line(M,31.2,W-M,31.2);y=39};
 const cont=()=>{d.addPage();T_("PGT attendance trends · "+fd(f)+" to "+fd(t)+(UI.bioSp?" · "+UI.bioSp:""),M,12,{s:8,c:GR});d.setDrawColor(...BR);d.setLineWidth(.4);d.line(M,15,W-M,15);y=22};
 const need=h=>{if(y+h>BOT)cont()};
 const sec=s=>{need(16);y+=2;T_(s.toUpperCase(),M,y,{b:1,s:9.4,c:BR});d.setDrawColor(...GOLD);d.setLineWidth(.35);d.line(M,y+1.6,W-M,y+1.6);y+=7};
 const table=(cols,rows,tot)=>{const fs=7.8,pad=1.4,hdr=()=>{need(12);d.setFillColor(...BR);d.rect(M,y-3.8,CW,6,"F");let x=M;cols.forEach(c=>{const L=wrap(c.h,c.w-2*pad,7.2,1);T_(L[0]+(L[1]?"…":""),c.a==="right"?x+c.w-pad:x+pad,y,{b:1,s:7.2,c:[255,255,255],a:c.a})
   ;x+=c.w});y+=5.6};hdr();
  rows.concat(tot?[tot]:[]).forEach((r,i)=>{const isT=tot&&i===rows.length,h=5;if(y+h>BOT){cont();hdr()}if(isT||i%2){d.setFillColor(...(isT?[240,232,222]:SOFT));d.rect(M,y-3.5,CW,h,"F")}
   let x=M;r.forEach((v,j)=>{const c=cols[j];T_(String(v),c.a==="right"?x+c.w-pad:x+pad,y,{s:fs,b:isT,a:c.a});x+=c.w});d.setDrawColor(...LINE);d.setLineWidth(.12);d.line(M,y+1.5,W-M,y+1.5);y+=h});y+=3};
 head();
 T_("PGT ATTENDANCE TRENDS",W/2,y,{f:"times",b:1,s:16,a:"center",cs:1.6});y+=6;
 T_(`${fd(f)} to ${fd(t)} · ${UI.bioSp||"All departments"} · by ${by}`,W/2,y,{s:9,c:GR,a:"center"});y+=4.5;
 T_(`Prepared ${new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}`,W/2,y,{s:8,c:GR,a:"center"});y+=6;
 /* key figures */
 const hv=trHalves(Ps,p=>p.x),kf=[["WORKING DAYS",String(T.days),`${trDuty(T).toLocaleString()} PGT duty days`,INK],["ON TIME",trPc(trP(T.ok,T)),"ok",OK],["LATE",trPc(trP(T.late,T)),"late",LT],["ABSENT",trPc(trP(T.abs,T)),"abs",AB]];
 {const cw=CW/4,h=19;kf.forEach(([l,v,k,c],i)=>{const x=M+i*cw;d.setFillColor(...SOFT);d.rect(x+(i?1:0),y,cw-(i?1:0),h,"F");d.setFillColor(...GOLD);d.rect(x+(i?1:0),y,cw-(i?1:0),.7,"F");
   T_(l,x+3,y+4.8,{b:1,s:7,c:GR});T_(v,x+3,y+11.5,{b:1,s:14,c});
   let sub=k.includes("duty")?k:"";if(!sub&&hv){const ch=trChange(hv.A,hv.B,k);if(ch!=null)sub=Math.abs(ch)<0.05?"no change, first half to second":`${ch>0?"up":"down"} ${Math.abs(ch).toFixed(1)} points, first half to second`}
   if(sub)T_(wrap(sub,cw-6,7),x+3,y+15.8,{s:7,c:GR})});y+=h+6}
 sec("Summary");trSummary(Dt).forEach(l=>{wrap(l,CW,9).forEach(s=>{need(5);T_(s,M,y,{s:9});y+=4.3});y+=1.2});y+=2;
 /* chart 1: stacked bars */
 const n=Ps.length,step=Math.ceil(n/12);
 const legend=(items)=>{let x=M;items.forEach(([lb,c])=>{d.setFillColor(...c);d.rect(x,y-2.6,3,3,"F");T_(lb,x+4.2,y,{s:7.8});x+=6+d.getTextWidth(lb)+4});y+=4};
 sec(`On time, late and absent (share of PGTs on duty, by ${by})`);need(70);legend([["On time",OK],["Late",LT],["Absent",AB]]);
 {const l=M+10,r=W-M,ch=52,top=y+2,bot=top+ch,cw=(r-l)/n,bw=Math.max(.8,Math.min(9,cw*.72));
  [0,50,100].forEach(v=>{const yy=bot-ch*v/100;d.setDrawColor(225,220,212);d.setLineWidth(.15);d.line(l,yy,r,yy);T_(v+"%",l-1.5,yy+1,{s:6.5,c:GR,a:"right"})});
  Ps.forEach((p,i)=>{const du=trDuty(p.x),x=l+i*cw+(cw-bw)/2;let yy=bot;[["ok",OK],["late",LT],["abs",AB]].forEach(([k,c])=>{const h=du?p.x[k]/du*ch:0;if(h<=0)return;yy-=h;d.setFillColor(...c);d.rect(x,yy,bw,h,"F")});
   if(i%step===0)T_(trLbl(p.k,by),l+i*cw+cw/2,bot+4,{s:6.3,c:GR,a:"center"})});y=bot+9}
 /* chart 2: late and absent lines */
 sec(`Late and absent (% of PGTs on duty, by ${by})`);need(66);legend([["Late",LT],["Absent",AB]]);
 {const l=M+10,r=W-M-24,ch=48,top=y+2,bot=top+ch,V=k=>Ps.map(p=>trP(p.x[k],p.x)||0),{top:tp,st}=trNice(Math.max(5,...V("abs"),...V("late"))),X=i=>n>1?l+i*(r-l)/(n-1):(l+r)/2,Y=v=>bot-ch*v/tp;
  const ends=trEnds(Y(V("late")[n-1]),Y(V("abs")[n-1]),3.4);for(let v=0;v<=tp;v+=st){d.setDrawColor(225,220,212);d.setLineWidth(.15);d.line(l,Y(v),r,Y(v));T_(Math.round(v)+"%",l-1.5,Y(v)+1,{s:6.5,c:GR,a:"right"})}
  Ps.forEach((p,i)=>{if(i%step===0)T_(trLbl(p.k,by),X(i),bot+4,{s:6.3,c:GR,a:"center"})});
  [["late",LT,"Late"],["abs",AB,"Absent"]].forEach(([k,c,lb])=>{const v=V(k);d.setDrawColor(...c);d.setLineWidth(.6);for(let i=1;i<n;i++)d.line(X(i-1),Y(v[i-1]),X(i),Y(v[i]));
   d.setFillColor(...c);v.forEach((q,i)=>d.circle(X(i),Y(q),n>40?.35:.7,"F"));T_(`${lb} ${trPc(v[n-1])}`,X(n-1)+2,ends[k==="late"?0:1]+1,{s:7,b:1,c})});y=bot+9}
 /* tables */
 sec(`By ${by}`);
 table([{h:by==="day"?"Day":by==="week"?"Week from":"Month",w:34},{h:"Days",w:13,a:"right"},{h:"Duty days",w:18,a:"right"},{h:"On time",w:16,a:"right"},{h:"Late",w:13,a:"right"},{h:"Absent",w:15,a:"right"},{h:"On time %",w:18,a:"right"},{h:"Late %",w:16,a:"right"},{h:"Absent %",w:17,a:"right"},{h:"PGTs absent",w:CW-160,a:"right"}],
  Ps.map(p=>[trLbl(p.k,by,true),p.x.days,trDuty(p.x),p.x.ok,p.x.late,p.x.abs,trPc(trP(p.x.ok,p.x)),trPc(trP(p.x.late,p.x)),trPc(trP(p.x.abs,p.x)),p.x.A.size]),
  Ps.length>1?["All",T.days,trDuty(T),T.ok,T.late,T.abs,trPc(trP(T.ok,T)),trPc(trP(T.late,T)),trPc(trP(T.abs,T)),T.A.size]:null);
 if(deps.length){sec("By department");const cg=(x,k)=>{const c=trChange(x.first,x.last,k);return c==null?"—":Math.abs(c)<0.05?"0.0":(c>0?"+":"-")+Math.abs(c).toFixed(1)};
  table([{h:"Department",w:40},{h:"Duty days",w:16,a:"right"},{h:"On time %",w:17,a:"right"},{h:"Late %",w:14,a:"right"},{h:"Absent %",w:16,a:"right"},{h:"Absent % 1st half",w:27,a:"right"},{h:"Absent % 2nd half",w:27,a:"right"},{h:"Change",w:CW-157,a:"right"}],
   deps.map(x=>[x.s.length>24?x.s.slice(0,23)+"…":x.s,trDuty(x.x),trPc(trP(x.x.ok,x.x)),trPc(trP(x.x.late,x.x)),trPc(trP(x.x.abs,x.x)),x.first?trPc(trP(x.first.abs,x.first)):"—",x.last?trPc(trP(x.last.abs,x.last)):"—",cg(x,"abs")]))}
 need(12);wrap(`From the fingerprint machine's morning check-in, with the same rules as the daily report. Percentages are of PGTs on duty (on time + late + absent); approved post-call days off and excuses are not absences; PGTs on leave, on rotation outside RIC, weekly off days and holidays are not counted. Change = absent % in the second half of the dates minus the first half, in points; for lateness and absence, a minus is better.`,CW,7.4).forEach(s=>{T_(s,M,y,{s:7.4,c:GR});y+=3.4});
 const np=d.getNumberOfPages();for(let i=1;i<=np;i++){d.setPage(i);d.setDrawColor(...GOLD);d.setLineWidth(.3);d.line(M,H-11,W-M,H-11);T_("DME&T, Rawalpindi Institute of Cardiology",M,H-7,{s:7.2,c:GR});T_(`Page ${i} of ${np}`,W-M,H-7,{s:7.2,c:GR,a:"right"})}
 return d}

if(!document.getElementById("p116-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p116-css">
#tr{grid-template-columns:minmax(0,1fr)}
.tr-ctl{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.tr-ctl label{display:inline-flex;gap:6px;align-items:center;font-size:13px;color:var(--muted)}.tr-ctl .actions{margin-left:auto}
.tr-q{display:flex;flex-wrap:wrap;gap:6px}
.tr-ch{display:block;font-size:12px;font-weight:700}.tr-ch.g{color:var(--ok)}.tr-ch.b{color:var(--bad)}td .tr-ch{display:inline}
#tr-sum{display:grid;gap:4px}
.tr-charts{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}@media(min-width:1100px){.tr-charts{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.tr-fig{margin:0;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--surface);min-width:0}.tr-fig figcaption{margin-bottom:4px}
.tr-scroll{overflow-x:auto}.tr-svg{display:block;width:100%;min-width:300px;height:auto}
.tr-grid{stroke:var(--line);stroke-width:1}.tr-ax{font-size:10px;fill:var(--muted)}.tr-end{font-size:11px;font-weight:700;fill:var(--ink)}.tr-seg{stroke:var(--surface);stroke-width:1}.tr-dot{stroke:var(--surface);stroke-width:1.5}
.tr-leg{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--muted);margin:2px 0 6px}.tr-leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
</style>`);
