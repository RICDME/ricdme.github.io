const path=require('path'),fs=require('fs'),os=require('os'),http=require('http'),{execFileSync,spawn}=require('child_process');
/* Two fingerprint machines on one office computer (bridge 1.6, sql/25_bio_machines.sql).
   The real bridge runs against two stand-in machines (a fake "zk" package, one file per IP address) and a stand-in
   app server that runs the real database functions (PGURL). Checks: punches from both machines reach the app; people,
   admin rights, passwords and fingerprints are copied to the machine that lacks them (never removed, never a finger
   replaced, never onto a different person); --test changes nothing; requests go to the machine chosen; removing a
   number and admin rights are done on both; a machine that is off does not stop the other; each machine's report. */
const expect=(ok,what)=>console.log(ok?'ok:':'ERR expected:',what);
const PG=process.env.PGURL;if(!PG){console.log('skipped: set PGURL to a test database loaded with 02_pilot_setup.sql');process.exit(0)}
const sql=(q,p)=>execFileSync('psql',[PG,'-q','-t','-A','-v','ON_ERROR_STOP=1','-v','p='+(p||''),'-f','-'],{encoding:'utf8',input:q+';'}).trim();
const py=['python3','python'].find(c=>{try{execFileSync(c,['--version']);return true}catch(e){return false}});if(!py){console.log('skipped: no python');process.exit(0)}
(async()=>{
 const admin='52222222-2222-2222-2222-222222222222',ed='53333333-3333-3333-3333-333333333333';
 sql(`insert into dme_staff(email,name,role,active,uid) values('bio2-admin@example.org','Test Admin','Admin',true,'${admin}'),('bio2-ed@example.org','Test Editor','Editor',true,'${ed}') on conflict(email) do update set active=true,uid=excluded.uid,role=excluded.role`);
 const as=(e,u)=>`set request.jwt.claims='{"email":"${e}"}';set request.jwt.claim.sub='${u}';`;
 const clean=()=>sql("delete from dme_bio_punch where sn like 'TWO-%';delete from dme_bio_user where sn like 'TWO-%';delete from dme_bio_dev where sn like 'TWO-%';delete from dme_bio_cmd where true;delete from dme_bio_key where label like 'Two%';delete from dme_records where coll='pgts' and id in ('PBY1','PBY2')");
 clean();
 const k=JSON.parse(sql(as('bio2-admin@example.org',admin)+"select dme_bio_key_new('Two PC')"));
 const pg=(id,name,spec,no)=>sql(`insert into dme_records(coll,id,ord,data) values('pgts','${id}',0,:'p'::jsonb)`,JSON.stringify({id,name,spec,program:'FCPS',reg:'Verified',bioNo:no}));
 pg('PBY1','Dr. Zara Madeup','General Cardiology','11');pg('PBY2','Ali Testcase','Cardiac Surgery','12');
 const R=JSON.parse(sql(`select dme_bio_roster('${k.key}')`)).list,nm=no=>R.find(x=>x.u===no).n;
 // stand-in app server
 const srv=http.createServer((req,res)=>{let b='';req.on('data',c=>b+=c);req.on('end',()=>{const q=b?JSON.parse(b):{},P=JSON.stringify(q),J=x=>{res.writeHead(200,{'content-type':'application/json'});res.end(x)};
  const f={dme_bio_roster:`select dme_bio_roster(:'p'::jsonb->>'p_key')`,
   dme_bio_cmd_next:`select dme_bio_cmd_next(:'p'::jsonb->>'p_key',:'p'::jsonb->>'p_ver')`,
   dme_bio_cmd_done:`select dme_bio_cmd_done(:'p'::jsonb->>'p_key',(:'p'::jsonb->>'p_id')::bigint,(:'p'::jsonb->>'p_ok')::boolean,:'p'::jsonb->'p_result')`,
   dme_bio_fp:`select dme_bio_fp(:'p'::jsonb->>'p_key',:'p'::jsonb->>'p_sn',:'p'::jsonb->'p_list')`,
   dme_bio_user_keep:`select dme_bio_user_keep(:'p'::jsonb->>'p_key',:'p'::jsonb->>'p_sn',:'p'::jsonb->'p_uids')`,
   dme_bio_dev_info:`select dme_bio_dev_info(:'p'::jsonb->>'p_key',:'p'::jsonb->>'p_sn',:'p'::jsonb->'p_info')`,
   dme_bio_push:`select dme_bio_push(:'p'::jsonb->>'p_key',:'p'::jsonb->>'p_sn',:'p'::jsonb->'p_rows',:'p'::jsonb->'p_users',:'p'::jsonb->'p_info')`}[req.url.replace('/rest/v1/rpc/','')];
  if(!f){res.writeHead(404);return res.end('{}')}J(sql(f,P))})});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const port=srv.address().port;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dme-bridge2-'));fs.copyFileSync(path.join(__dirname,'..','hosting','dme-bridge.py'),path.join(dir,'dme-bridge.py'));
 fs.mkdirSync(path.join(dir,'fake','zk'),{recursive:true});
 /* a stand-in machine per IP address: users [user_id,name,uid,privilege,password,card], fingerprints [user_id,finger,template] */
 fs.writeFileSync(path.join(dir,'fake','zk','__init__.py'),`import datetime, json, os
D = os.environ["FAKE_DIR"]
class _A:
    def __init__(s, u, t): s.user_id, s.timestamp, s.status, s.punch = u, t, 1, 0
class _U:
    def __init__(s, r): s.user_id, s.name, s.uid, s.privilege, s.password, s.card, s.group_id = r[0], r[1], r[2], r[3], r[4], r[5], ""
class _T:
    def __init__(s, uid, fid, t): s.uid, s.fid, s.valid, s.template = uid, fid, 1, t.encode()
class _C:
    def __init__(s, ip): s.F = os.path.join(D, "m-" + ip + ".json"); s.m = json.load(open(s.F))
    def w(s): json.dump(s.m, open(s.F, "w"))
    def get_serialnumber(s): return s.m["sn"]
    def get_attendance(s): return [_A(r[0], datetime.datetime.strptime(r[1], "%Y-%m-%d %H:%M:%S")) for r in s.m["punches"]]
    user_packet_size = 72
    def get_users(s): return [_U(r) for r in s.m["users"]]
    def disable_device(s): pass
    def enable_device(s): pass
    def _slot(s, uid, user_id):
        for r in s.m["users"]:
            if r[2] == uid and r[0] != user_id: raise Exception("would overwrite another user")
    def set_user(s, uid=None, name="", privilege=0, password="", group_id="", user_id="", card=0):
        s._slot(uid, user_id)
        for r in s.m["users"]:
            if r[0] == user_id: r[1:] = [name, uid, privilege, password, card]; break
        else: s.m["users"].append([user_id, name, uid, privilege, password, card])
        s.w()
    def save_user_template(s, user, fingers=[]):
        s._slot(user.uid, user.user_id)
        for r in s.m["users"]:
            if r[0] == user.user_id: r[1:] = [user.name, user.uid, user.privilege, user.password, user.card]; break
        else: s.m["users"].append([user.user_id, user.name, user.uid, user.privilege, user.password, user.card])
        for f in fingers:
            if f.uid != user.uid: raise Exception("finger for another slot")
            s.m["fp"] = [x for x in s.m["fp"] if not (x[0] == user.user_id and x[1] == f.fid)] + [[user.user_id, f.fid, f.template.decode()]]
        s.m.setdefault("saved", []).append(user.user_id); s.w()
    def read_sizes(s): s.records, s.users, s.fingers, s.users_cap, s.fingers_cap, s.rec_cap = len(s.m["punches"]), len(s.m["users"]), len(s.m["fp"]), 3000, 3000, 100000
    def get_templates(s):
        slot = {r[0]: r[2] for r in s.m["users"]}
        return [_T(slot[x[0]], x[1], x[2]) for x in s.m["fp"] if x[0] in slot]
    def get_firmware_version(s): return "Ver 6.60 TEST"
    def get_device_name(s): return "K50"
    def delete_user(s, uid=0, user_id=""):
        gone = [r[0] for r in s.m["users"] if r[2] == uid]
        s.m["users"] = [r for r in s.m["users"] if r[2] != uid]; s.m["fp"] = [x for x in s.m["fp"] if x[0] not in gone]; s.w()
    def get_time(s): return datetime.datetime.now()
    def set_time(s, t): pass
    def disconnect(s): pass
class ZK:
    def __init__(s, ip, port=4370, timeout=60, password=0, force_udp=False, ommit_ping=False, **k):
        if not os.path.exists(os.path.join(D, "m-" + ip + ".json")): raise Exception("timed out")
        s.ip = ip
    def connect(s): return _C(s.ip)
`);
 fs.writeFileSync(path.join(dir,'fake','zk','user.py'),`class User:
    def __init__(s, uid, name, privilege, password="", group_id="", user_id="", card=0):
        s.uid, s.name, s.privilege, s.password, s.group_id, s.user_id, s.card = uid, name, privilege, password, group_id, user_id, card
`);
 fs.writeFileSync(path.join(dir,'fake','zk','finger.py'),`class Finger:
    def __init__(s, uid, fid, valid, template): s.uid, s.fid, s.valid, s.template = uid, fid, valid, template
`);
 const now=new Date(),d=n=>{const x=new Date(now);x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
 const A=path.join(dir,'m-10.0.0.5.json'),B=path.join(dir,'m-10.0.0.6.json'),M=f=>JSON.parse(fs.readFileSync(f)),W=(f,m)=>fs.writeFileSync(f,JSON.stringify(m));
 W(A,{sn:'TWO-A',users:[['1','ADMIN',1,14,'1234',0],['11',nm('11'),2,0,'',0],['12',nm('12'),3,0,'',0],['13','First Person',4,0,'',0],['50','Old Staff',5,0,'',55]],
  fp:[['1',0,'a1-0'],['11',0,'z-0'],['11',1,'z-1'],['12',3,'ali-3'],['13',0,'p1-0'],['50',0,'old-0']],punches:[['11',d(-1)+' 08:01:00'],['12',d(-1)+' 08:20:00']]});
 W(B,{sn:'TWO-B',users:[['12',nm('12'),1,0,'',0],['13','Another Person',2,0,'',0],['70','NEW CLERK',3,0,'',0]],
  fp:[['12',5,'ali-5'],['13',1,'p2-1'],['70',2,'clerk-2']],punches:[['11',d(-1)+' 08:30:00'],['70',d(-1)+' 09:00:00']]});
 const devs=[{name:'Office',ip:'10.0.0.5',port:4370,password:0},{name:'Ward block',ip:'10.0.0.6',port:4370,password:0}];
 const conf=o=>fs.writeFileSync(path.join(dir,'dme-bridge.json'),JSON.stringify({device_ip:'10.0.0.5',device_port:4370,device_password:0,app_url:`http://127.0.0.1:${port}`,app_key:'sb_publishable_test',bridge_key:k.key,every_minutes:5,sync_clock:true,label:'Two PC',devices:devs,...o}));
 const run=(...a)=>new Promise(res=>{const c=spawn(py,[path.join(dir,'dme-bridge.py'),...a],{env:{...process.env,PYTHONPATH:path.join(dir,'fake'),FAKE_DIR:dir}});let out='';c.stdout.on('data',x=>out+=x);c.stderr.on('data',x=>out+=x);
  const t=setTimeout(()=>c.kill(),60000);c.on('close',()=>{clearTimeout(t);res({stdout:out})})});
 const U=(f,no)=>M(f).users.find(r=>r[0]===no),FP=(f,no)=>M(f).fp.filter(x=>x[0]===no).map(x=>x[1]+':'+x[2]).sort().join(',');
 conf({});
 const a0=JSON.stringify(M(A)),b0=JSON.stringify(M(B));
 let r=await run('--test');
 expect(/Office: machine Office TWO-A/.test(r.stdout)&&/Ward block: machine Ward block TWO-B/.test(r.stdout),'--test looks at both machines: '+r.stdout.split('\n').filter(x=>/machine /.test(x)).join(' | '));
 expect(/to copy onto Ward block: number 1 \(add/.test(r.stdout)&&/to copy onto Office: number 70 \(add/.test(r.stdout),'--test lists what would be copied');
 expect(JSON.stringify(M(A))===a0&&JSON.stringify(M(B))===b0&&+sql("select count(*) from dme_bio_punch where sn like 'TWO-%'")===0,'--test changes nothing');
 r=await run('--once');
 expect(+sql("select count(*) from dme_bio_punch where sn='TWO-A'")===2&&+sql("select count(*) from dme_bio_punch where sn='TWO-B'")===2,'punches from both machines reach the app');
 expect(/machines kept in step/.test(r.stdout),'the bridge window says the machines were kept in step: '+(r.stdout.split('\n').find(x=>/kept in step/.test(x))||''));
 const b1=U(B,'1');expect(b1&&b1[1]==='ADMIN'&&b1[3]===14&&b1[4]==='1234'&&FP(B,'1')==='0:a1-0','the admin is on the second machine with the same password, admin rights and fingerprint');
 expect(FP(B,'11')==='0:z-0,1:z-1'&&U(B,'11')[1]===nm('11'),'a PGT on the first machine: on the second with both fingers and the name from the app');
 expect(FP(A,'12')==='3:ali-3,5:ali-5'&&FP(B,'12')==='3:ali-3,5:ali-5','a finger enrolled on each machine: both machines have both, none replaced');
 expect(U(A,'70')&&U(A,'70')[1]==='NEW CLERK'&&FP(A,'70')==='2:clerk-2','someone enrolled on the second machine only: copied to the first');
 expect(U(B,'50')&&U(B,'50')[5]===55&&FP(B,'50')==='0:old-0','someone not in the app: copied too (with the card)');
 expect(FP(A,'13')==='0:p1-0'&&FP(B,'13')==='1:p2-1'&&U(B,'13')[1]==='Another Person','the same number with a different name on each machine: fingers not mixed');
 expect(/numbers 13 have a different name/.test(r.stdout),'the window says which numbers differ');
 const uidsB=M(B).users.map(x=>x[2]);expect(new Set(uidsB).size===uidsB.length,'new people on a machine get free slots');
 const dv=JSON.parse(sql(as('bio2-ed@example.org',ed)+'select dme_bio_devs()')).list.filter(x=>x.sn.startsWith('TWO-'));
 expect(dv.length===2&&dv.find(x=>x.sn==='TWO-B').info.dev==='Ward block'&&dv.find(x=>x.sn==='TWO-A').info.dev==='Office'&&dv.every(x=>x.pc==='Two PC'&&x.info.devs===2),'the app has each machine\'s own report (25_bio_machines.sql)');
 expect(JSON.parse(sql('select dme_bio_devs()')).error==='not_staff'&&JSON.parse(sql("select dme_bio_dev_info('wrong','X','{}'::jsonb)")).error==='bad_key','machine reports: only with a bridge key; read only by staff');
 const fpB=JSON.parse(sql(as('bio2-ed@example.org',ed)+'select dme_bio_fp_get()')).list.filter(x=>x.sn==='TWO-B');
 const a1=JSON.stringify(M(A)),b1s=JSON.stringify(M(B));
 r=await run('--once');
 expect(!/kept in step/.test(r.stdout)&&JSON.stringify(M(A))===a1&&JSON.stringify(M(B))===b1s,'next round: nothing more to copy, nothing changed');
 const fpB2=JSON.parse(sql(as('bio2-ed@example.org',ed)+'select dme_bio_fp_get()')).list.filter(x=>x.sn==='TWO-B');
 expect(fpB2.find(x=>x.u==='11')&&fpB2.find(x=>x.u==='11').f===2,'the app sees the fingers on the second machine');
 // requests go to the machine chosen
 const cmd=(e,u,kd,a)=>JSON.parse(sql(as(e,u)+`select dme_bio_cmd_add('${kd}',:'p'::jsonb)`,JSON.stringify(a||{})));
 const list=()=>JSON.parse(sql(as('bio2-ed@example.org',ed)+'select dme_bio_cmd_list()')).list;
 cmd('bio2-ed@example.org',ed,'info',{sn:'TWO-B'});r=await run('--requests');
 let L=list().find(x=>x.kind==='info');expect(L.status==='done'&&L.result.serial==='TWO-B'&&L.result.dev==='Ward block','machine information from the machine chosen (the second)');
 sql('delete from dme_bio_cmd where true');cmd('bio2-ed@example.org',ed,'info',{sn:'NOPE'});r=await run('--requests');
 L=list().find(x=>x.kind==='info');expect(L.status!=='done'&&/not in this office computer/.test(JSON.stringify(L.result)),'a machine this computer does not serve: said plainly');
 sql('delete from dme_bio_cmd where true');cmd('bio2-admin@example.org',admin,'admin',{no:'70',on:true});r=await run('--requests');
 expect(U(A,'70')[3]===14&&U(B,'70')[3]===14,'admin rights given on both machines');
 sql('delete from dme_bio_cmd where true');cmd('bio2-admin@example.org',admin,'admin',{no:'1',on:false});r=await run('--requests');
 expect(U(A,'1')[3]===0&&U(B,'1')[3]===0,'admin rights taken away on both machines');
 r=await run('--once');expect(U(A,'1')[3]===0&&U(B,'1')[3]===0,'and not given back by the copying');
 sql('delete from dme_bio_cmd where true');cmd('bio2-admin@example.org',admin,'remove',{no:'11'});r=await run('--requests');
 L=list().find(x=>x.kind==='remove');expect(L.status!=='done'&&U(A,'11')&&U(B,'11'),'a number given to a PGT in the app: not removed from either machine');
 sql('delete from dme_bio_cmd where true');cmd('bio2-admin@example.org',admin,'remove',{no:'50'});r=await run('--requests');
 expect(!U(A,'50')&&!U(B,'50'),'remove: taken off both machines');
 const m=M(A);m.users.push(['50','Old Staff',9,0,'',55]);m.fp.push(['50',0,'old-0']);W(A,m);  // as if one machine was off when it was removed
 r=await run('--once');expect(!U(A,'50')&&!U(B,'50'),'a removed number is never copied back; it is taken off a machine that still had it');
 // one machine off: the other still works
 const mb=M(B);mb.punches.push(['12',d(0)+' 08:10:00']);W(B,mb);fs.renameSync(A,A+'.off');
 r=await run('--once');
 expect(/Office: problem: could not connect/.test(r.stdout)&&+sql("select count(*) from dme_bio_punch where sn='TWO-B'")===3,'the first machine off: the second still sends its punches; the window says which machine is off');
 fs.renameSync(A+'.off',A);
 // a single machine as before (the settings file of bridge 1.5)
 conf({devices:[]});r=await run('--once');expect(!/problem/.test(r.stdout)&&!/kept in step/.test(r.stdout)&&!/^.*Office:/m.test(r.stdout),'a settings file with one machine works as before');
 clean();sql("delete from dme_staff where email like 'bio2-%@example.org'");
 srv.close();fs.rmSync(dir,{recursive:true,force:true})})();
