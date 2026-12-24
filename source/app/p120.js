/* =====================================================================
   p120 · Observerships kept on paper, brought into the app; the fee on each challan
   1 "Bring over from paper" (one at a time, sheetObsPaper) or "From Excel" (many at once,
     sheetObsPaperXl, template EXPORTS.obstpl): an observership already running (or finished)
     whose fee was paid on paper. It goes straight to Current / Upcoming / Completed: details,
     dates, office order, the fees already paid (first and an extension, with the paper receipt
     or challan no.; cash already with Accounts or not), and attendance kept on the paper
     register until a date (v.paper {to,P,A}). Paper days are not counted as absent; the
     present/absent days from the register are added to the attendance %. From then on
     everything is done here: kiosk attendance, extensions (new challan from the app), etc.
   2 Fee per challan: issuing a challan, changing the duration, extending, and "Change the
     fee" on any unpaid challan take an amount (standard from Settings: first period fee1,
     each further period fee2). A different amount records only a reason (reduced / waived
     on instruction, other) and a short note, never who asked (f.std, f.adj). A waived fee
     (0) is settled at once: no challan is printed.
   ===================================================================== */
const OBS_ADJ=[["red","Reduced on instruction"],["waive","Waived on instruction"],["other","Other reason"]];
const obsAdjTxt=k=>(OBS_ADJ.find(x=>x[0]===k)||["","Changed"])[1];
const obsStdOf=(f,c)=>f.std!=null?+f.std:f.kind==="ext"?c.fee2*(+f.blocks||1):obsFee(c,+f.blocks||1);

/* ---------- 2. the fee on a challan ---------- */
function obsAmtHtml(std,cur,adj){const diff=+cur!==+std;
 return`<div id="obs-amtbox" data-std="${std}" style="display:grid;gap:10px"><label class="f">Fee for this challan (PKR) <span class="h" id="obs-amtstd">standard ${money(std)}</span><input type="number" name="amt" min="0" step="100" value="${+cur}" data-obsamt></label>
 <div class="grid2" id="obs-amtwhy" ${diff?"":"hidden"}><label class="f">Reason<select name="amtwhy">${opt(OBS_ADJ,adj&&adj.why||(+cur===0?"waive":+cur<+std?"red":"other"))}</select></label><label class="f">Note <span class="h">optional; do not write who asked</span><input name="amtnote" value="${esc(adj&&adj.note||"")}" maxlength="120"></label></div></div>`}
function obsAmtRead(std){const s=fv("amt");if(s==="")return{amt:std,adj:null};const amt=Math.round(+s);if(!isFinite(amt)||amt<0)return"Enter the fee in rupees (0 or more).";
 if(amt===+std)return{amt,adj:null};let why=fv("amtwhy")||"";if(!OBS_ADJ.some(x=>x[0]===why))why=amt===0?"waive":amt<std?"red":"other";if(amt===0)why="waive";
 return{amt,adj:{why,note:fv("amtnote").slice(0,120)}}}
function obsAmtApply(v,f,std,r){const was=+f.amt;f.std=+std;f.amt=r.amt;
 if(r.adj){f.adj={...r.adj,at:new Date().toISOString(),by:ME}}else delete f.adj;
 if(r.amt===0&&f.status!=="verified"){Object.assign(f,{status:"verified",waived:true,paidOn:iso(TODAY),vBy:ME,vAt:new Date().toISOString(),acc:{on:iso(TODAY),by:ME,nil:true}});if(f.kind==="first"&&!f.issued)f.issued={at:new Date().toISOString(),by:ME}}
 else if(r.amt>0&&f.waived&&f.acc&&f.acc.nil){delete f.waived;delete f.acc;f.status="unpaid";delete f.paidOn;delete f.vBy;delete f.vAt}
 if(r.adj||was!==r.amt)log(`Observership fee ${r.adj?obsAdjTxt(r.adj.why).toLowerCase():"set to the standard"}: ${visName(v)}, challan ${f.challan||"—"} ${money(r.amt)} (standard ${money(std)})${r.adj&&r.adj.note?` · ${r.adj.note}`:""}`,"obs-"+v.id)}
const obsSelB=()=>{const s=document.querySelector('#sheetform [name="blocks"],#sheetform [name="b"]');return s?+s.value||1:1};
const obsStdNow=kind=>{const c=obsCfg(),b=obsSelB();return kind==="ext"?c.fee2*b:obsFee(c,b)};
/* adds the fee box to a sheet that has just opened, and applies it after that sheet's own save */
function obsAmtHook(S0,v,kind,getFee){const S=SHEET;if(!S||S===S0||document.getElementById("obs-amtbox"))return;
 const form=document.getElementById("sheetform");if(!form)return;const std=obsStdNow(kind),f0=kind==="first"?obsFirst(v):null,cur=f0&&f0.adj&&f0.status!=="verified"?f0.amt:std;
 const sel=form.querySelector('[name="blocks"],[name="b"]'),at=sel&&sel.closest("label");const box=obsAmtHtml(std,cur,f0&&f0.adj);
 if(at)at.insertAdjacentHTML("afterend",box);else form.insertAdjacentHTML("beforeend",box);
 if(sel)sel.dataset.obsamtk=kind;
 const on=S.onSave;S.onSave=()=>{const sd=obsStdNow(kind),r=obsAmtRead(sd);if(typeof r==="string")return fail(r);
  const done=x=>{if(x===true){const f=getFee();if(f&&(f.status!=="verified"||f.waived))obsAmtApply(v,f,sd,r)}return x};
  const res=on();return res&&typeof res.then==="function"?res.then(done):done(res)}}
{const _f=sheetObsIssue;sheetObsIssue=function(v){const S0=SHEET;_f(v);obsAmtHook(S0,v,"first",()=>obsFirst(v))}}
{const _f=sheetObsDur;sheetObsDur=function(v){const S0=SHEET,f=obsFirst(v);_f(v);if(f&&f.status!=="verified")obsAmtHook(S0,v,"first",()=>obsFirst(v))}}
{const _f=sheetObsExt;sheetObsExt=function(v){const S0=SHEET,n=(v.fees||[]).length;_f(v);obsAmtHook(S0,v,"ext",()=>{const L=v.fees||[];return L.length>n?L[L.length-1]:null})}}
/* duration changed in the sheet: the standard follows; the amount too, unless it was typed */
document.addEventListener("change",e=>{const t=e.target;if(!t.dataset||!t.dataset.obsamtk)return;const box=document.getElementById("obs-amtbox");if(!box)return;
 const inp=box.querySelector('[name="amt"]'),old=+box.dataset.std,std=obsStdNow(t.dataset.obsamtk);box.dataset.std=std;
 const l=document.getElementById("obs-amtstd");if(l)l.textContent="standard "+money(std);if(inp&&+inp.value===old){inp.value=std;document.getElementById("obs-amtwhy").hidden=true}});
document.addEventListener("input",e=>{const t=e.target;if(!t.dataset||t.dataset.obsamt===undefined)return;const box=document.getElementById("obs-amtbox"),w=document.getElementById("obs-amtwhy");if(!box||!w)return;
 const diff=t.value!==""&&+t.value!==+box.dataset.std;w.hidden=!diff;const s=w.querySelector("select");if(diff&&s&&(!s.dataset.touched||+t.value===0||s.value==="waive"))s.value=+t.value===0?"waive":+t.value<+box.dataset.std?"red":"other"});
document.addEventListener("change",e=>{const t=e.target;if(t.name==="amtwhy"&&t.closest("#obs-amtwhy"))t.dataset.touched="1"});
/* "Change the fee" on any unpaid challan */
function sheetObsAmt(v,f){const c=obsCfg(),std=obsStdOf(f,c),iss=f.kind!=="first"||f.issued||v.recv;
 openSheet(`Fee · ${visName(v)}`,`<p style="margin:0">Challan <b class="code">${esc(f.challan||"—")}</b> · ${f.kind==="ext"?"extension":"first period"}, ${obsWeeks(c.block*(+f.blocks||1))} · now ${money(f.amt)}.</p>
 ${obsAmtHtml(std,f.amt,f.adj)}<p class="subt" style="margin:0">${iss?"The challan is printed again with the new amount; give the new one to the applicant. ":""}A fee of 0 is waived: nothing to pay and no challan.</p>`,()=>{
  const r=obsAmtRead(std);if(typeof r==="string")return fail(r);obsAmtApply(v,f,std,r);
  if(iss&&!f.waived)setTimeout(()=>obsChallanPdf(v,f,c).catch(er=>toast(er.message)),300);toast(f.waived?"Fee waived":`Fee set to ${money(f.amt)}`);return true},"Save")}
/* no challan for a waived fee or one paid on paper */
{const _p=obsChallanPdf;obsChallanPdf=async function(v,f,c,save){if(f&&f.waived){toast("The fee was waived: there is no challan.");return}if(f&&f.paper){toast("This fee was paid on paper before the app; there is no challan here.");return}return _p(v,f,c,save)}}
{const _a=obsActs;obsActs=function(v,can){const a=_a(v,can);if(!can)return a;
 const ff=(v.fees||[]).filter(f=>f.status!=="verified"&&!f.paper);ff.forEach(f=>a.m.push(`<button class="btn small" data-act="obs-amt" data-id="${v.id}" data-f="${f.id}">Change the fee · ${esc(f.challan||"")}</button>`));
 a.m=a.m.map(b=>/data-act="obs-challan"/.test(b)&&(v.fees||[]).some(f=>(f.paper||f.waived)&&b.includes(`data-f="${f.id}"`))?"":b).filter(Boolean);return a}}
function obsAmtTag(v,f,can){const c=obsCfg(),std=obsStdOf(f,c),bits=[];
 if(f.paper)bits.push("paid on paper");if(f.waived)bits.push("waived");else if(f.adj)bits.push(`${esc(obsAdjTxt(f.adj.why).toLowerCase())} · standard ${money(std)}`);
 if(f.adj&&f.adj.note)bits.push(esc(f.adj.note));
 return(bits.length?`<div class="subt obs-adj">${bits.join(" · ")}</div>`:"")+(can&&f.status!=="verified"&&!f.paper?`<div><button class="btn link" data-act="obs-amt" data-id="${v.id}" data-f="${f.id}">Change</button></div>`:"")}
document.addEventListener("click",e=>{const b=e.target.closest('[data-act="obs-amt"]');if(!b||!DB||isViewer())return;const v=obsList().find(x=>x.id===b.dataset.id),f=v&&(v.fees||[]).find(z=>z.id===b.dataset.f);if(v&&f)sheetObsAmt(v,f)});

/* ---------- 1. brought over from paper ---------- */
const obsPaperP=(v)=>v&&v.paper&&v.paper.to?v.paper:null;
/* attendance: days up to paper.to with no mark here are on the paper register (not absent); its totals are added */
{const _s=rotStats;rotStats=function(v){const r=_s(v),pp=obsPaperP(v);if(!pp||!v.start||!(v.left||v.end))return r;
 const t=iso(TODAY),end=(v.left||v.end)<t?(v.left||v.end):t,att=v.att||{},off=rotOff();let work=0,nP=0,nL=0,nH=0,nA=0,pd=0;
 for(let d=P(v.start);iso(d)<=end;d.setDate(d.getDate()+1)){const ds=iso(d),m=att[ds]?.s,isOff=off.includes(d.getDay());
  if(ds<=pp.to&&!m){if(!isOff)pd++;continue}
  if(m==="H"||(isOff&&m!=="P")){nH++;continue}work++;if(m==="P")nP++;else if(m==="L")nL++;else if(ds<t||m==="A")nA++}
 const p0=Math.max(0,+pp.P||0),a0=Math.max(0,+pp.A||0);work+=p0+a0;nP+=p0;nA+=a0;
 return{...r,work,P:nP,L:nL,A:nA,H:nH,pct:work?Math.round(nP/work*100):null,paperDays:pd}}}
{const _c=obsCal;obsCal=function(v,can){const h=_c(v,can),pp=obsPaperP(v);if(!pp)return h;
 return h.replace(/<button class="acd a-miss([^"]*)" data-attcyc="([^"|]+)\|(\d{4}-\d{2}-\d{2})"([^>]*?)title="[^"]*"/g,(m,x,id,ds,mid)=>ds<=pp.to?`<button class="acd a-pp${x}" data-attcyc="${id}|${ds}"${mid}title="${fd(ds)}: on the paper register"`:m)}}
{const _v=vObs;vObs=function(){const h=_v(),v=obsList().find(x=>x.id===route.id),pp=obsPaperP(v);if(!pp)return h;
 const n=`<p class="subt obs-pnote" style="margin:0 0 8px"><span class="lg a-pp">·</span> Until ${fd(pp.to)} attendance was kept on the paper register${(+pp.P||+pp.A)?`: ${+pp.P||0} day${+pp.P===1?"":"s"} present, ${+pp.A||0} absent (counted in the attendance %)`:" (not counted as absent)"}. Days after that are marked here.</p>`;
 return h.replace('<div class="attcals">',n+'<div class="attcals">')}}
/* the staff page: buttons beside "Add applicant" */
{const _o=vObservers;vObservers=function(){const h=_o();if(isViewer())return h;
 return h.replace('<button class="btn primary" data-act="obs-add">Add applicant</button>','<details class="rowmenu obs-pmenu"><summary class="btn">Bring over from paper ▾</summary><div class="rowmenu-list"><button class="btn small" data-act="obs-paper">One observer</button><button class="btn small" data-act="obs-paperxl">Many at once (Excel)</button></div></details><button class="btn primary" data-act="obs-add">Add applicant</button>')}}

/* dates typed or from Excel: 2026-11-02, 02/11/2026 (day first), 2-Nov-2026, Excel day numbers */
function obsPDate(x){if(x==null||x==="")return"";if(x instanceof Date&&!isNaN(x))return iso(x);
 if(typeof x==="number"&&x>20000&&x<80000){const d=new Date(Math.round((x-25569)*864e5));return`${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`}
 const s=String(x).trim();let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return ok3(+m[1],+m[2],+m[3]);
 m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);if(m){const y=+m[3]<100?2000+ +m[3]:+m[3];return ok3(y,+m[2],+m[1])}
 m=s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,})[\s\-,]+(\d{4})$/);if(m){const mo=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(m[2].slice(0,3).toLowerCase());if(mo>=0)return ok3(+m[3],mo+1,+m[1])}
 return"?";function ok3(y,mo,d){const t=new Date(y,mo-1,d);return t.getFullYear()===y&&t.getMonth()===mo-1&&t.getDate()===d?iso(t):"?"}}
const obsNum=x=>{if(x==null||x==="")return null;const n=+String(x).replace(/[,\s]|rs\.?|pkr|\/-/gi,"");return isFinite(n)?n:NaN};
const obsYes=x=>/^(y|yes|true|1|given|handed)/i.test(String(x||"").trim());
/* one plain object (form or Excel row) → a new observer record, or the problems */
function obsPaperBuild(o,c,seen){const E=[],now=new Date().toISOString(),t=iso(TODAY);
 const name=String(o.name||"").trim().replace(/^((dr|mr|ms|mrs)\.?\s+)+/i,"");if(name.length<3)E.push("full name");
 const inst=String(o.inst||"").trim(),unit=String(o.unit||"").trim();if(!inst)E.push("institution");if(!unit)E.push("department at RIC");
 const s=obsPDate(o.start),e=obsPDate(o.end);if(!s||s==="?")E.push("start date");if(!e||e==="?")E.push("end date");if(s&&e&&s!=="?"&&e!=="?"&&e<s)E.push("the end date is before the start");
 let mob=String(o.mobile||"").replace(/\D/g,"");if(mob.startsWith("92"))mob="0"+mob.slice(2);if(mob.length===10&&mob[0]==="3")mob="0"+mob;if(mob&&mob.length!==11)E.push("mobile (03xx-xxxxxxx)");
 const cn=String(o.cnic||"").replace(/\D/g,"");if(cn&&cn.length!==13)E.push("CNIC (13 digits)");
 if(cn.length===13){const dup=obsList().find(x=>String(x.cnic||"").replace(/\D/g,"")===cn&&!x.closed&&(!x.start||(x.left||x.end)>=t));if(dup)E.push(`already in the app: ${visName(dup)} has this CNIC`);else if(seen&&seen.has(cn))E.push("the same CNIC is on another row");if(seen)seen.add(cn)}
 const len=s&&e&&s!=="?"&&e!=="?"&&e>=s?days(P(e),P(s))+1:0,nb=Math.max(1,Math.ceil(len/c.block));
 const a2=obsNum(o.ext_amt),hasExt=a2!=null&&!isNaN(a2);
 const wk=(w,dflt)=>{const n=obsNum(w);return n==null||isNaN(n)||n<=0?dflt:Math.max(1,Math.round(n*7/c.block))};
 const b1=+o.b1>0?+o.b1:wk(o.weeks1,hasExt?1:nb),b2=hasExt?(+o.b2>0?+o.b2:wk(o.weeks2,Math.max(1,nb-b1))):0;
 const a1=obsNum(o.amt1),std1=obsFee(c,b1),std2=c.fee2*b2;if(a1!==null&&(isNaN(a1)||a1<0))E.push("first fee amount");if(hasExt&&a2<0)E.push("extension fee amount");
 const p1=obsPDate(o.paid1),p2=obsPDate(o.paid2);if(p1==="?")E.push("first fee paid on (date)");if(p2==="?")E.push("extension paid on (date)");if(p1&&p1!=="?"&&p1>t||p2&&p2!=="?"&&p2>t)E.push("a payment date is in the future");
 let pto=obsPDate(o.paperTo);if(pto==="?")E.push("attendance on paper until (date)");
 if(!pto&&s&&s!=="?"&&s<t){const y=iso(new Date(TODAY.getTime()-864e5));pto=e&&e!=="?"&&e<y?e:y}
 if(pto&&s&&s!=="?"&&pto<s)pto="";
 const pP=obsNum(o.pP),pA=obsNum(o.pA);if(pP!==null&&(isNaN(pP)||pP<0)||pA!==null&&(isNaN(pA)||pA<0))E.push("days present / absent on paper");
 if(pto&&s&&s!=="?"&&(+pP||0)+(+pA||0)>days(P(pto),P(s))+1)E.push("more days on the paper register than days in that time");
 const od=obsPDate(o.odate);if(od==="?")E.push("office order date");
 let win=null;if(o.wfrom||o.wto){if(!o.wfrom||!o.wto||o.wto<=o.wfrom)E.push("attendance time");else if(!(o.wfrom===c.attFrom&&o.wto===c.attTo))win={from:o.wfrom,to:o.wto}}
 if(E.length)return{err:E};
 const id=uid("V"),acc=obsYes(o.acc)||o.acc===true,pend1=p1||(s<=t?s:t),fon0=od||(p1&&p1<s?p1:s),fon=fon0>t?t:fon0;
 const TA=x=>(x||pend1)+"T07:00:00.000Z";const fee=(kind,b,amt,std,ref,paid)=>{const f={id:uid("F"),kind,blocks:b,amt:amt==null?std:Math.round(amt),std,challan:String(ref||"").trim(),paper:true,at:TA(paid),by:ME,issued:{at:TA(paid),by:ME,paper:true},status:"verified",paidOn:paid||pend1,vBy:ME,vAt:now};
  if(f.amt!==std)f.adj={why:f.amt===0?"waive":f.amt<std?"red":"other",note:"as on paper",at:now,by:ME};if(f.amt===0)f.waived=true;
  if(acc||f.amt===0)f.acc={on:paid||pend1,by:ME,paper:true};if(kind==="ext"){f.from=obsEndOf(s,c.block*b1+1);if(f.from>e)f.from=e;f.to=e}return f};
 const fees=[fee("first",b1,a1,std1,o.ref1,p1)];if(hasExt)fees.push(fee("ext",b2,a2,std2,o.ref2,p2));
 const title=["Dr.","Mr.","Ms.","Mrs."].find(x=>x.toLowerCase().replace(".","")===String(o.title||"").trim().toLowerCase().replace(".",""))||"";
 const sup=o.sup?String(o.sup):"";
 const v={id,kind:"obs",title,name,father:String(o.father||"").trim(),gender:/^f/i.test(o.gender||"")?"Female":/^m/i.test(o.gender||"")?"Male":"",
  cnic:cn.length===13?cn.slice(0,5)+"-"+cn.slice(5,12)+"-"+cn.slice(12):"",mobile:mob?mob.slice(0,4)+"-"+mob.slice(4):"",email:String(o.email||"").trim().toLowerCase(),
  cat:String(o.cat||"").trim(),degree:String(o.degree||"").trim(),inst,unit,reason:String(o.reason||"").trim(),notes:String(o.notes||"").trim(),sup,
  blocks:b1+b2,pin:rotPin(),att:{},fees,docs:{},src:"paper",regAt:(p1&&p1!=="?"?p1:s)+"T07:00:00.000Z",checked:true,checkedBy:ME,
  recv:{at:TA(p1&&p1<s?p1:s<=t?s:pend1),by:ME,hod:true,paper:true},fwd:{on:fon,by:ME,paper:true},order:{no:String(o.ono||"").trim(),date:od||""},start:s,end:e,
  paper:{at:now,by:ME,to:pto||"",P:pP==null?0:pP,A:pA==null?0:pA}};
 if(win)v.attWin=win;if(!pto)v.paper.to="";return{v}}
function obsPaperAdd(v){visList().push(v);const F=v.fees||[];
 log(`Observership brought over from paper: ${visName(v)}, ${v.inst}, ${v.unit}, ${fd(v.start)} – ${fd(v.end)}; fees paid on paper ${F.map(f=>`${money(f.amt)}${f.challan?` (${f.challan})`:""}`).join(" + ")}${v.paper.to?`; attendance on paper until ${fd(v.paper.to)}`:""}`,"obs-"+v.id)}

function sheetObsPaper(){const c=obsCfg(),t=iso(TODAY),y=iso(new Date(TODAY.getTime()-864e5));
 const facs=DB.faculty.filter(f=>f.active!==false).sort((a,b)=>a.name.localeCompare(b.name));
 openSheet("Bring over from paper",`<p class="subt" style="margin:0">For an observership that is already running (or finished), with the fee paid on paper. It goes straight to the list; from now on attendance, extensions and everything else are done here.</p>
 <h4 style="margin:4px 0 0">The observer</h4>
 <div class="grid2"><label class="f">Title <span class="h">optional</span><select name="title">${opt(["","Dr.","Mr.","Ms.","Mrs."],"")}</select></label><label class="f">Full name<input name="name"></label></div>
 <div class="grid2"><label class="f">Father's name <span class="h">optional</span><input name="father"></label><label class="f">Gender<select name="gender">${opt(["","Female","Male"],"")}</select></label></div>
 <div class="grid2"><label class="f">CNIC <span class="h">optional</span><input name="cnic"></label><label class="f">Mobile<input name="mobile" placeholder="03xx-xxxxxxx"></label></div>
 <div class="grid2"><label class="f">Category<select name="cat">${opt(["",...(c.cats||OBS_CATS)],"")}</select></label><label class="f">Degree programme <span class="h">optional</span><input name="degree"></label></div>
 <label class="f">Institution / university<input name="inst"></label>
 <div class="grid2"><label class="f">Department at RIC<input name="unit" list="obs-units2"></label><label class="f">Supervisor <span class="h">optional</span><select name="sup"><option value="">Not assigned</option>${facs.map(f=>`<option value="${f.id}">${esc(facName(f))}</option>`).join("")}</select></label></div><datalist id="obs-units2">${(c.units||ROT_UNITS).map(u=>`<option value="${esc(u)}">`).join("")}</datalist>
 <h4 style="margin:4px 0 0">The observership</h4>
 <div class="grid2"><label class="f">Started on<input type="date" name="start" max="${t}"></label><label class="f">Ends on <span class="h">with any extension already given</span><input type="date" name="end"></label></div>
 <div class="grid2"><label class="f">Office order no. <span class="h">optional</span><input name="ono"></label><label class="f">Office order date <span class="h">optional</span><input type="date" name="odate"></label></div>
 <label class="f">Office order <span class="h">optional: photo or PDF</span><input type="file" name="order" accept="image/*,application/pdf"></label>
 <label class="f">Photograph <span class="h">optional</span><input type="file" name="photo" accept="image/*"></label>
 ${obsWinFields(null)}
 <h4 style="margin:4px 0 0">Fee paid on paper</h4>
 <div class="grid2"><label class="f">First period<select name="b1">${opt(obsDurOpts(c),"1")}</select></label><label class="f">Amount paid (PKR)<input type="number" name="amt1" min="0" step="100" value="${c.fee1}"></label></div>
 <div class="grid2"><label class="f">Challan or receipt no. <span class="h">optional</span><input name="ref1"></label><label class="f">Paid on <span class="h">optional</span><input type="date" name="paid1" max="${t}"></label></div>
 <label class="check2"><input type="checkbox" name="hasext" data-obspx> An extension was also paid on paper</label>
 <div id="obs-pext" hidden style="display:grid;gap:10px"><div class="grid2"><label class="f">Extension<select name="b2">${opt(obsDurOpts(c).map(([k])=>[k,`${obsWeeks(c.block*+k)} · ${money(c.fee2*+k)}`]),"1")}</select></label><label class="f">Amount paid (PKR)<input type="number" name="amt2" min="0" step="100" value="${c.fee2}"></label></div>
  <div class="grid2"><label class="f">Challan or receipt no. <span class="h">optional</span><input name="ref2"></label><label class="f">Paid on <span class="h">optional</span><input type="date" name="paid2" max="${t}"></label></div></div>
 <label class="check2"><input type="checkbox" name="acc" checked> The cash has already been given to the Accounts Office</label>
 <h4 style="margin:4px 0 0">Attendance so far</h4>
 <label class="f">Attendance kept on paper until <span class="h">these days are not counted as absent; mark the days after it here or on the kiosk</span><input type="date" name="paperTo" value="${y}" max="${t}"></label>
 <div class="grid2"><label class="f">Days present on the paper register <span class="h">optional</span><input type="number" name="pP" min="0"></label><label class="f">Days absent on the paper register <span class="h">optional</span><input type="number" name="pA" min="0"></label></div>
 <label class="f">Notes <span class="h">optional</span><textarea name="notes" rows="2"></textarea></label>`,async()=>{
  const o={};["title","name","father","gender","cnic","mobile","cat","degree","inst","unit","sup","start","end","ono","odate","amt1","ref1","paid1","amt2","ref2","paid2","paperTo","pP","pA","notes","wfrom","wto"].forEach(k=>o[k]=fv(k));
  o.b1=+fv("b1")||1;const ext=document.querySelector('#sheetform [name="hasext"]').checked;if(ext){o.b2=+fv("b2")||1;o.ext_amt=o.amt2===""?c.fee2*o.b2:o.amt2}delete o.amt2;
  o.acc=document.querySelector('#sheetform [name="acc"]').checked;if(o.amt1==="")o.amt1=null;
  await obsFresh();const r=obsPaperBuild(o,c,null);if(r.err)return fail("Check: "+r.err.join("; ")+".");const v=r.v;
  try{const ph=obsFileIn("photo"),od=obsFileIn("order");if(ph)v.docs.photo=await obsSaveFile(ph,`observers/${v.id}`);if(od)v.docs.order=await obsSaveFile(od,`observers/${v.id}`)}catch(e){return fail(e.message||"A file could not be uploaded.")}
  obsPaperAdd(v);persist();go("obs-"+v.id);toast(`Brought over: ${visName(v)}. PIN ${v.pin}`);return true},"Bring over")}
document.addEventListener("change",e=>{const t=e.target;if(t.dataset&&t.dataset.obspx!==undefined){const x=document.getElementById("obs-pext");if(x)x.hidden=!t.checked}});

/* many at once: the Excel template and its columns */
const OBS_PX=[["Title","title"],["Full name","name"],["Father's name","father"],["Gender","gender"],["CNIC","cnic"],["Mobile","mobile"],["Category","cat"],["Degree programme","degree"],["Institution","inst"],["Department at RIC","unit"],
 ["Started on","start"],["Ends on","end"],["First fee paid (PKR)","amt1"],["First fee weeks","weeks1"],["First fee challan or receipt no.","ref1"],["First fee paid on","paid1"],
 ["Extension fee paid (PKR)","ext_amt"],["Extension weeks","weeks2"],["Extension challan or receipt no.","ref2"],["Extension paid on","paid2"],["Cash given to Accounts (Yes/No)","acc"],
 ["Attendance on paper until","paperTo"],["Days present on paper","pP"],["Days absent on paper","pA"],["Office order no.","ono"],["Office order date","odate"],["Notes","notes"]];
EXPORTS.obstpl=()=>({file:"Observers on paper - template",sheets:[{name:"Observers",rows:[OBS_PX.map(x=>x[0]),["Ms.","Example Person (delete this row)","Example Father","Female","00000-0000000-0","0300-0000000","Medical or dental student","MBBS","Example Medical College","Cath Lab","01/11/2026","28/11/2026",5000,2,"","01/11/2026",3000,2,"","15/11/2026","Yes","","18","2","","","Made-up example"]]},
 {name:"How to fill",rows:[["Column","What to write"],["Dates","Day first: 01/11/2026, or 2026-11-01"],["Ends on","The last day, with any extension already given on paper"],["First fee paid (PKR)","What was paid; leave empty for the standard fee"],["First fee weeks","Weeks the first fee paid for; empty = the whole observership when there is no extension, else the first period"],["Extension fee paid (PKR)","Only if an extension was already paid on paper"],["Cash given to Accounts","Yes if the cash has already gone to the Accounts Office"],["Attendance on paper until","The last day on the paper register; empty = yesterday"],["Days present / absent on paper","From the paper register; optional"],["Example row","Rows whose name starts with Example are left out"]]}]});
UI.obsPx=null;
function obsPxHead(h){const n=String(h||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();const hit=OBS_PX.find(([l])=>l.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()===n);if(hit)return hit[1];
 const A=[[/^name$|full name/,"name"],[/father/,"father"],[/cnic/,"cnic"],[/mobile|phone|cell/,"mobile"],[/categ/,"cat"],[/degree/,"degree"],[/instit|univers|college/,"inst"],[/depart|unit/,"unit"],[/^start|from date|started/,"start"],[/^end|ends|to date/,"end"],[/attend.*until|paper until/,"paperTo"],[/present/,"pP"],[/absent/,"pA"]];
 const m=A.find(([r])=>r.test(n));return m?m[1]:null}
function obsPxRows(aoa){const H=(aoa[0]||[]).map(obsPxHead);return aoa.slice(1).map((r,i)=>{const o={};H.forEach((k,j)=>{if(k&&r[j]!=null&&r[j]!=="")o[k]=r[j]});return{n:i+2,o}}).filter(x=>Object.keys(x.o).length&&!/^example/i.test(String(x.o.name||"").trim()))}
function obsPxCheck(rows){const c=obsCfg(),seen=new Set();return rows.map(x=>({...x,...obsPaperBuild(x.o,c,seen)}))}
function obsPxPrev(){const R=UI.obsPx;if(!R)return"";const ok=R.filter(x=>x.v),bad=R.filter(x=>x.err);
 return`<p style="margin:0"><b>${ok.length}</b> ready to bring over${bad.length?` · <b class="d-red">${bad.length}</b> with problems (left out; fix them in the file and choose it again)`:""}.</p>
 <div class="tblwrap"><table class="compact" id="obs-pxtbl"><thead><tr><th>Row</th><th>Name</th><th>Department</th><th>Dates</th><th class="num">Fees</th><th>On paper until</th><th></th></tr></thead><tbody>
 ${R.map(x=>x.v?`<tr><td>${x.n}</td><td>${esc(visName(x.v))}<div class="subt">${esc(x.v.inst)}</div></td><td>${esc(x.v.unit)}</td><td>${fd(x.v.start)} – ${fd(x.v.end)}</td><td class="num">${x.v.fees.map(f=>money(f.amt)).join(" + ")}</td><td>${x.v.paper.to?fd(x.v.paper.to):"—"}</td><td><span class="pill p-ric">Ready</span></td></tr>`
  :`<tr class="obs-pxbad"><td>${x.n}</td><td>${esc(String(x.o.name||"—"))}</td><td colspan="4" class="d-red">Check: ${esc(x.err.join("; "))}</td><td><span class="pill p-bad">Left out</span></td></tr>`).join("")}</tbody></table></div>`}
function sheetObsPaperXl(){UI.obsPx=null;
 openSheet("Bring over from paper: many at once",`<ol style="margin:0;padding-left:18px;display:grid;gap:6px"><li>Download the template and fill one row per observer from the paper files. <button class="btn small" data-act="obs-pxtpl">Download the template</button></li><li>Choose the filled file. Nothing is saved until you press <b>Bring over</b>.</li></ol>
 <label class="f">Filled template <span class="h">Excel (.xlsx) or CSV</span><input type="file" id="obs-pxf" accept=".xlsx,.xls,.csv"></label><div id="obs-pxprev"></div>
 <p class="subt" style="margin:0">Photos, office orders and other documents can be added afterwards on each observer's page (Edit details → Add or replace documents).</p>`,async()=>{
  const R=UI.obsPx;if(!R)return fail("Choose the filled file first.");await obsFresh();const C=obsPxCheck(R.map(x=>({n:x.n,o:x.o}))),ok=C.filter(x=>x.v);UI.obsPx=C;
  if(!ok.length){const p=document.getElementById("obs-pxprev");if(p)p.innerHTML=obsPxPrev();return fail("No row is ready to bring over.")}
  ok.forEach(x=>obsPaperAdd(x.v));persist();UI.obsTab="Current";toast(`${ok.length} observer${ok.length>1?"s":""} brought over from paper`);UI.obsPx=null;return true},"Bring over")}
document.addEventListener("change",async e=>{const t=e.target;if(t.id!=="obs-pxf"||!t.files||!t.files[0])return;const f=t.files[0],box=document.getElementById("obs-pxprev");
 try{if(!window.XLSX)throw new Error("The Excel reader did not load. Check the connection and reload the page.");const wb=XLSX.read(await f.arrayBuffer(),{type:"array"});
  const aoa=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:""});const rows=obsPxRows(aoa);if(!rows.length)throw new Error("No observers found in the file. Use the template's first sheet.");
  UI.obsPx=obsPxCheck(rows);if(box)box.innerHTML=obsPxPrev()}catch(er){UI.obsPx=null;if(box)box.innerHTML=`<p class="d-red" style="margin:0">${esc(er.message||"The file could not be read.")}</p>`}});
document.addEventListener("click",e=>{const b=e.target.closest('[data-act="obs-paper"],[data-act="obs-paperxl"],[data-act="obs-pxtpl"]');if(!b||!DB||isViewer())return;const a=b.dataset.act;
 const m=b.closest("details.obs-pmenu");if(m)m.open=false;
 if(a==="obs-paper"){sheetObsPaper();obsAsyncSave()}else if(a==="obs-paperxl"){sheetObsPaperXl();obsAsyncSave()}else doExport("obstpl",b)});
