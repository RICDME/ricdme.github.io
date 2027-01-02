/* Runs every browser test on source/dist/ric-dme-office.html and prints a short summary.
   Up to 4 run side by side (LANES=1 for one at a time); the ones that use the test database run one after another. A test
   that fails is run once more on its own, since a busy computer can upset the timing; it says so.
   A test fails if it crashes, prints a line starting with "ERR", or (click-everything) reports errors above 0. */
const {spawn}=require('child_process'),os=require('os'),path=require('path'),fs=require('fs');
const tests=['pages-and-layout.js','sql-safe.js','phone-layout.js','remove.js','biometric.js','bio-numbers.js','bio-people.js','contacts.js','feedback-who.js','proxy-worker.js','net-fallback.js','start-up.js','update-notice.js','training-feedback.js','sup-feedback.js','bio-review.js','lockers.js','attendance-io.js','history-fold.js','glance-charts.js','feedback-forms.js','feedback-profiles.js','leave-at-ric.js','morning-checkin.js','daily-review.js','attendance-calls.js','attendance-trends.js','certificates.js','ux-smooth.js','undo-qbar.js','local-dates.js','observership-paper.js','obs-dates.js','attendance-change.js','ws-split.js','director-topics.js','steady-pages.js','look.js','no-blinks.js','form-builder.js','form-extra.js','cpc-roster.js','ws-proposal-print.js','ws-report-print.js','ws-confirm.js','item-setters.js','extension-policy.js','fingerprint-machine.js','two-machines.js','usability.js','office-computers.js','ms-link.js','fingerprints.js','duty-hours.js','duty-from-punches.js','task-notify.js','bridge.js','bridge-two.js','motion.js','induction.js','forms-update.js','rotations.js','observership.js','accreditation.js','settings.js','holidays.js','backup-notice.js','qr-codes.js','ws-registration.js','dmet-name.js','dashboard-layout.js','logos.js','splash.js','odd-records.js','clashes.js','health.js','tasks-whatsapp.js','push-function.js','notifications.js','notif-live.js','public-form.js','results-to-supervisors.js','search-and-day-change.js','attendance-sheet.js','dashboard-attention.js','click-everything.js'];
if(!fs.existsSync(path.join(__dirname,'..','dist','ric-dme-office.html'))){console.log('Build first: python3 source/build.py');process.exit(1)}
let bad=0;
const run=t=>new Promise(done=>{const c=spawn(process.execPath,[...(t.endsWith('push-function.js')?['--experimental-strip-types','--no-warnings']:[]),path.join(__dirname,t)]);let out='';c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);
 const k=setTimeout(()=>c.kill('SIGKILL'),15*60*1000);
 c.on('close',code=>{clearTimeout(k);const errLines=out.split('\n').filter(l=>/^ERR\b|^PUB ERR/.test(l)),m=out.match(/^errors (\d+)/m);done({t,out,ok:code===0&&!errLines.length&&(!m||m[1]==='0')})})});
const show=(r,note)=>{console.log(`${r.ok?'PASS':'FAIL'}  ${r.t}${note||''}`);if(!r.ok)console.log(r.out.split('\n').slice(-25).map(l=>'      '+l).join('\n'))};
(async()=>{const only=process.argv.slice(2),all=only.length?tests.filter(t=>only.includes(t)):tests;
 const db=all.filter(t=>/PGURL/.test(fs.readFileSync(path.join(__dirname,t),'utf8'))),rest=all.filter(t=>!db.includes(t)),again=[],n=Math.max(1,+process.env.LANES||Math.min(4,os.cpus().length));
 /* the longest first, so no lane is left working alone at the end */
 rest.sort((a,b)=>/click-everything|phone-layout|pages-and/.test(b)-/click-everything|phone-layout|pages-and/.test(a));
 const lane=async take=>{for(let t;(t=take());){const r=await run(t);if(r.ok)show(r);else{again.push(t);console.log(`again ${t}`)}}};
 if(n===1)await lane(()=>db.shift()||rest.shift());else await Promise.all([lane(()=>db.shift()||rest.shift()),...Array.from({length:n-1},()=>lane(()=>rest.shift()))]);
 for(const t of again){const r=await run(t);if(!r.ok)bad++;show(r,r.ok?' (second run, on its own)':'')}
 console.log(bad?`${bad} test(s) failed`:'All tests passed');process.exit(bad?1:0)})();
