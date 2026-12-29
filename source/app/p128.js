/* =====================================================================
   P128 · OBSERVERSHIP: THE AFFIDAVIT IN WORD, ALREADY FILLED IN (no SQL)
   - The Director's affidavit (source/forms/observer-affidavit.docx) with
     the applicant's name, S/O or D/O, father's name and CNIC filled in;
     signature and date stay blank, to be written by hand on signing.
     The wording is the Director's: change the Word file, not this code
     (build.py finds the blanks and stops if they have moved).
   - Offered on the "Application submitted" page (op-aff) and to the
     office on every applicant's More menu and profile (obs-aff).
   ===================================================================== */
const OBS_AFF=__OBSAFF__;
function obsAffDoc(v){const blank="________________________",
 fill=t=>{const s=String(t||"").trim();return s?`</w:t></w:r><w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>${indX(s)}</w:t></w:r><w:r><w:t xml:space="preserve">`:blank},
 D={name:fill(v.name),father:fill(v.father),cnic:fill(v.cnic),rel:v.gender==="Male"?"S/O":v.gender==="Female"?"D/O":"S/O / D/O"};
 return OBS_AFF.map(([n,x])=>[n,n==="word/document.xml"?x.replace(/<w:t>(?=[^<]*\{\{)/g,'<w:t xml:space="preserve">').replace(/\{\{(\w+)\}\}/g,(m,k)=>D[k]):x])}
async function obsAffSave(v){await obsDl(`Affidavit - ${obsFileName(v)}.docx`,new Blob([indZip(obsAffDoc(v))],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}))}
{const _a=obsActs;obsActs=function(v,can){const a=_a(v,can);if(!a.m)return a;const b=`<button class="btn small" data-act="obs-aff" data-id="${v.id}">Affidavit (Word)</button>`,i=a.m.findIndex(x=>/data-act="obs-app"/.test(x));
 a.m=[...a.m];a.m.splice(i<0?a.m.length:i+1,0,b);return a}}
VIEW_ACTS.add("obs-aff");
document.addEventListener("click",e=>{const p=e.target.closest('[data-act="op-aff"]'),o=e.target.closest('[data-act="obs-aff"]');
 const v=p?(OBSPUB.done||{}).v:o?obsList().find(x=>x.id===o.dataset.id):null;if(v)obsAffSave(v)});
