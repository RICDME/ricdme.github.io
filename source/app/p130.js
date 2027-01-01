/* =====================================================================
   P130 · HOW A WORKSHOP'S NET INCOME IS DIVIDED (no SQL)
   - Shares of the net income: course director (DB.settings.director_share,
     60), DME&T fund (fund_share, 30), the rest (10) to the Director Medical
     Education and Training. They apply to every workshop, those already held
     too. Only if ws_split_from is set, workshops held before that day keep the
     earlier rule: course director 60, all the rest to the fund.
   - Proposal form: a question of a new type "split" (key "split", section
     "Division of the net income"). The course director's share counts as
     100: a % is typed for each person in the faculty table and the course
     director keeps what is left. Names follow the form as they change.
     Answer: [{name,pct,cd:1},{name,pct},...]; "" when nothing was typed.
   - "Divide the director's share" on the workshop page (sheetWsd) does the
     same for any workshop, with or without a proposal: kept in w.split, used
     before the proposal's answer; a later change on the proposal page clears it.
   - Added once to every workshop's form (w.pfSplit marks it,
     so a form from which the office removed it stays without it).
   - finDist(w,F): the rows shown on the workshop page, report, PDF, text
     and Excel. F.dme is still the DME&T fund; F.dAmt is the Director's.
   ===================================================================== */
const WSD_T="Director Medical Education and Training",WSD_SEC="Division of the net income";
const wsdN=x=>Math.round((+x||0)*100)/100;
function wsShares(w){const S=DB.settings||{},c=(v,d,m)=>Math.min(m,Math.max(0,v==null||v===""||isNaN(+v)?d:+v)),dir=c(S.director_share,60,100),on=w?(w.date||(w.month?w.month+"-28":"")):"";
 if(on&&S.ws_split_from&&on<S.ws_split_from)return{dir,fund:wsdN(100-dir),dme:0};
 const fund=c(S.fund_share,30,100-dir);return{dir,fund,dme:wsdN(100-dir-fund)}}
/* the answer, when it is complete */
function wsdOf(v){const L=Array.isArray(v)?v.filter(r=>r&&r.name!=null):[];return L.length&&L.some(r=>r.cd)&&L.every(r=>r.pct!==""&&r.pct!=null&&+r.pct>=0)?L:null}
const wsdVal=w=>{const own=wsdOf(w.split);if(own)return own;const V=wspVals(w)||{},q=(w.pfq||[]).find(q=>q&&q.type==="split");return q?wsdOf(V[q.k]):null};
{const _f=fin;fin=function(w){const F=_f(w),s=wsShares(w);F.share=s.dir;F.fundPct=s.fund;F.dPct=s.dme;F.dAmt=0;
 if(F.net>0){F.dir=Math.round(F.net*s.dir/100);F.dme=s.dme?Math.round(F.net*s.fund/100):F.net-F.dir;F.dAmt=s.dme?F.net-F.dir-F.dme:0}return F}}
/* rows {l: who, n: name, pct: % of the net income, of: % of the director's share, amt} */
function finDist(w,F,val){F=F||fin(w);const L=val===undefined?wsdVal(w):val,R=[],cd=wspNoOther(w.director||w.focal||"");
 if(L){const fac=L.filter(r=>!r.cd&&+r.pct>0).map(r=>({l:"Faculty",n:wspNoOther(r.name),of:+r.pct,pct:wsdN(r.pct*F.share/100),amt:Math.round(F.dir*r.pct/100)})),me=L.find(r=>r.cd);
  R.push({l:"Course director",n:cd||wspNoOther(me.name),of:+me.pct,pct:wsdN(me.pct*F.share/100),amt:F.dir-fac.reduce((s,r)=>s+r.amt,0)},...fac)}
 else R.push({l:"Course director",n:cd,pct:F.share,amt:F.dir});
 R.push({l:"DME&T fund",n:"",pct:F.fundPct,amt:F.dme});if(F.dPct)R.push({l:WSD_T,n:"",pct:F.dPct,amt:F.dAmt});return R}
const finLbl=r=>`${r.l}${r.n?` · ${r.n}`:""} (${r.pct}%)`;
const finTr=(w,F,x,b)=>finDist(w,F).map(r=>`<tr class="wsd-r"><td>${esc(finLbl(r))}</td><td class="num">${b?"<b>":""}${money(r.amt)}${b?"</b>":""}</td>${x?"<td></td>":""}</tr>`).join("");

/* ---------- the question ---------- */
PB_KINDS.add("split");FE_PB.push(["split","Division of the course director's share"]);
const wsdQ=()=>Q("split","How the course director's share is divided","split",{req:true,section:WSD_SEC,d:"Enter a percentage for each faculty member. The course director keeps what is left. Enter 0 for anyone who gets no share."});
{const _d=defPfQ;defPfQ=function(){return[..._d(),wsdQ()]}}
{const _u=pbUpgrade;pbUpgrade=function(w){let ch=_u(w);if(!w||!Array.isArray(w.pfq)||w.pfSplit||PUB)return ch;
 if(w.pfq.some(q=>q&&q.type==="split")){w.pfSplit=1;return true}
 if(w.pfq.length){w.pfq.push(wsdQ());w.pfSplit=1;return true}return ch}}
const wsdW=()=>{if(PUB)return PUB.w;return(DB.workshops||[]).find(x=>x.id===route.id)||null};
const wsdKey=n=>wrpKey(wspNoOther(n))||wspNoOther(n).trim().toLowerCase();
function wsdRow(r,s){return`<li class="sbrow wsd" data-n="${esc(r.name)}" data-cd="${r.cd?1:0}"><span class="wsd-n"><b>${esc(wspNoOther(r.name)||(r.cd?"Course director":""))}</b><small>${r.cd?"Course director, keeps the rest":"Faculty"}</small></span>
 <label class="wsd-p"><input type="number" min="0" max="100" step="any" inputmode="decimal" data-f="pct" value="${esc(r.pct??"")}" ${r.cd?"readonly tabindex=-1":s.dis?"disabled":""} aria-label="${esc(`Percentage for ${wspNoOther(r.name)||"the course director"}`)}"><span>%</span></label><span class="wsd-o"></span></li>`}
function wsdHtml(v,name,dis){const s=wsShares(wsdW()),L=Array.isArray(v)&&v.length?v:[{name:"",pct:100,cd:1}];
 return`<div class="sbw" data-sbw="split" data-name="${esc(name)}"${dis?' data-dis="1"':""}><p class="wsd-net">Net income (income less expenses): <b>${s.dir}%</b> course director and faculty · <b>${s.fund}%</b> DME&T fund${s.dme?` · <b>${s.dme}%</b> ${WSD_T}`:""}</p>
 <p class="subt" style="margin:0">Below, the ${s.dir}% is counted as 100%.</p><ol class="sbrows">${L.map(r=>wsdRow(r,{dis})).join("")}</ol><div class="sbtot wsd-t" aria-live="polite"></div></div>`}
/* rows follow the course director and the faculty table on the same form */
function wsdSync(w){const root=w.closest("form,#propform");if(!root)return;const pre=w.dataset.name.slice(0,w.dataset.name.length-((wsdW()?.pfq||[]).find(q=>q.type==="split")?.k||"split").length),ol=w.querySelector(".sbrows");
 const old=[...ol.children].map(li=>({name:li.dataset.n,cd:li.dataset.cd==="1",pct:li.querySelector("input").value})),was=new Map(old.filter(r=>!r.cd).map(r=>[wsdKey(r.name),r.pct]));
 const de=root.querySelector(`[name="${CSS.escape(pre+"director")}"]`),cd=de?qRead(root,{type:"dd"},pre+"director"):old.find(r=>r.cd)?.name||"",ro=root.querySelector('.sbw[data-sbw="roster"]');
 let fac=old.filter(r=>!r.cd);if(ro){const seen=new Set([wsdKey(cd)]);fac=pbReadRoster(ro).filter(r=>r.name&&r.role!=="Course director").map(r=>({name:r.name,pct:was.get(wsdKey(r.name))??""})).filter(r=>{const k=wsdKey(r.name);if(seen.has(k))return false;seen.add(k);return true})}
 const want=[{name:cd==="Other"?"":cd,cd:1,pct:""},...fac],sig=L=>L.map(r=>r.name).join("|");
 if(sig(want)!==sig(old))ol.innerHTML=want.map(r=>wsdRow(r,{dis:w.dataset.dis==="1"})).join("");wsdCalc(w)}
function wsdCalc(w){const s=wsShares(wsdW()),L=[...w.querySelectorAll(".sbrow")],me=L.find(l=>l.dataset.cd==="1"),F=L.filter(l=>l!==me),val=l=>l.querySelector("input").value.trim();
 const sum=wsdN(F.reduce((t,l)=>t+(+val(l)||0),0)),left=wsdN(100-sum),miss=F.filter(l=>val(l)==="").length,bad=left<0||F.some(l=>+val(l)<0);
 if(me)me.querySelector("input").value=left<0?0:left;L.forEach(l=>{const v=val(l);l.querySelector(".wsd-o").textContent=v===""?"":`${wsdN(v*s.dir/100)}% of the net income`});
 const t=w.querySelector(".wsd-t");t.classList.toggle("bad",bad);t.textContent=left<0?`The faculty shares add up to ${sum}%. They cannot be more than 100%.`:!F.length?"Add the faculty in the faculty table above; they will appear here.":miss?`${miss} faculty member${miss===1?"":"s"} still to fill in. Enter 0 for no share.`:`Total 100%: faculty ${sum}%, course director ${left}%.`}
function wsdRead(w){wsdSync(w);const L=[...w.querySelectorAll(".sbrow")].map(l=>{const v=l.querySelector("input").value.trim(),o={name:l.dataset.n,pct:v===""?"":+v};if(l.dataset.cd==="1")o.cd=1;return o}),F=L.filter(r=>!r.cd);
 if(F.length?F.every(r=>r.pct===""):!L[0]?.name)return"";return L}
const wsdLine=r=>`${wspNoOther(r.name)||"Course director"}${r.cd?" (course director)":""}: ${r.pct===""?"not given":r.pct+"%"}`;
{const _c=pbCtrl;pbCtrl=function(q,v,name,dis){return q.type==="split"?wsdHtml(v,name,dis):_c(q,v,name,dis)}}
{const _r=pbRead;pbRead=function(root,q,name){if(q.type!=="split")return _r(root,q,name);const w=root.querySelector(`.sbw[data-name="${CSS.escape(name)}"]`);return w?wsdRead(w):""}}
{const _k=pbCheck;pbCheck=function(q,v,vals){if(q.type!=="split")return _k(q,v,vals);const E=[],F=v.filter(r=>!r.cd);F.forEach(r=>{if(r.pct==="")E.push(`${q.t}: enter the percentage for ${wspNoOther(r.name)} (0 for no share)`);else if(+r.pct<0)E.push(`${q.t}: ${wspNoOther(r.name)} cannot have less than 0%`)});
 const s=wsdN(F.reduce((t,r)=>t+(+r.pct||0),0));if(s>100)E.push(`${q.t}: the faculty shares add up to ${s}%, more than 100%`);return E}}
{const _s=pbShow;pbShow=function(q,v){if(q.type!=="split")return _s(q,v);return`<ul class="cm">${v.map(r=>`<li>${esc(wsdLine(r))}</li>`).join("")}</ul>`}}
{const _t=pbText;pbText=function(q,v){return q.type==="split"?v.map(wsdLine).join("; "):_t(q,v)}}
{const _i=pbInit;pbInit=function(w){const n=!w.dataset.init;_i(w);if(n&&w.dataset.sbw==="split")wsdSync(w)}}
const wsdLater=e=>{const t=e.target,f=t&&t.closest&&t.closest("form,#propform");if(!f)return;const s=f.querySelector('.sbw[data-sbw="split"]');if(!s)return;if(s.contains(t)){if(e.type!=="click")wsdCalc(s);return}
 if(e.type==="click"?t.closest("[data-sb]"):t.closest('.sbw[data-sbw="roster"]')||/director(-other)?$/.test(t.name||""))setTimeout(()=>{if(s.isConnected)wsdSync(s)},0)};
["click","input","change"].forEach(k=>document.addEventListener(k,wsdLater,k==="click"));

/* ---------- the proposal PDF: who gets what ---------- */
function wsdPdfRows(w,v){const s=wsShares(w),L=wsdOf(v),V=wspVals(w)||{},R=[];
 if(L)L.forEach(r=>{if(r.cd||+r.pct>0)R.push([r.cd?"Course director":"Faculty",wspNoOther(r.name)||"—",r.pct+"%",wsdN(r.pct*s.dir/100)+"%"])});
 else R.push(["Course director and faculty",(wspNoOther(V.director||w.director||"")||"—")+" (division not given)","100%",s.dir+"%"]);
 R.push(["DME&T fund","","",s.fund+"%"]);if(s.dme)R.push([WSD_T,"","",s.dme+"%"]);return R}

/* ---------- divide it on the workshop page (any workshop) ---------- */
{const _a=propAction;propAction=function(a){const w=DB.workshops.find(x=>x.id===route.id),g=()=>JSON.stringify(((w&&w.proposal&&w.proposal.final)||{}).split??""),b=g(),own=w&&w.split;if(own)delete w.split;_a.apply(this,arguments);if(own&&b===g()){w.split=own;persist()}}}
function wsdStart(w){const cd=wspNoOther(w.director||w.focal||""),L=wsdVal(w);if(L)return L.filter(r=>!r.cd).map(r=>({name:wspNoOther(r.name),pct:r.pct}));
 const V=wspVals(w)||{},q=(w.pfq||[]).find(q=>q&&q.type==="roster"),seen=new Set([wsdKey(cd)]);return pbRoster(q?V[q.k]:null).filter(r=>r.name&&r.role!=="Course director").map(r=>({name:wspNoOther(r.name),pct:""})).filter(r=>{const k=wsdKey(r.name);if(seen.has(k))return false;seen.add(k);return true})}
const wsdSRow=r=>`<li class="sbrow wsd-s"><input data-f="name" list="wsd-fac" value="${esc(r.name||"")}" placeholder="Name of the faculty member" aria-label="Name of the faculty member"><label class="wsd-p"><input type="number" min="0" max="100" step="any" inputmode="decimal" data-f="pct" value="${esc(r.pct??"")}" aria-label="Percentage for ${esc(r.name||"this person")}"><span>%</span></label><button type="button" class="btn link" data-wsdx="del">Remove</button></li>`;
function wsdSRead(){return[...document.querySelectorAll("#wsd-rows .sbrow")].map(l=>({name:l.querySelector('[data-f="name"]').value.trim(),pct:l.querySelector('[data-f="pct"]').value.trim()})).filter(r=>r.name||r.pct!=="")}
function wsdSCalc(w){const F=fin(w),sum=wsdN(wsdSRead().reduce((t,r)=>t+(+r.pct||0),0)),left=wsdN(100-sum),e=document.getElementById("wsd-left");if(!e)return;e.classList.toggle("bad",left<0);
 e.textContent=left<0?`The shares add up to ${sum}%. They cannot be more than 100%.`:`${wspNoOther(w.director||w.focal||"")||"The course director"} (course director) keeps ${left}%${F.net>0?`: ${money(F.dir-Math.round(F.dir*sum/100))} of ${money(F.dir)}`:""}.`}
function sheetWsd(w){const F=fin(w),L=wsdStart(w);openSheet("Divide the director's share",`<p class="wsd-net">Course director and faculty: <b>${F.share}%</b> of the net income${F.net>0?`, <b>${money(F.dir)}</b>`:""}. Below, this is counted as 100%.</p>
 <p class="subt" style="margin:0">Write each faculty member's percentage. The course director keeps what is left.</p>
 <ol class="sbrows" id="wsd-rows">${(L.length?L:[{}]).map(wsdSRow).join("")}</ol><div><button type="button" class="btn small" data-wsdx="add">+ Faculty member</button></div><p class="wsd-t" id="wsd-left" style="margin:0" aria-live="polite"></p>
 <datalist id="wsd-fac">${(DB.faculty||[]).map(f=>`<option value="${esc(facName(f))}">`).join("")}</datalist>`,()=>{const bad=m=>{document.getElementById("sheeterr").textContent=m;return false},R=wsdSRead(),cd=wspNoOther(w.director||w.focal||""),seen=new Set([wsdKey(cd)]);
  for(const r of R){if(!r.name)return bad("Write the name beside each percentage.");if(r.pct==="")return bad(`Enter the percentage for ${r.name} (0 for no share).`);if(+r.pct<0)return bad("A percentage cannot be less than 0.");const k=wsdKey(r.name);if(k&&seen.has(k))return bad(k===wsdKey(cd)?`${r.name} is the course director, who keeps what is left.`:`${r.name} is listed twice.`);seen.add(k)}
  const sum=wsdN(R.reduce((t,r)=>t+ +r.pct,0));if(sum>100)return bad(`The shares add up to ${sum}%, more than 100%.`);
  w.split=[{name:cd,pct:wsdN(100-sum),cd:1},...R.map(r=>({name:r.name,pct:+r.pct}))];wlog(w,"Course director's share divided: "+w.split.map(wsdLine).join("; "));toast("Division saved");return true},"Save");
 const rows=document.getElementById("wsd-rows");if(!rows)return;rows.addEventListener("input",()=>{document.getElementById("sheeterr").textContent="";wsdSCalc(w)});wsdSCalc(w);
 rows.closest(".sheet,#sheetform").addEventListener("click",e=>{const b=e.target.closest("[data-wsdx]");if(!b)return;e.preventDefault();if(b.dataset.wsdx==="del")b.closest("li").remove();else{rows.insertAdjacentHTML("beforeend",wsdSRow({}));rows.lastElementChild.querySelector("input").focus()}wsdSCalc(w)})}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest('[data-act="wsd-open"]');if(!b||isViewer())return;const w=DB.workshops.find(x=>x.id===b.dataset.id);if(w){e.preventDefault();sheetWsd(w)}});
const wsdNote=w=>isViewer()?"":`<div class="actions wsd-a" style="padding:10px 16px 0;justify-content:flex-start"><button class="btn small" data-act="wsd-open" data-id="${w.id}">${wsdVal(w)?"Change the division":"Divide the director's share"}</button></div>`;

/* ---------- Settings ---------- */
document.addEventListener("change",e=>{if(e.target&&["director_share","fund_share"].includes(e.target.dataset?.setting))setTimeout(()=>{const x=document.getElementById("wsd-rest");if(x)x.textContent=wsShares().dme+"%"},0)});
document.addEventListener("change",e=>{const t=e.target;if(!t||t.id!=="wsd-from"||isViewer())return;if(t.value)DB.settings.ws_split_from=t.value;else delete DB.settings.ws_split_from;log(`Workshop income: the present shares apply to ${t.value?`workshops held from ${fd(t.value)}`:"every workshop"}`,"settings");persist();toast("Saved");render()});
if(!document.getElementById("p130-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p130-css">.wsd-r td:first-child{white-space:normal}.wsd-r td.num{white-space:nowrap}.wsd-net{margin:0;padding:8px 10px;border-radius:8px;background:var(--gold-soft)}.sbw[data-sbw=split] .sbrow.wsd{grid-template-columns:minmax(0,1fr) 116px 150px;align-items:center}.wsd-n small{display:block;color:var(--muted);font-size:12px}.wsd-p{display:flex;align-items:center;gap:6px;margin:0}.wsd-p input{width:100%;min-width:0;text-align:right}.wsd-o{color:var(--muted);font-size:12.5px;font-variant-numeric:tabular-nums}.sbw .wsd-s,#wsd-rows .wsd-s{grid-template-columns:minmax(0,1fr) 104px auto;align-items:center}#wsd-rows .wsd-s>input{width:100%;min-width:0}@media(max-width:600px){#wsd-rows .wsd-s{grid-template-columns:minmax(0,1fr) auto}#wsd-rows .wsd-s>input{grid-column:1/-1}}.wsd-t.bad{color:var(--bad);font-weight:600}table.prop .sbw[data-sbw=split] .sbrow.wsd{grid-template-columns:minmax(0,1fr) 104px}table.prop .wsd-o{grid-column:1/-1}@media(max-width:600px){.sbw[data-sbw=split] .sbrow.wsd{grid-template-columns:minmax(0,1fr) 104px}.wsd-o{grid-column:1/-1}}</style>`);
