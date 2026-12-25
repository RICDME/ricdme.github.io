/* =====================================================================
   P125 · BACKUP REMINDER AS A NOTIFICATION; "MORE" MENUS IN FULL VIEW
   Backup: the box on the dashboard is gone. When a full backup is due
   (Settings → Reminders, 7 days by default) Admins get a notice every day
   at 9:00 until one is downloaded: under the bell, and on the phone when
   phone notifications are on (kind "backup"; sql/27_backup_notice.sql works
   out the same). Tapping it opens Settings → Backup and data.
   Each person's phone kinds are sent to the database again when the list
   of kinds has changed (pushKindsOnce), so a new kind needs no visit to
   Settings.
   "More" menus: always above the boxes below them (.head raised while
   open) and always inside the screen (moreFit).
   ===================================================================== */
{const i=NT_KINDS.findIndex(k=>k[0]==="problem");NT_KINDS.splice(i<0?NT_KINDS.length:i,0,["backup","Full backup is due (every day until done)",1,1])}
NT_ICON.backup="B";
ntCanExtra.backup=()=>isAdmin();
const bkDue=a=>a==null||a>=stN("backup_days");
/* the newest 9:00 that has passed on which the backup was due */
function bkNotice(){const a=bkAge(),t=new Date();t.setHours(9,0,0,0);let n=a;if(t>new Date()){t.setDate(t.getDate()-1);n=a==null?null:a-1}
 if(!bkDue(a)||!bkDue(n))return null;
 return{nid:"backup:"+iso(t),kind:"backup",title:stN("backup_days")===7?"Weekly backup due":"Backup due",body:(a==null?"No full backup has been downloaded yet.":`The last full backup was ${a} day${a===1?"":"s"} ago.`)+" Tap to download one.",href:"settings-data",at:t.toISOString()}}
{const _l=ntList;ntList=function(){const L=_l();if(!DB||!ntCan("backup")||!ntOn("backup","app"))return L;const n=bkNotice();return n?[...L,n].sort((a,b)=>a.at<b.at?1:-1):L}}

const PKO={busy:false};
async function pushKindsOnce(){if(PKO.busy||typeof LIVE==="undefined"||!LIVE||!DB||isViewer()||pushSupport()!=="yes"||!pushPub()||!SYNC||!SYNC.sb)return;
 const sig=ME+"|"+pushKinds().join();if(lsGet("dme-push-kinds","")===sig)return;PKO.busy=true;
 try{const{data,error}=await SYNC.sb.rpc("dme_push_kinds",{p_kinds:pushKinds()});if(!error&&data&&data.ok)lsSet("dme-push-kinds",sig)}catch(e){}finally{setTimeout(()=>{PKO.busy=false},60000)}}
{const _r=render;render=function(){const r=_r.apply(this,arguments);if(!PKO.t&&typeof LIVE!=="undefined"&&LIVE&&DB)PKO.t=setTimeout(()=>{PKO.t=0;pushKindsOnce()},5000);return r}}

/* keep an opened "More" menu inside the screen, 12 px from the edges */
function moreFit(d){const p=d.querySelector(".more-pop");if(!p)return;p.style.marginLeft=p.style.marginRight="";const r=p.getBoundingClientRect(),W=document.documentElement.clientWidth;if(!r.width)return;
 const dx=r.left<12?12-r.left:r.right>W-12?W-12-r.right:0;if(!dx)return;if(d.classList.contains("toright"))p.style.marginRight=-dx+"px";else p.style.marginLeft=dx+"px"}
document.addEventListener("toggle",e=>{const d=e.target;if(d&&d.matches&&d.matches("details.more-acts")&&d.open)moreFit(d)},true);
if(!document.getElementById("p125-css"))document.head.insertAdjacentHTML("beforeend",`<style id="p125-css">main .head:has(.more-acts[open]),main .panel:has(.more-acts[open]){position:relative;z-index:36}</style>`);
