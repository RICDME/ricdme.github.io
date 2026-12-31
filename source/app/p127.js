/* =====================================================================
   P127 · OBSERVERSHIP: REQUESTED DATES (sql/29_obs_request_dates.sql)
   - The online form asks for the date the applicant wants to start
     (v.reqStart, required, tomorrow up to a year ahead); the end date is
     worked out at once from the duration (obsReqEnd) and is never typed
     or saved, so it follows a change of duration.
   - Sent with dme_submit_obs_x (obsSubmitRpc in p112); staff can add or
     correct it on Add applicant / Edit until the observership starts.
   - Shown on the thank-you page, the printed application form, the list,
     the profile, Excel, and as the first suggestion for the start date
     when the office order arrives (obsStartDef). The office order decides.
   ===================================================================== */
function obsReqEnd(v,c){return v.reqStart?obsEndOf(v.reqStart,c.block*(obsBlocks(v)||1)):""}
function obsReqTxt(v,c){return`${fd(v.reqStart)} to ${fd(obsReqEnd(v,c))}`}
function obsStartDef(v){return v.reqStart&&v.reqStart>=iso(TODAY)?v.reqStart:iso(TODAY)}
const obsReqMax=()=>{const d=new Date(TODAY);d.setFullYear(d.getFullYear()+1);return iso(d)};
const obsReqMin=()=>{const d=new Date(TODAY);d.setDate(d.getDate()+1);return iso(d)};
function obsReqBad(s,pub){if(!s)return pub?"Choose the date you want to start.":"";if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return"Check the start date.";
 if(!pub)return"";if(s<obsReqMin())return"The start date must be from tomorrow onwards.";if(s>obsReqMax())return"The start date must be within a year from now.";return""}
/* the two boxes; the end date only shows (blocks: the length when the form has no duration box) */
function obsReqFields(val,c,pub,blocks){const e=val?obsEndOf(val,c.block*(blocks||1)):"";
 return`<div class="grid2 obsreq" data-obsreq="${c.block}" data-blocks="${blocks||""}"><label class="f"><span class="${pub?"req":""}">Requested start date${pub?"":` <span class="h">optional</span>`}</span><input type="date" name="reqStart" value="${esc(val)}"${pub?` min="${obsReqMin()}" max="${obsReqMax()}"`:""}></label>
  <label class="f"><span>Requested end date <span class="h">worked out from the duration</span></span><output class="obsreq-end" aria-live="polite">${e?fd(e):"—"}</output></label></div>${pub?`<p class="qd" style="margin:0">The office order usually takes about 1.5 weeks after the fee is paid, so choose a date at least 2 weeks from now. The office order gives the final dates.</p>`:""}`}
function obsReqShow(root){const w=root&&root.querySelector("[data-obsreq]");if(!w)return;const s=w.querySelector('[name="reqStart"]').value,b=+(root.querySelector('[name="blocks"]')||{}).value||+w.dataset.blocks||1;
 w.querySelector(".obsreq-end").textContent=/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>="2000"?fd(obsEndOf(s,+w.dataset.obsreq*b)):"—"}
["input","change"].forEach(t=>document.addEventListener(t,e=>{const n=e.target&&e.target.name;if(n!=="reqStart"&&n!=="blocks")return;obsReqShow(e.target.closest("form"))}));
if(!document.getElementById("p127-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p127-css">.obsreq-end{display:flex;align-items:center;min-height:42px;padding:8px 12px;border:1px dashed var(--line);border-radius:10px;background:var(--bg);font-weight:600}</style>`);
