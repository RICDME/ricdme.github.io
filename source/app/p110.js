/* =====================================================================
   P110 · DAILY REVIEW: WHICH DEPARTMENTS, FROM WHEN, REMOVE EARLIER DAYS
   Settings → Fingerprint attendance → "Daily attendance review" (#set-brd),
   also from the Daily review page ("Settings", brd-set):
   - departments that get the daily review (DB.settings.bio.brd.specs;
     none saved = every department; data-brds);
   - reviews start from (brd.from, data-brdfrom; set to yesterday the first
     time staff open the page): earlier days are never "not finished";
   - removed days (brd.skip {day:true}): "Remove" on a day not finished
     (brd-skip, brd-skipall) deletes that day's reviews not yet approved
     (to Removed records) and stops listing it; "Review again" (brd-unskip).
   Absent PGTs on a removed day stay as they are (not confirmed). No SQL.
   ===================================================================== */
const brdCfgR=()=>((DB.settings&&DB.settings.bio)||{}).brd||{};
function brdCfgW(){DB.settings.bio=DB.settings.bio||{};const c=DB.settings.bio.brd||(DB.settings.bio.brd={});if(!c.skip)c.skip={};return c}
function brdSpecs(){const c=brdCfgR(),S=brevSpecs();return Array.isArray(c.specs)?S.filter(s=>c.specs.includes(s)):S}
function brdOff(D){const c=brdCfgR();return!!((c.from&&D<c.from)||(c.skip&&c.skip[D]))}
const brdSkipped=D=>!!(brdCfgR().skip||{})[D];

/* the settings: used in Settings and in the sheet from the Daily review page */
function brdSetBody(){const can=!isViewer(),dis=can?"":"disabled",c=brdCfgR(),S=brevSpecs(),on=brdSpecs(),sk=Object.keys(c.skip||{}).filter(d=>c.skip[d]).sort().reverse();
 return`<p class="subt" style="margin:0">Each morning the focal person of every ticked department is asked about yesterday's PGTs with no punch. Departments not ticked get no review; their absent PGTs stay absent.</p>
 <div><b style="font-size:13px">Departments that get the daily review</b> <span class="subt">(${on.length} of ${S.length})</span>
  ${can?`<span style="margin-left:8px"><button type="button" class="btn small" data-act="brd-sall">All</button> <button type="button" class="btn small" data-act="brd-snone">None</button></span>`:""}
  <div class="brd-specs">${S.map(s=>`<label><input type="checkbox" data-brds="${esc(s)}" ${on.includes(s)?"checked":""} ${dis}> ${esc(s)}</label>`).join("")||`<span class="subt">No departments with PGTs in training.</span>`}</div></div>
 <label class="f" style="max-width:260px">Daily reviews start from<input type="date" data-brdfrom value="${esc(c.from||"")}" ${dis}><span class="h">Days before this are not listed as not finished.</span></label>
 ${sk.length?`<div><b style="font-size:13px">Days removed from the daily review</b><div class="tblwrap" style="margin-top:4px"><table id="brd-skips"><tbody>${sk.map(d=>`<tr><td>${brevDayTxt(d)}</td><td class="actions">${can?`<button type="button" class="btn small" data-act="brd-unskip" data-d="${d}">Review again</button>`:""}</td></tr>`).join("")}</tbody></table></div></div>`:""}
 <style>.brd-specs{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:4px 14px;margin-top:6px}.brd-specs label{display:flex;gap:8px;align-items:center;margin:0}</style>`}
function brdSetPanel(){return`<div class="panel" id="set-brd" style="display:grid;gap:10px"><h3 style="margin:0">Daily attendance review</h3>${brdSetBody()}</div>`}
{const _b=bioSetPanel;bioSetPanel=function(){const h=_b.apply(this,arguments);return typeof ZK_IN!=="undefined"&&ZK_IN?h:h+brdSetPanel()}}
{const g=ST_GROUPS.find(x=>x[0]==="bio");if(g&&!g[3].includes("set-brd"))g[3].push("set-brd")}
function brdRedraw(){const sh=document.querySelector(".sheet #brd-setbox");if(sh)sh.innerHTML=brdSetBody();render()}
function sheetBrdSet(){openSheet("Daily review settings",`<div id="brd-setbox" style="display:grid;gap:10px">${brdSetBody()}</div>`,()=>true,"Done")}

/* remove a day: its reviews not yet approved go to Removed records; the day is no longer listed */
function brdSkip(days){let n=0;const c=brdCfgW();days.forEach(D=>{brevList().filter(r=>brdIs(r)&&r.from===D&&!r.applied).slice().forEach(r=>{brevDel(r,"Day removed from the daily review");n++});c.skip[D]=true});
 log(`Daily attendance review: ${days.length===1?brevDayTxt(days[0]):days.length+" days"} removed${n?` (${n} review${n===1?"":"s"} not approved deleted)`:""}`);persist();return n}
function sheetBrdSkip(days){const one=days.length===1;
 openSheet(one?`Remove ${brevDayTxt(days[0])}?`:`Remove ${days.length} earlier days?`,`<p style="margin:0">${one?"This day":"These days"} will no longer be listed as not finished${one?"":`: ${days.map(brevDayTxt).join(", ")}`}. Reviews for ${one?"it":"them"} that are not approved yet are deleted (an Admin can restore them from Removed records).</p>
 <p class="subt" style="margin:0">PGTs with no punch on ${one?"that day":"those days"} stay absent (not confirmed). You can review ${one?"it":"them"} again later from Settings.</p>`,
 ()=>{const n=brdSkip(days);toast(`${one?"Day":days.length+" days"} removed${n?`, ${n} review${n===1?"":"s"} deleted`:""}`);return true},"Remove")}

/* the Daily review page: Settings button, Remove on days not finished, a removed day */
{const _h=brevHtml;brevHtml=function(){let h=_h.apply(this,arguments);if(UI.brWeekly)return h;const can=!isViewer(),D=UI.brD,y=brdYest();
 if(can&&!brdCfgR().from){brdCfgW().from=y;persist()}
 h=h.replace('<h3 style="margin:0">Daily review</h3>',`$&${can?`<button class="btn small" data-act="brd-set">Settings</button>`:""}`);
 if(can)h=h.replace(/(<a href="#bio" data-brdgo="([\d-]+)">[^<]*<\/a> \(\d+ departments?\))/g,(m,a,d)=>`${a} <button class="btn small" data-act="brd-skip" data-d="${d}">Remove</button>`);
 const due=can?brdDue().map(x=>x[0]):[];if(due.length>1)h=h.replace(/(<div class="flag" id="brd-due"[^>]*>)/,`$1<button class="btn small" data-act="brd-skipall" style="float:right">Remove all ${due.length}</button>`);
 const off=brdSkipped(D)?`<div class="flag" id="brd-off" style="margin:0">${brevDayTxt(D)} was removed from the daily review. ${can?`<button class="btn small" data-act="brd-unskip" data-d="${D}">Review again</button>`:""}</div>`
  :can&&D<y&&!brdOff(D)&&brdSpecs().some(s=>brdPending(s,D))?`<p class="subt" style="margin:0" id="brd-rm">Not needed for this day? <button class="btn small" data-act="brd-skip" data-d="${D}">Remove this day</button></p>`
  :brdCfgR().from&&D<brdCfgR().from?`<p class="subt" style="margin:0" id="brd-before">Daily reviews started on ${brevDayTxt(brdCfgR().from)}.</p>`:"";
 const n=brdSpecs().length,all=brevSpecs().length,note=n<all?`<p class="subt" style="margin:0" id="brd-only">Daily review for ${n} of ${all} departments. ${can?`<a href="#bio" data-act="brd-set">Change</a>`:""}</p>`:"";
 const k='<div class="panel flush"><div class="toolbar" style="padding:12px 14px 0;flex-wrap:wrap;gap:8px"><h3 style="margin:0;flex:1 1 auto">Departments</h3>';
 return h.includes(k)?h.replace(k,off+note+k):h}}

document.addEventListener("click",e=>{const t=e.target.closest('[data-act^="brd-s"],[data-act="brd-unskip"]');if(!t||!DB||document.body.classList.contains("public")||isViewer())return;
 const a=t.dataset.act;if(!["brd-set","brd-skip","brd-skipall","brd-unskip","brd-sall","brd-snone"].includes(a))return;e.preventDefault();e.stopImmediatePropagation();
 if(a==="brd-set")return sheetBrdSet();
 if(a==="brd-skip")return sheetBrdSkip([t.dataset.d]);
 if(a==="brd-skipall"){const L=brdDue().map(x=>x[0]);return L.length?sheetBrdSkip(L):toast("No days to remove")}
 if(a==="brd-unskip"){const c=brdCfgW();delete c.skip[t.dataset.d];if(c.from&&t.dataset.d<c.from)c.from=t.dataset.d;log(`Daily attendance review: ${brevDayTxt(t.dataset.d)} to be reviewed again`);persist();toast("The day is back in the daily review");return brdRedraw()}
 const c=brdCfgW();c.specs=a==="brd-sall"?brevSpecs():[];persist();return brdRedraw()},true);
document.addEventListener("change",e=>{const t=e.target;if(!DB||isViewer()||!t.closest)return;
 if(t.matches("[data-brds]")){const c=brdCfgW(),cur=brdSpecs(),s=t.dataset.brds;c.specs=t.checked?[...new Set([...cur,s])]:cur.filter(x=>x!==s);
  if(c.specs.length===brevSpecs().length)delete c.specs;persist();return brdRedraw()}
 if(t.matches("[data-brdfrom]")){const c=brdCfgW();if(t.value)c.from=t.value;else delete c.from;persist();return brdRedraw()}});
