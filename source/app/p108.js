/* ---------- A second fingerprint machine (p108; sql/25_bio_machines.sql, bridge 1.6) ----------
   The office computer serves every machine listed in its settings file ("devices"). Punches and people were already
   kept per machine (serial number), and attendance counts a punch on either machine.
   - Fingerprint machine → Machine: when there is more than one machine, "The machines" table (`#zk-devs`: name,
     serial, last report, people, fingerprints, last punch, bridge version, last copying between machines) and a
     chooser (`data-zksn`, `UI.zkSn`): the people list, the machine information and the requests are for the
     machine chosen; a request carries `arg.sn` so the office computer does it on that machine. Removing a number
     and admin rights are done on every machine by the bridge, so they carry no machine. "Not on <other> yet"
     (`#zk-miss`): numbers on this machine that the other machine does not have yet.
   - Machine names (`DB.settings.bio.mnames` {sn: name}; Admins, `zk-mname`), else the name in the settings file.
   - Office computer → Settings file: the machine's name and up to two more machines (name, IP, port); the file
     then lists them in "devices" (the first stays as device_ip so bridge 1.5 still works). The list is kept per
     computer in `DB.settings.bio.devs` {key id: [{name, ip, port}]} (IP addresses only, no keys).
   Machine reports: `dme_bio_devs` (25); until 25 is run, machines are found from the people list.
   Prototype: `DB.bioDevsLocal` [{sn, seen, info}], people `DB.bioUsers` with `sn`. */
UI.zkSn=UI.zkSn||"";
const BDV={list:null,at:0,busy:false,miss:false};
async function bdvLoad(force){
 if(typeof LIVE==="undefined"||!LIVE||!SYNC||!SYNC.sb){BDV.list=(DB.bioDevsLocal||[]).slice();return}
 if(BDV.busy||(!force&&BDV.at&&Date.now()-BDV.at<60000))return;BDV.busy=true;BDV.at=Date.now();const was=JSON.stringify(BDV.list);
 try{const{data,error}=await SYNC.sb.rpc("dme_bio_devs");if(error){BDV.miss=/dme_bio_devs|PGRST202|404|does not exist|not find/i.test(error.message||error.code||"")}else if(data&&!data.error){BDV.miss=false;BDV.list=data.list||[]}}catch(e){}
 BDV.busy=false;if(was!==JSON.stringify(BDV.list)&&typeof route!=="undefined"&&route.v==="zk"&&!document.querySelector("#overlay .sheet"))render()}
const zkMnames=()=>((DB.settings&&DB.settings.bio&&DB.settings.bio.mnames)||{});
/* every machine known: from the machines' reports, else from the people list */
function zkMachines(){const L=[],seen=new Set();
 (BDV.list||[]).forEach(d=>{if(d&&d.sn&&!seen.has(d.sn)){seen.add(d.sn);L.push({sn:d.sn,d})}});
 (BIO.users||[]).forEach(u=>{const s=String(u.sn||"").trim();if(s&&s!=="usb"&&!seen.has(s)){seen.add(s);L.push({sn:s,d:null})}});
 L.forEach((m,i)=>{const inf=(m.d&&m.d.info)||{};m.name=zkMnames()[m.sn]||(inf.dev&&inf.dev!==inf.ip?inf.dev:"")||`Machine ${i+1}`;m.info=inf});
 return L}
const zkMulti=()=>zkMachines().length>1;
function zkCurSn(){const M=zkMachines();if(!M.length)return"";if(!M.some(m=>m.sn===UI.zkSn))UI.zkSn=M[0].sn;return UI.zkSn}
const zkMname=sn=>{const m=zkMachines().find(x=>x.sn===sn);return m?m.name:sn};
/* fingerprint counts kept per machine as well */
BFP.raw=BFP.raw||[];
{const _s=bfpSet;bfpSet=function(list){BFP.raw=(list||[]).slice();return _s.apply(this,arguments)}}
function zkFpMap(sn){const m=new Map();(BFP.raw||[]).forEach(x=>{if(String(x.sn||"")!==sn)return;const k=String(x.u).trim(),f=+x.f||0;if(!m.has(k)||f>m.get(k))m.set(k,f)});return m}
/* the machine chosen: its people, its information and fingerprints, while the page is drawn */
{const _m=zkMachineTab;zkMachineTab=function(){bdvLoad();if(!zkMulti())return _m.apply(this,arguments);
 const sn=zkCurSn(),U0=BIO.users,I0=ZK.info,F0=BFP.map,O0=BFP.ok;
 const mine=(U0||[]).filter(u=>String(u.sn||"")===sn);
 const inf=ZK.list.filter(c=>c.kind==="info"&&c.status==="done"&&c.result&&String(c.result.serial||"")===sn).sort((a,b)=>(a.done||a.at)<(b.done||b.at)?1:-1)[0];
 let h;try{BIO.users=mine;ZK.info=inf?{at:inf.done||inf.at,result:inf.result}:null;if(BFP.raw&&BFP.raw.some(x=>x.sn)){BFP.map=zkFpMap(sn);BFP.ok=BFP.map.size>0||O0}h=_m.apply(this,arguments)}
 finally{BIO.users=U0;ZK.info=I0;BFP.map=F0;BFP.ok=O0}
 h=h.replace('<h3 style="margin:0">The machine</h3>',`<h3 style="margin:0">The machine: ${esc(zkMname(sn))}</h3>`)
  .replace(/People on the machine · /,"People on this machine · ");
 const i=h.indexOf('<div class="panel flush" id="zk-users">');if(i>=0)h=h.slice(0,i)+zkMissHtml(sn)+h.slice(i);
 return zkDevsHtml()+h}}
function zkMissHtml(sn){const M=zkMachines(),U=BIO.users||[],on=s=>new Set(U.filter(u=>String(u.sn||"")===s).map(u=>String(u.u).trim()));
 const here=on(sn),out=[];M.filter(m=>m.sn!==sn).forEach(m=>{const there=on(m.sn);const miss=[...here].filter(n=>!there.has(n)).sort((a,b)=>(+a||0)-(+b||0));if(miss.length)out.push(`<b>${miss.length}</b> number${miss.length===1?" is":"s are"} on ${esc(zkMname(sn))} but not on ${esc(m.name)} yet: ${miss.slice(0,15).map(esc).join(", ")}${miss.length>15?"…":""}.`)});
 if(!out.length)return"";
 return`<div class="flag info" id="zk-miss" style="margin:0">${out.join("<br>")} The office computer copies people, admin rights and fingerprints from one machine to the other (bridge 1.6) when it next sees a change, or at once with <b>Check now</b>.</div>`}
function zkDevsHtml(){const M=zkMachines(),sn=zkCurSn(),adm=isAdmin(),U=BIO.users||[];
 const cnt=s=>new Set(U.filter(u=>String(u.sn||"")===s).map(u=>String(u.u).trim())).size,fp=s=>{const m=zkFpMap(s);return m.size?[...m.values()].filter(f=>f>0).length:null};
 const mir=M.map(m=>m.info.mirror).filter(Boolean).sort((a,b)=>(a.at||"")<(b.at||"")?1:-1)[0];
 return`<div class="panel" id="zk-devs" style="display:grid;gap:10px"><h3 style="margin:0">The machines · ${M.length}</h3>
 <div class="tblwrap"><table><thead><tr><th>Machine</th><th>Serial</th><th>Last report</th><th>People</th><th>With a fingerprint</th><th>Last punch</th><th>Bridge</th>${adm?"<th></th>":""}</tr></thead><tbody>
 ${M.map(m=>{const d=m.d||{},inf=m.info,ago=d.seen?(Date.now()-Date.parse(d.seen))/60000:null,f=fp(m.sn);
  return`<tr data-zkdev="${esc(m.sn)}"${m.sn===sn?' class="sel"':""}><td><b>${esc(m.name)}</b>${inf.ip?`<div class="subt">${esc(inf.ip)}</div>`:""}</td><td class="code">${esc(m.sn)}</td>
   <td>${d.seen?fdt(d.seen)+(ago>30?' <span class="pill p-bad">Not heard from</span>':""):'<span class="subt">—</span>'}</td><td>${cnt(m.sn)}</td><td>${f==null?'<span class="subt">—</span>':f}</td><td>${d.last?esc(String(d.last).slice(0,16).replace("T"," ")):'<span class="subt">—</span>'}</td><td>${esc(inf.version||"")||'<span class="subt">—</span>'}</td>
   ${adm?`<td class="actions"><button class="btn small" data-act="zk-mname" data-sn="${esc(m.sn)}">Rename</button></td>`:""}</tr>`}).join("")}</tbody></table></div>
 ${mir?`<p class="subt" style="margin:0" id="zk-mirror">Last copied between the machines ${esc(mir.at||"")}: ${mir.added||0} ${mir.added===1?"person":"people"} added, ${mir.fingers||0} fingerprint${mir.fingers===1?"":"s"} copied, ${mir.admins||0} admin right${mir.admins===1?"":"s"}${mir.removed?`, ${mir.removed} removed`:""}.${mir.differ&&mir.differ.length?` Not copied (a different name on each machine): number${mir.differ.length===1?"":"s"} ${mir.differ.map(esc).join(", ")}.`:""}${mir.err?` Problem: ${esc(mir.err)}.`:""}</p>`:`<p class="subt" style="margin:0">The office computer keeps the machines the same: people, admin rights, passwords and fingerprints are copied to the machine that does not have them (over the office network; fingerprints never go to the internet). Nothing is deleted from a machine unless you remove it here.</p>`}
 ${BDV.miss&&LIVE?'<div class="flag" style="margin:0">Run <b>25_bio_machines.sql</b> in the Supabase SQL editor to see each machine\'s own report.</div>':""}
 <div class="chips" role="tablist" id="zk-sns">${M.map(m=>`<button class="chip" role="tab" data-zksn="${esc(m.sn)}" aria-pressed="${m.sn===sn}">${esc(m.name)}<span class="c">${cnt(m.sn)}</span></button>`).join("")}</div>
 <p class="subt" style="margin:0">Below: the machine chosen. Check now, machine information, the clock, restart, clearing punches and enrolment are done on that machine. Removing a number and admin rights are done on every machine.</p></div>`}
/* requests to the machine chosen */
{const _a=zkAdd;zkAdd=function(kind,arg){arg={...(arg||{})};if(zkMulti()&&kind!=="remove"&&kind!=="admin"&&!arg.sn)arg.sn=zkCurSn();
 const r=_a.call(this,kind,arg);
 if(typeof LIVE!=="undefined"&&!LIVE&&arg.sn&&kind==="info"){const c=(DB.bioCmdLocal||[]).slice(-1)[0];if(c&&c.result){c.result.serial=arg.sn;c.result.dev=zkMname(arg.sn);persist();zkLoad(true);render()}}
 return r}}
{const _t=zkReqTxt;zkReqTxt=function(c){const t=_t.apply(this,arguments),a=c.arg||{};return a.sn&&zkMachines().length>1?t+" · "+zkMname(a.sn):t}}
{const _r=zkResTxt;zkResTxt=function(c){const t=_r.apply(this,arguments),r=c.result||{};
 if(Array.isArray(r.machines)&&r.machines.length>1&&(c.kind==="remove"||c.kind==="admin"))return t+" ("+r.machines.map(m=>`${m.name}: ${m.ok?"done":"not done"}`).join(", ")+")";
 if(c.kind==="check"&&Array.isArray(r.machines)&&r.machines.length>1)return r.machines.map(m=>m.err?`${m.name}: not reached`:`${m.name}: ${m.new||0} new`).join(" · ")+(r.mirror&&(r.mirror.added||r.mirror.fingers)?` · copied ${r.mirror.added||0} people, ${r.mirror.fingers||0} fingerprints`:"");
 return t}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-zksn],[data-act='zk-mname']");if(!b||!DB)return;
 if(b.dataset.zksn){UI.zkSn=b.dataset.zksn;return render()}
 if(!isAdmin())return;e.preventDefault();const sn=b.dataset.sn;
 openSheet("Machine name",`<label class="f">Name (where it is, e.g. "DME&T office" or "Ward block")<input name="mn" maxlength="40" value="${esc(zkMname(sn))}" required></label><p class="subt" style="margin:0">Serial number ${esc(sn)}. The name is shown in the app only.</p>`,()=>{
  const v=String(fv("mn")||"").trim().slice(0,40);if(!v){toast("Enter a name");return false}const c={...((DB.settings&&DB.settings.bio)||{})};c.mnames={...(c.mnames||{}),[sn]:v};DB.settings.bio=c;log(`Fingerprint machine ${sn} named "${v}"`,"zk");persist();return true},"Save")});
{const _v=vZk;vZk=function(){bdvLoad();return _v.apply(this,arguments)}}
/* the settings file: this machine's name and the other machines */
const bkmDevsOf=(id,label)=>{const D=(DB.settings&&DB.settings.bio&&DB.settings.bio.devs)||{};return D[String(id)]||(label?D["pc:"+label]:null)||[]};
const bkmKey=id=>{const s=BIO.st;return s&&!s.error?(s.keys||[]).find(x=>String(x.id)===String(id))||{}:{}};
{const _f=bkmFile;bkmFile=function(key,label,c){let o;try{o=_f.apply(this,arguments)}catch(e){o={device_ip:c.ip,device_port:+c.port||4370,device_password:0,app_url:"",app_key:"",bridge_key:key,every_minutes:+c.minutes||5,sync_clock:c.clock!==false,label}}const L=(c&&c.devs||[]).filter(d=>d&&d.ip);
 if(L.length){o.device_ip=L[0].ip;o.device_port=+L[0].port||4370;o.device_name=L[0].name||"";if(L.length>1)o.devices=L.map(d=>({name:d.name||d.ip,ip:d.ip,port:+d.port||4370,password:+d.password||0}));o.sync_machines=true}
 return o}}
{const _s=sheetBkm;sheetBkm=function(id){_s.apply(this,arguments);const f=document.querySelector("#sheetform");if(!f||!f.querySelector('[name="ip"]'))return;
 const L=bkmDevsOf(id,bkmKey(id).label),g=f.querySelector('[name="ip"]').closest(".formgrid3");if(!g)return;
 const row=(i,d)=>`<div class="formgrid3 bkm-dev" data-bkmdev="${i}"><label class="f">Name<input name="dn${i}" maxlength="40" value="${esc(d.name||"")}" placeholder="e.g. Ward block"></label><label class="f">IP address<input name="dip${i}" value="${esc(d.ip||"")}" placeholder="leave empty if none" inputmode="decimal"></label><label class="f">Port<input name="dport${i}" type="number" min="1" max="65535" value="${esc(d.port||4370)}"></label></div>`;
 g.insertAdjacentHTML("beforebegin",`<label class="f">Name of this machine (where it is)<input name="dn0" maxlength="40" value="${esc((L[0]&&L[0].name)||"")}" placeholder="e.g. DME&T office"></label>`);
 g.insertAdjacentHTML("afterend",`<div id="bkm-devs" style="display:grid;gap:8px"><b>Other machines on the same office network</b><span class="subt">The office computer reads each machine and keeps them the same: people, admin rights, passwords and fingerprints are copied to the one that lacks them. On the new machine: Menu → Comm. → Ethernet gives its IP address; the port is usually 4370; set its Comm Key (password) to 0 like the first.</span>${row(1,L[1]||{})}${row(2,L[2]||{})}</div>`)};}
/* read the extra machines when the file is made */
{const _g=bkmAgain;bkmAgain=async function(k,c){const f=document.querySelector("#sheetform"),q=n=>{const x=f&&f.querySelector(`[name="${n}"]`);return x?String(x.value||"").trim():""};
 if(f&&f.querySelector('[name="dn0"]')){const L=[{name:q("dn0"),ip:c.ip,port:c.port}];
  for(const i of [1,2]){const ip=q("dip"+i);if(!ip)continue;if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)){toast("Check the IP address of the other machine, e.g. 192.168.1.202");return}if(L.some(d=>d.ip===ip)){toast("Two machines cannot have the same IP address");return}L.push({name:q("dn"+i),ip,port:+q("dport"+i)||4370})}
  c={...c,devs:L};const s={...((DB.settings&&DB.settings.bio)||{})};s.devs={...(s.devs||{}),[String(k.id)]:L,["pc:"+(k.label||"")]:L};DB.settings.bio=s;persist()}
 const r=await _g.call(this,k,c);
 if(c.devs){if(c.devs.length>1)log(`Attendance: settings file for "${k.label||""}" with ${c.devs.length} machines (${c.devs.map(d=>d.name||d.ip).join(", ")})`,"bio")}
 return r}}
/* the computer's note lists its machines */
{const _n=bioKeyNote;bioKeyNote=function(k){const h=_n.apply(this,arguments),L=bkmDevsOf(k.id,k.label);if(!isAdmin()||L.length<2)return h;
 return h+`<div class="subt bkm-note">Machines: ${L.map(d=>esc((d.name||"Machine")+" "+d.ip)).join(" · ")}</div>`}}
