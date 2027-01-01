/* =====================================================================
   P124 · PUBLIC HOLIDAYS, AND SETTINGS IN AREAS
   1. Public holidays: DB.settings.hols [{id,name,from,to,exp}] (exp = the
      date depends on the moon, not final yet). holDays() is every day off:
      the named list and the days marked one by one on PGT attendance
      (DB.settings.bioHol, kept as before; "Give a name" moves them to the
      list). One rule for everyone: PGTs (bioHol() in p74), rotating
      trainees and observers (rotIsOff, used by p23, p54, p120): not a
      working day; a mark of Present on such a day still counts.
      Shown on the Academic calendar (type "holiday", not in the event
      form, not in the dashboard's "next" strip). No SQL.
   2. Settings: the first page shows every area as a card with what is set
      now; a side menu on a computer, cards and "All settings" on a phone.
      Each area has its own address (#settings-cal), so Back works. Areas:
      ST_GROUPS below; an area is added there and in ST_PARTS/ST_IC/stFact.
   3. Out of the way: the first-time import of dme-initial-data.json is
      gone (used once, when the app started); the update file and the phone
      notification set-up are folded ("rarely used", "done").
   ===================================================================== */

/* ---------- 1. holidays ---------- */
const holList=()=>(DB&&DB.settings&&Array.isArray(DB.settings.hols)?DB.settings.hols:[]).filter(h=>h&&h.from);
const holTo=h=>h.to&&h.to>h.from?h.to:h.from;
const holAdd=(D,n)=>{const d=P(D);d.setDate(d.getDate()+n);return iso(d)};
let HOL={};
/* worked out once and kept until the list changes (asked for every PGT and day) */
function holIx(){const L=DB&&DB.settings&&DB.settings.hols,B=DB&&DB.settings&&DB.settings.bioHol,s=JSON.stringify([L||0,B||0]);
 if(HOL.s!==s){const m=new Map();(Array.isArray(B)?B:[]).forEach(d=>m.set(d,""));holList().forEach(h=>{let d=h.from,n=0;const e=holTo(h);while(d<=e&&n++<60){m.set(d,h.name||"");d=holAdd(d,1)}});HOL={s,m,days:[...m.keys()].sort()}}
 return HOL}
let HOLT=0;const holM=()=>{const n=Date.now(),S=(DB&&DB.settings)||{};if(!HOL.m||n-HOLT>40||HOL.a!==S.hols||HOL.b!==S.bioHol){holIx();HOLT=n;HOL.a=S.hols;HOL.b=S.bioHol}return HOL};
function holDays(){return holM().days}
const holIs=D=>holM().m.has(D);
const holName=D=>holM().m.get(D)||"";
const holLabel=D=>{const n=holName(D);return n?`Holiday · ${n}`:"Holiday"};
const rotIsOff=d=>rotOff().includes(d.getDay())||holIs(iso(d));
const rotOffWhy=d=>{const D=iso(d);return holIs(D)?holLabel(D):"Weekly off"};
const holSave=L=>{DB.settings.hols=L.slice().sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0)};
const holDrop=(a,b)=>{DB.settings.bioHol=(DB.settings.bioHol||[]).filter(d=>d<a||d>b)};
/* take one day out of the list; a holiday of several days is shortened or split */
function holTakeOut(D){holDrop(D,D);holSave(holList().flatMap(h=>{const e=holTo(h);if(D<h.from||D>e)return[h];const o=[];
 if(h.from<D)o.push({...h,to:holAdd(D,-1)});if(e>D)o.push({...h,id:o.length?uid("H"):h.id,from:holAdd(D,1),to:e});return o}))}
/* the button on PGT attendance → Day */
function holToggle(D){const on=holIs(D);if(on)holTakeOut(D);else DB.settings.bioHol=[...(DB.settings.bioHol||[]),D].sort();
 log(`Attendance: ${fd(D)} ${on?"is not a holiday":"marked as a holiday"}`,"bio");persist();render()}
/* days marked one by one, together when they follow each other */
function holLoose(){const N=new Set();holList().forEach(h=>{let d=h.from,n=0;while(d<=holTo(h)&&n++<60){N.add(d);d=holAdd(d,1)}});
 const o=[];[...new Set(DB.settings.bioHol||[])].filter(d=>!N.has(d)).sort().forEach(d=>{const l=o[o.length-1];if(l&&holAdd(l.to,1)===d)l.to=d;else o.push({from:d,to:d,loose:true})});return o}
const holAll=()=>[...holList(),...holLoose()].sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0);
const holNext=()=>{const t=iso(TODAY);return holAll().find(h=>holTo(h)>=t)||null};
const holLen=h=>Math.round((P(holTo(h))-P(h.from))/864e5)+1;
const holWd=D=>P(D).toLocaleDateString("en-GB",{weekday:"short"});
const holWhen=h=>holTo(h)===h.from?`${holWd(h.from)} ${fd(h.from)}`:`${holWd(h.from)} ${fd(h.from)} to ${holWd(holTo(h))} ${fd(holTo(h))}`;
const holIn=h=>{const t=iso(TODAY);if(h.from<=t)return"today";const n=Math.round((P(h.from)-TODAY)/864e5);return n===1?"tomorrow":`in ${n} days`};

/* Pakistan's public holidays: fixed dates, and the moon's months from the browser's Islamic calendar.
   The moon is usually seen in Pakistan a day after Saudi Arabia, so a day is added and the date is marked as expected. */
const PK_FIX=[["02-05","Kashmir Day"],["03-23","Pakistan Day"],["05-01","Labour Day"],["05-28","Youm-e-Takbeer"],["08-14","Independence Day"],["11-09","Iqbal Day"],["12-25","Quaid-e-Azam Day / Christmas"]];
const PK_MOON=[[10,1,3,"Eid ul-Fitr"],[12,10,3,"Eid ul-Azha"],[1,9,2,"Ashura"],[3,12,1,"Eid Milad-un-Nabi"]];
function holPk(y){const o=PK_FIX.map(([d,name])=>({name,from:`${y}-${d}`,to:`${y}-${d}`}));
 try{const f=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"numeric",timeZone:"UTC"});if(/islamic/.test(f.resolvedOptions().calendar))
  for(let i=-2;i<366;i++){const x=new Date(Date.UTC(y,0,1+i)),p=f.formatToParts(x),v=t=>parseInt((p.find(z=>z.type===t)||{}).value,10),m=v("month"),d=v("day");
   PK_MOON.forEach(([mm,dd,n,name])=>{if(m!==mm||d!==dd)return;const from=holAdd(x.toISOString().slice(0,10),1);if(from.slice(0,4)===String(y))o.push({name,from,to:holAdd(from,n-1),exp:true})})}}catch(e){}
 return o.sort((a,b)=>a.from<b.from?-1:1)}
const HOL_NAMES=[...PK_FIX.map(x=>x[1]),...PK_MOON.map(x=>x[3]),"Local holiday"];

UI.holY=UI.holY||null;
function holPanel(){const can=!isViewer(),t=iso(TODAY),A=holAll(),y0=t.slice(0,4),Y=[...new Set([y0,String(+y0+1),...A.flatMap(h=>[h.from.slice(0,4),holTo(h).slice(0,4)])])].sort(),y=Y.includes(UI.holY)?UI.holY:y0,
  L=A.filter(h=>h.from.slice(0,4)<=y&&holTo(h).slice(0,4)>=y),nx=holNext();
 const row=h=>{const d=P(h.from),past=holTo(h)<t,n=holLen(h),k=h.loose?`data-d="${h.from}|${h.to}"`:`data-id="${esc(h.id)}"`;
  return`<li class="hol ${past?"past":""}" ${k}><span class="hol-d"><small>${d.toLocaleDateString("en-GB",{month:"short"})}</small><b>${d.getDate()}</b></span><span class="hol-t"><b>${h.loose?"Holiday, no name":esc(h.name)}</b><span class="subt">${holWhen(h)}${n>1?` · ${n} days`:""}</span>${h.exp&&!past?`<span class="pill p-pause">expected: check the date</span>`:""}</span>
   ${can?`<span class="actions">${h.exp&&!past?`<button class="btn small" data-act="hol-ok" ${k}>Date is final</button>`:""}<button class="btn small" data-act="hol-edit" ${k}>${h.loose?"Give a name":"Edit"}</button><button class="btn small" data-act="hol-del" ${k}>Delete</button></span>`:""}</li>`};
 return`<div class="panel" id="set-hols" style="display:grid;gap:12px"><div class="head"><div><h3 style="margin:0">Public holidays</h3><p class="subt" style="margin:4px 0 0">Not counted as working days for PGTs, rotating trainees and observers. A day can also be marked on PGT attendance → Day.</p></div>${can?`<span class="actions"><button class="btn small primary" data-act="hol-add">Add a holiday</button><button class="btn small" data-act="hol-pk">Add Pakistan's holidays</button></span>`:""}</div>
 ${nx?`<div class="hol-next"><span>${holIn(nx)==="today"?"Today":"Next"}</span><b>${nx.loose?"Holiday":esc(nx.name)}</b><span>${holWhen(nx)}${holIn(nx)==="today"?"":" · "+holIn(nx)}</span></div>`:""}
 <div class="chips" role="group" aria-label="Year">${Y.map(x=>`<button class="chip" data-holy="${x}" aria-pressed="${x===y}">${x}<span class="c">${A.filter(h=>h.from.slice(0,4)<=x&&holTo(h).slice(0,4)>=x).length}</span></button>`).join("")}</div>
 ${L.length?((U,O)=>`${U.length?`<ul class="hol-list">${U.map(row).join("")}</ul>`:""}${O.length?(U.length?`<details class="hol-old"><summary>Earlier in ${y} · ${O.length}</summary><ul class="hol-list">${O.map(row).join("")}</ul></details>`:`<ul class="hol-list">${O.map(row).join("")}</ul>`):""}`)(L.filter(h=>holTo(h)>=t),L.filter(h=>holTo(h)<t)):`<p class="empty" style="margin:0">No holidays for ${y} yet.${can?` "Add Pakistan's holidays" fills in the usual ones for you to check.`:""}</p>`}</div>`}

const holSame=(a,b)=>String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();
/* two different holidays can fall on the same day (Eid and Pakistan Day); the same one twice cannot */
const holClash=(a,b,nm,skip)=>holList().find(h=>h.id!==skip&&h.from<=b&&holTo(h)>=a&&(nm==null||holSame(h.name,nm)));
function sheetHol(h){const n=!h||!h.id,x=h||{name:"",from:"",to:""};
 openSheet(!h?"Add a holiday":h.loose?"Give this holiday a name":"Edit holiday",`<label class="f">Name<input name="hn" list="hol-names" value="${esc(x.name||"")}" placeholder="e.g. Eid ul-Fitr" autocomplete="off"></label><datalist id="hol-names">${HOL_NAMES.map(v=>`<option value="${esc(v)}">`).join("")}</datalist>
 <div class="grid2"><label class="f">First day<input type="date" name="hf" value="${esc(x.from)}"></label><label class="f">Last day <span class="h">leave empty for one day</span><input type="date" name="ht" value="${x.to&&x.to!==x.from?esc(x.to):""}"></label></div>
 <label class="check2"><input type="checkbox" name="hx" ${x.exp?"checked":""}> The date is not final yet (it depends on the moon)</label>
 <p class="subt" style="margin:0">Applies at once to PGTs, rotating trainees and observers, past days too.</p>`,()=>{
  const nm=fv("hn"),a=fv("hf"),b=fv("ht")||a,ex=document.querySelector('#sheetform [name="hx"]').checked;if(nm.length<3)return fail("Enter the name of the holiday.");if(!a)return fail("Choose the first day.");if(b<a)return fail("The last day is before the first day.");
  const r={id:n?uid("H"):h.id,name:nm,from:a,to:b};if(ex)r.exp=true;if(holLen(r)>20)return fail("A holiday can be at most 20 days. Check the dates.");
  const c=holClash(a,b,nm,r.id);if(c)return fail(`${c.name} is already in the list (${holWhen(c)}). Change that one instead.`);
  if(h&&h.loose)holDrop(h.from,h.to);holDrop(a,b);holSave([...holList().filter(z=>z.id!==r.id),r]);UI.holY=a.slice(0,4);log(`Public holiday ${n?"added":"changed"}: ${nm}, ${holWhen(r)}`,"settings");toast("Saved");return true})}
function holPkRows(y){return holPk(y).map((h,i)=>{const c=holList().find(z=>holSame(z.name,h.name)&&z.from.slice(0,4)===String(y));
 return`<div class="hpk ${c?"in":""}" data-hpk="${i}" data-n="${esc(h.name)}" ${h.exp?'data-x="1"':""}><label class="check2"><input type="checkbox" ${c?"disabled":"checked"}> <span><b>${esc(h.name)}</b>${c?'<span class="subt"> · already in the list</span>':h.exp?'<span class="subt"> · expected</span>':""}</span></label>
  <span class="hpk-d"><input type="date" data-hf value="${h.from}" ${c?"disabled":""} aria-label="${esc(h.name)}: first day"><span class="subt">to</span><input type="date" data-ht value="${h.to}" ${c?"disabled":""} aria-label="${esc(h.name)}: last day"></span></div>`}).join("")}
function sheetHolPk(){const y=TODAY.getFullYear(),y1=+(UI.holY||0)>y||TODAY.getMonth()>10?y+1:y;
 openSheet("Pakistan's public holidays",`<label class="f" style="max-width:200px">Year<select name="hy" id="hpk-y">${opt([[y,String(y)],[y+1,String(y+1)]],y1)}</select></label>
 <p class="subt" style="margin:0">Untick what RIC does not observe and correct the dates. Eid, Ashura and Eid Milad depend on the moon: those dates are estimates, marked "expected" until you confirm them.</p><div id="hpk">${holPkRows(y1)}</div>`,()=>{
  const add=[];for(const r of document.querySelectorAll("#hpk .hpk")){const c=r.querySelector('input[type="checkbox"]');if(c.disabled||!c.checked)continue;const a=r.querySelector("[data-hf]").value,b=r.querySelector("[data-ht]").value||a,nm=r.dataset.n;
   if(!a)return fail(`Choose the date of ${nm}, or untick it.`);if(b<a)return fail(`${nm}: the last day is before the first day.`);const h={id:uid("H"),name:nm,from:a,to:b};if(r.dataset.x)h.exp=true;if(holLen(h)>20)return fail(`${nm}: at most 20 days. Check the dates.`);add.push(h)}
  if(!add.length)return fail("Nothing is ticked.");add.forEach(h=>holDrop(h.from,h.to));holSave([...holList(),...add]);UI.holY=add[0].from.slice(0,4);log(`Public holidays added for ${UI.holY}: ${add.map(h=>h.name).join(", ")}`,"settings");toast(`${add.length} holidays added`);return true},"Add the ticked holidays")}
document.addEventListener("change",e=>{if(e.target.id==="hpk-y"){const b=document.getElementById("hpk");if(b)b.innerHTML=holPkRows(+e.target.value);return}
 const r=e.target.dataset&&e.target.dataset.rotoffd;if(r==null||!DB||isViewer())return;const S=new Set(rotOff());if(e.target.checked)S.add(+r);else S.delete(+r);DB.settings.rotOff=[...S].sort();log("Weekly off days for rotating trainees and observers changed");persist();render()});
document.addEventListener("click",e=>{const b=e.target.closest('[data-holy],[data-act^="hol-"]');if(!b||!DB)return;
 if(b.dataset.holy){UI.holY=b.dataset.holy;render();return}
 if(isViewer())return;const a=b.dataset.act;if(a==="hol-add")return sheetHol(null);if(a==="hol-pk")return sheetHolPk();
 const L=b.dataset.d?(([f,t])=>({from:f,to:t,loose:true}))(b.dataset.d.split("|")):null,h=L||holList().find(x=>x.id===b.dataset.id);if(!h)return;
 if(a==="hol-edit")return sheetHol(h);
 if(a==="hol-ok"){holSave(holList().map(x=>{if(x.id!==h.id)return x;const y={...x};delete y.exp;return y}));log(`Public holiday confirmed: ${h.name}, ${holWhen(h)}`,"settings");persist();toast("Confirmed");render();return}
 if(a==="hol-del"){if(b.dataset.armed!=="1"){b.dataset.armed="1";b.textContent="Tap again to delete";return}
  if(L)holDrop(L.from,L.to);else holSave(holList().filter(x=>x.id!==h.id));log(`Public holiday deleted: ${L?"":h.name+", "}${holWhen(h)}`,"settings");persist();toast("Deleted");render()}});

/* on the Academic calendar */
EV_TYPES.splice(EV_TYPES.length-1,0,["holiday","Public holiday","var(--ok)"]);
{const _c=calItems;calItems=function(){const o=_c(),href=canSee("settings")?"settings-cal":"calendar";
 holAll().forEach(h=>o.push({key:"h:"+(h.id||h.from),date:h.from,end:holTo(h)>h.from?holTo(h):"",month:h.from.slice(0,7),type:"holiday",title:h.name||"Holiday",sub:h.exp?"Expected date":"",status:"Planned",href}));return o}}

/* ---------- 2. Settings in areas ---------- */
ST_GROUPS.splice(0,ST_GROUPS.length,
 ["cal","Holidays and off days","Public holidays and weekly off days.",["set-hols","set-rotoff"]],
 ["specs","Specialties and rotations","Programmes and their length, rotation rules, rotation hospitals.",["set-spec","set-rotrules","set-sites"]],
 ["trainees","Lists","Leave types, reasons for leaving training, units.",["set-lt","set-exit","set-units"]],
 ["bio","Attendance","Check-in time, the daily review, the kiosk.",["mc-set","set-brd","set-rotatt","set-bio"]],
 ["forms","Online forms","Open or closed, closing date, message, links and QR codes.",["set-forms"]],
 ["work","Workshops and other pages","Workshop numbers, and settings kept on their own pages.",["set-ws","set-links"]],
 ["alerts","Reminders","How many days ahead the app warns you.",["set-thr","set-more"]],
 ["team","Team and logins","Who can sign in and what each person sees.",["set-staff"]],
 ["notif","My notifications and look","What you are told about; theme, text size and menu on this device.",["set-notif","set-device","set-pushsetup"]],
 ["data","Backup and data","Backup, removed records, problems, storage.",["set-backup","set-health","set-problems","set-bin","set-usage","set-upd"]]);
const ST_PARTS=[["Training",["cal","specs","trainees"]],["Daily work",["bio","forms","work"]],["The office",["alerts","team","notif","data"]]];
const ST_IC={home:NAV_ICON.overview,cal:NAV_ICON.calendar,specs:NAV_ICON.pgts,trainees:_ic('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
 bio:_ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),forms:_ic('<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>'),work:NAV_ICON.workshops,
 alerts:_ic('<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/>'),team:NAV_ICON.faculty,notif:_ic('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
 data:_ic('<ellipse cx="12" cy="6" rx="7.5" ry="2.8"/><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>'),other:NAV_ICON.settings};
const stN1=(n,a,b)=>`${n} ${n===1?a:b||a+"s"}`;
/* what is set now: [text, needs attention] */
function stFact(k){switch(k){
 case"cal":{const h=holNext(),x=holList().filter(z=>z.exp&&z.from>=iso(TODAY)).length;return h?[`${holIn(h)==="today"?"Today":"Next"}: ${h.name||"Holiday"}, ${fd(h.from)}${x?` · ${stN1(x,"date")} to confirm`:""}`]:["No holidays ahead in the list",!isViewer()]}
 case"specs":{const T=DB.specs.filter(s=>s.active&&s.teaching);return[`${stN1(T.length,"specialty","specialties")} · ${T.filter(s=>s.rotational).length} rotate · ${stN1(DB.sites.filter(s=>s.active).length,"hospital")}`]}
 case"trainees":return[`${stN1(DB.leaveTypes.filter(x=>x.active).length,"leave type")} · ${stN1(DB.exitTypes.filter(x=>x.active).length,"reason")} · ${stN1(DB.units.length,"unit")}`];
 case"bio":return[mcOn()?`On time if in by ${bdHM(bioMin(mcUsualStart())+mcUsualGrace())} · daily review for ${brdSpecs().length} departments`:"By duty hours"];
 case"forms":{const F=["pgt","sur","rot"].filter(z=>FORM_DEF[z]).map(z=>formCfg(z)).concat(typeof obsCfg==="function"?[obsCfg()]:[]),n=F.filter(c=>formIsOpen(c)).length;return[n===F.length?`All ${n} open`:`${n} of ${F.length} open`]}
 case"work":return[`Proposals ${stN1(stN("proposal_weeks"),"week")} ahead · income ${(s=>`${s.dir}/${s.fund}/${s.dme}`)(wsShares())}%`];
 case"alerts":return[`Returning in ${stN("return_yellow")} days, completing in ${stN("complete_yellow")} days`];
 case"team":{const n=DB.staff.filter(s=>!s.email).length;return[`${stN1(DB.staff.length,"person","people")}${n?` · ${n} without a login email`:""}`]}
 case"notif":{const K=NT_KINDS.filter(([z])=>ntCan(z));return[`${K.filter(([z])=>ntOn(z,"app")).length} of ${K.length} notices on`]}
 case"data":{const a=typeof bkAge==="function"?bkAge():null,e=errList().filter(r=>!r.fixed).length;return[`${a==null?"No backup yet":a===0?"Backed up today":`Last backup ${stN1(a,"day")} ago`}${e?` · ${stN1(e,"problem")}`:""}`,a==null||a>=stN("backup_days")||e>0]}}
 return[""]}
const stFactSafe=k=>{try{return stFact(k)}catch(e){return[""]}};

const ST_DAY=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const stDays=(attr,on,dis)=>`<div class="st-days">${[1,2,3,4,5,6,0].map(i=>`<label title="${ST_DAY[i]}"><input type="checkbox" class="sr" ${attr}="${i}" ${on.includes(i)?"checked":""} ${dis} aria-label="${ST_DAY[i]} off"><span>${ST_DAY[i].slice(0,3)}</span></label>`).join("")}</div>`;
function stOffPanel(){const dis=isViewer()?"disabled":"";
 return`<div class="panel" id="set-rotoff" style="display:grid;gap:12px"><div><h3 style="margin:0">Weekly off days</h3><p class="subt" style="margin:4px 0 0">Tap a day to make it off or working. Off days are filled.</p></div>
 <div class="st-row"><span><b>PGTs</b></span>${stDays("data-biooff",bioCfg().off,dis)}</div><div class="st-row"><span><b>Rotating trainees and observers</b></span>${stDays("data-rotoffd",rotOff(),dis)}</div></div>`}
const stIn=(k,u,c,l)=>`<label class="st-num">${c?`<i class="${c}" aria-hidden="true"></i>`:""}<input type="number" min="0" data-setting="${k}" value="${stN(k)}" aria-label="${esc(l)}"><span>${u}</span></label>`;
const stRow=(t,sub,...ins)=>`<div class="st-row"><span><b>${t}</b>${sub?`<small>${sub}</small>`:""}</span><span class="st-ins">${ins.join("")}</span></div>`;
function stThrPanel(){const two=(t,s,a,b)=>stRow(t,s,stIn(a,"days","amb",t+": amber, days before"),stIn(b,"days","red",t+": red, days before"));
 return`<div class="panel" id="set-thr"><h3 style="margin:0 0 4px">Trainees and faculty</h3>
 ${two("Returning from rotation","amber, then red, this many days before","return_yellow","return_red")}${two("Completing training","amber, then red, this many days before","complete_yellow","complete_red")}
 ${stRow("Leave ending soon","",stIn("leave_soon","days","","Leave ending soon, days"))}${stRow("Keep showing leave that has ended","",stIn("leave_recent","days","","Show ended leave, days"))}
 ${stRow("Faculty certificate runs out","warn before",stIn("cert_warn","days","","Certificate warning, days"))}${stRow("Supervisor has many PGTs","flag from",stIn("overload","PGTs","","Supervisor overload, PGTs"))}</div>`}
function stMore2(){return`<div class="panel" id="set-more"><h3 style="margin:0 0 4px">The office</h3>
 ${stRow("Tasks “due soon”","",stIn("task_soon","days","","Tasks due soon, days"))}${stRow("Backup reminder","after",stIn("backup_days","days","","Backup reminder, days"))}${stRow("Accreditation “renew soon”","",stIn("ac_soon","days","","Accreditation renew soon, days"))}
 ${stRow("Observership: ask the MS office again","after",stIn("obs_wait","days","","Observership follow up with the MS, days"))}${stRow("Observership “ending soon”","",stIn("obs_end","days","","Observership ending soon, days"))}
 <div class="actions" style="justify-content:flex-start;margin-top:12px"><button class="btn small" data-act="st-defaults">Restore all reminder defaults</button></div></div>`}
function stWsPanel(){return`<div class="panel" id="set-ws"><h3 style="margin:0 0 4px">Workshops</h3>${stRow("Proposal is due","before the workshop",stIn("proposal_weeks","weeks","","Workshop proposal lead time, weeks"))}
 ${stRow("Course director's share of the net income","divided with the faculty in the proposal",stIn("director_share","%","","Course director share, percent"))}
 ${stRow("DME&T fund","",stIn("fund_share","%","","DME&T fund share, percent"))}${stRow(WSD_T,"the rest of the net income",`<b id="wsd-rest">${wsShares().dme}%</b>`)}
 ${stRow("These shares apply to workshops held from","earlier workshops: everything after the course director's share goes to the DME&T fund",`<input type="date" id="wsd-from" aria-label="Shares apply from" value="${esc(DB.settings.ws_split_from||"2027-01-01")}" style="width:auto">`)}</div>`}
/* settings kept on their own pages: [title, what, button, link or action, who sees it] */
const ST_LINKS=[["Observership","Fees, attendance time, seats, the form","Open",'data-act="st-obscfg"',"rotating"],["Fingerprint machine","Office computer, numbers and names, staff","Open",'href="#zk"',"zk"],["CPC roster","Committee, time and venue","Open",'data-act="cpc-set"',"cpc"],["Training extension policy","Which exams count, from when","Open",'href="#expol"',"expol"],
 ["Feedback questions","Training feedback and supervisors' feedback","Open",'href="#tfb"',"tfb"],["Certificates","Design and signatures, on each certificates page","Open",'href="#certs"',"certs"],["Lockers","Place, deposit, how many","Open",'data-act="lk-set"',"lockers"]];
function stLinksPanel(){const v=isViewer(),L=ST_LINKS.filter(([,,,a,k])=>{if(v&&/data-act/.test(a))return false;try{return canSee(k)}catch(e){return false}});
 return`<div class="panel" id="set-links" style="display:grid;gap:10px"><div><h3 style="margin:0">Settings kept on other pages</h3></div><div class="st-links">${L.map(([t,s,b,a])=>{const g=/^href/.test(a)?"a":"button";return`<${g} class="st-link" ${a}><span><b>${esc(t)}</b><small>${esc(s)}</small></span><i aria-hidden="true">›</i></${g}>`}).join("")}</div></div>`}

/* the panels in their present shape; R is the drawn page before it is put into areas */
function stRework(R){const swap=(id,h)=>{const o=R.querySelector("#"+id);if(o)o.outerHTML=h;else R.append(document.createRange().createContextualFragment(h))};
 swap("set-thr",stThrPanel());swap("set-more",stMore2());swap("set-rotoff",stOffPanel());swap("set-hols",holPanel());swap("set-ws",stWsPanel());swap("set-links",stLinksPanel());
 const b=R.querySelector("#set-bio");
 if(b){swap("mc-set",mcSetHtml());const o=b.querySelector("[data-biooff]");if(o)o.closest(".f").remove();b.querySelectorAll("p.subt").forEach(p=>{if(/^Holidays: mark/.test(p.textContent))p.remove()});
  const h=b.querySelector("h3"),p=b.querySelector("p.subt");if(h)h.textContent="Fingerprint machine";
  if(mcOn()){["grace"].forEach(k=>{const i=b.querySelector(`[data-bioset="${k}"]`);if(i)i.closest("label").remove()});b.querySelectorAll("[data-bdnum]").forEach(i=>i.closest("label").remove());b.querySelectorAll(".formgrid3").forEach(g=>{if(!g.children.length)g.remove()});
   if(p)p.textContent="Attendance is taken from the morning check-in above, so the duty-hour rules are not used now.";const l=b.querySelector("#bd-set-link");if(l)l.remove()}}
 /* short lists: "Retired" by the name instead of a status column on every row */
 ["set-lt","set-exit","set-sites"].forEach(id=>{const T=R.querySelector("#"+id+" table");if(!T)return;const i=[...T.querySelectorAll("thead th")].findIndex(h=>h.textContent.trim()==="Status");if(i<0)return;
  T.classList.add("st-short");T.querySelectorAll("tr").forEach(tr=>{const c=tr.children[i];if(!c)return;if(tr.closest("tbody")&&/Retired/.test(c.textContent))tr.children[0].insertAdjacentHTML("beforeend"," "+c.innerHTML);c.remove()})});
 const un=R.querySelector("#set-usage"),rec=un&&un.querySelector(".tblwrap");if(rec){const box=rec.parentElement,d=document.createElement("details");d.innerHTML=`<summary>What the records hold</summary>`;const t=box.querySelector("b");if(t)t.remove();d.append(...box.childNodes);box.replaceWith(d)}}

function stLayout(head,G){const cur=UI.setTab||(ST2.first?stLast():null);ST2.first=false;UI.setTab=cur==="device"?"notif":G.some(g=>g[0]===cur)?cur:"home";
 const by=k=>G.find(g=>g[0]===k),known=ST_PARTS.flatMap(p=>p[1]),parts=[...ST_PARTS,["Other",G.map(g=>g[0]).filter(k=>!known.includes(k))]].map(([l,ks])=>[l,ks.map(by).filter(Boolean)]).filter(p=>p[1].length);
 const tab=(k,l)=>`<button class="st-tab" data-sttab="${k}" aria-pressed="${k===UI.setTab}"><span class="st-i">${ST_IC[k]||ST_IC.other}</span>${esc(l)}</button>`;
 return`${head}<div class="st-wrap"><nav class="st-nav" aria-label="Settings areas"><input type="search" id="st-q" placeholder="Find a setting" autocomplete="off" aria-label="Find a setting" value="${esc(UI.setQ||"")}">
  <div class="st-tabs">${tab("home","All settings")}${parts.map(([l,L])=>`<span class="st-pl">${l}</span>${L.map(g=>tab(g[0],g[1])).join("")}`).join("")}</div></nav>
  <div class="st-body"><section class="st-grp st-home" data-stgrp="home" ${UI.setTab==="home"?"":"hidden"}><div class="st-gh sr">All settings</div>${parts.map(([l,L])=>`<h3 class="st-pt">${l}</h3><div class="st-cards">${L.map(([k,t,d])=>{const f=stFactSafe(k);return`<a class="st-card" href="#settings-${k}" data-sttab="${k}"><span class="st-ci">${ST_IC[k]||ST_IC.other}</span><span class="st-ct"><b>${esc(t)}</b><small>${esc(d)}</small>${f[0]?`<em class="${f[1]?"warn":""}">${esc(f[0])}</em>`:""}</span></a>`}).join("")}</div>`).join("")}</section>
  ${G.map(([k,l,d,P])=>`<section class="st-grp" data-stgrp="${k}" ${k===UI.setTab?"":"hidden"}><div class="st-gh"><button class="btn small st-back" data-sttab="home">‹ All settings</button><span class="st-ci">${ST_IC[k]||ST_IC.other}</span><div><h3>${esc(l)}</h3><p class="subt">${esc(d)}</p></div></div>${P.map(p=>p.outerHTML).join("")}</section>`).join("")}
  <p class="empty panel" id="st-none" hidden>No setting matches the search.</p></div></div>`}
/* show an area at once; go = a tap, so the address changes too and Back returns */
const ST2={first:true,on:false};
function stShow(k,go){UI.setTab=k;try{localStorage.setItem("dme-set-tab",k)}catch(e){}
 document.querySelectorAll("main .st-tab").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.sttab===k)));document.querySelectorAll("main .st-grp").forEach(s=>s.hidden=s.dataset.stgrp!==k);
 if(go){const h=k==="home"?"#settings":"#settings-"+k;if(location.hash!==h)try{history.pushState(null,"",h)}catch(e){}if(window.scrollY>0)window.scrollTo(0,0)}}
{const _p=parse;parse=function(){const m=location.hash.match(/^#settings-(\w+)$/);if(!m)return _p();if(!NAV.some(n=>n[0]==="settings"))return{v:"overview",id:null};UI.setTab=m[1];return{v:"settings",id:null}}}
/* Settings opens on its first page, unless a link or the address names an area; a refresh stays where it was */
{const _r=render;render=function(){const on=route.v==="settings"||/^#settings/.test(location.hash)/* the health check looks at other pages from here */,r=_r.apply(this,arguments);if(!on&&ST2.on){UI.setTab=null;UI.setQ="";try{localStorage.removeItem("dme-set-tab")}catch(e){}}ST2.on=on;if(!on)ST2.first=false;return r}}
window.addEventListener("hashchange",()=>{if(route.v==="settings"&&location.hash==="#settings"&&ST2.on&&UI.setTab!=="home")stShow("home")});
document.addEventListener("click",e=>{const a=e.target.closest('a[href="#settings"]');if(a&&a.dataset.stgo){UI.setTab=a.dataset.stgo;return}
 if(a&&!a.closest("main")&&route.v==="settings"&&location.hash==="#settings"&&UI.setTab!=="home")stShow("home",true)});
if(!document.getElementById("p124-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p124-css">/*__SET__*/</style>`);
