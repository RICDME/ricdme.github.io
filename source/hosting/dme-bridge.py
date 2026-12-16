#!/usr/bin/env python3
"""DME&T Office: biometric bridge.

Reads punches from the ZKTeco attendance machine on the office network and sends them
to the DME&T Office app every few minutes. Runs on one office computer that is always on
and on the same network as the machine.

Fingerprints stay on the machines and on the office network. Only "machine number + date and time" is sent, and
(bridge 1.5) how many fingers each machine number has, so the app can show who still needs to enrol.

Bridge 1.6: one office computer can serve several machines of the same model on its network ("devices" in
dme-bridge.json, made by the app). It reads each machine, and keeps them in step: a person, their admin rights,
password, card and fingerprints on one machine are copied to the others, directly over the office network
(never through the internet). It never deletes anyone and never replaces a fingerprint a machine already has.
"Remove" and "admin rights" asked from the app are done on every machine, so the machines stay the same.
It also puts each PGT's machine number and name (with a short specialty tag) on the machine,
so staff only have to register the fingerprints there. It never deletes anyone from the
machine and never touches fingerprints, admins, or numbers the app does not list.

First time:
    1. Install Python 3 (python.org; tick "Add Python to PATH").
    2. In a Command Prompt:   py -m pip install pyzk
    3. In this folder:        py dme-bridge.py --setup
       (or use the settings file from the app: Fingerprint machine -> Office computer -> Settings file)
    4. Check:                 py dme-bridge.py --test
    5. Run it:                double-click dme-bridge-start.bat (put a shortcut to it in the Startup folder)

Options:
    --setup   enter or change the settings (saved in dme-bridge.json next to this file)
    --test    connect to the machine and the app, and say what it finds; sends nothing
    --once    send new punches once, then stop
    --requests  carry out the requests waiting in the app once, then stop
    (none)    keep running: send new punches every few minutes

How often (bridge 1.4; can be changed in dme-bridge.json):
    every 15 seconds   asks the app for requests made on the Fingerprint machine page ("Check now", restart...).
                       This does not touch the machine.
    every 60 seconds   asks the machine only how many punches and people it holds (a very small request);
                       the full list is read only when that number has changed.
    every 5 minutes    a full round anyway (names from the app, the clock).
    Bridge 1.5: the list of fingerprints is read only when the machine's number of fingerprints has changed
    (or once a day), and only the number of fingers per machine number goes to the app.
"""
import datetime, json, os, sys, time, urllib.request, urllib.error, ssl, socket, traceback

VERSION = "1.6"
HERE = os.path.dirname(os.path.abspath(__file__))
CONF = os.path.join(HERE, "dme-bridge.json")
STATE = os.path.join(HERE, "dme-bridge-state.json")
LOG = os.path.join(HERE, "dme-bridge.log")
DEFAULTS = {"device_ip": "", "device_port": 4370, "device_password": 0, "app_url": "", "app_key": "",
            "bridge_key": "", "every_minutes": 5, "sync_clock": True, "sync_names": True, "label": socket.gethostname(),
            "ask_seconds": 15, "quick_seconds": 60, "devices": [], "sync_machines": True}


# ---------- bridge 1.6: several machines ----------
def devices(cfg):
    """The machines this computer serves: "devices" [{name, ip, port, password}], else the single device_ip."""
    out = []
    for d in cfg.get("devices") or []:
        if isinstance(d, dict) and str(d.get("ip", "")).strip():
            ip = str(d["ip"]).strip()
            out.append({"name": str(d.get("name") or "").strip() or ip, "ip": ip, "port": int(d.get("port") or 4370),
                        "password": int(d.get("password") or 0)})
    if not out and str(cfg.get("device_ip", "")).strip():
        ip = str(cfg["device_ip"]).strip()
        out.append({"name": str(cfg.get("device_name") or "").strip() or ip, "ip": ip, "port": int(cfg.get("device_port") or 4370),
                    "password": int(cfg.get("device_password") or 0)})
    return out


def dev_cfg(cfg, d):
    c = dict(cfg)
    c.update(device_ip=d["ip"], device_port=d["port"], device_password=d["password"], device_name=d["name"])
    return c


ROOT = {}


def dev_state(root, i, d):
    """The first machine keeps its state at the top (as bridge 1.5 did); the others under "devs" by IP address."""
    if i == 0:
        return root
    return root.setdefault("devs", {}).setdefault(d["ip"], {})


def save_state():
    save(STATE, ROOT)


def ready(cfg):
    return bool(devices(cfg)) and all(cfg.get(k) for k in ("app_url", "app_key", "bridge_key"))


CUR = {"dev": ""}  # with several machines, log lines say which one


def log(msg):
    line = f"{datetime.datetime.now():%Y-%m-%d %H:%M:%S}  {(CUR['dev'] + ': ') if CUR['dev'] else ''}{msg}"
    print(line, flush=True)
    try:
        if os.path.exists(LOG) and os.path.getsize(LOG) > 1_000_000:
            os.replace(LOG, LOG + ".old")
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except OSError:
        pass


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return {**default, **json.load(f)}
    except (OSError, ValueError):
        return dict(default)


def save(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    os.replace(tmp, path)


# ---------- the app (Supabase) ----------
KEY_MSG = ("the app did not accept the bridge key: this settings file is no longer in use. In the app open "
           "Fingerprint machine -> Office computer -> Settings file -> Download the settings file again, put the new "
           "dme-bridge.json in this folder (replace the old one) and start the bridge again")


def rpc(cfg, name, body):
    url = cfg["app_url"].rstrip("/") + "/rest/v1/rpc/" + name
    key = cfg["app_key"]
    headers = {"apikey": key, "Content-Type": "application/json"}
    if key.startswith("eyJ"):  # older keys are also sent as a token
        headers["Authorization"] = "Bearer " + key
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60, context=ssl.create_default_context()) as r:
            return json.loads(r.read().decode("utf-8") or "null")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"the app answered {e.code}: {e.read().decode('utf-8', 'replace')[:300]}")
    except urllib.error.URLError as e:
        raise RuntimeError(f"could not reach the app ({e.reason}); check the internet connection")


def send(cfg, sn, rows, users=None, info=None):
    added = 0
    for i in range(0, max(len(rows), 1), 2000):
        part = rows[i:i + 2000]
        if not part and users is None and info is None:
            break
        res = rpc(cfg, "dme_bio_push", {"p_key": cfg["bridge_key"], "p_sn": sn, "p_rows": part,
                                        "p_users": users if i == 0 else None, "p_info": info if i == 0 else None})
        if not isinstance(res, dict) or res.get("error"):
            err = (res or {}).get("error") if isinstance(res, dict) else res
            if err == "bad_key":
                raise RuntimeError(KEY_MSG)
            raise RuntimeError(f"the app refused the punches: {err}")
        added += int(res.get("added") or 0)
    return added


# ---------- the machine ----------
def machine(cfg):
    try:
        from zk import ZK  # pip install pyzk
    except ImportError:
        raise RuntimeError("the pyzk package is missing: run   py -m pip install pyzk")
    try:
        zk = ZK(cfg["device_ip"], port=int(cfg["device_port"]), timeout=20, password=int(cfg["device_password"] or 0), ommit_ping=True)
        return zk.connect()
    except Exception as e:
        raise RuntimeError(f"could not connect to the machine at {cfg['device_ip']}:{cfg['device_port']} ({e}). "
                           "Check that it is switched on, its network cable, and its IP address (Menu -> Comm. -> Ethernet)")


def name_limit(conn):
    # older machines keep 8 letters of a name, newer ones 24
    return 8 if getattr(conn, "user_packet_size", 72) == 28 else 24


def plan_names(raw_users, roster, limit):
    """What to change on the machine: [(uid, user_id, name, existing_user_or_None)]"""
    by = {str(u.user_id).strip(): u for u in raw_users}
    next_uid = max([int(u.uid) for u in raw_users] or [0])
    out = []
    for r in roster:
        uid_s = str(r.get("u", "")).strip()
        name = "".join(ch for ch in str(r.get("n", "")) if 32 <= ord(ch) < 127).strip()[:limit]
        if not uid_s.isdigit() or not name:
            continue
        u = by.get(uid_s)
        if u is None:
            next_uid += 1
            out.append((next_uid, uid_s, name, None))
        elif (u.name or "").strip() != name:
            out.append((u.uid, uid_s, name, u))
    return out


def write_names(conn, changes):
    """Writes each person on their own, so one the machine refuses does not stop the others.
    Returns (number written, [(user_id, reason)] refused)."""
    if not changes:
        return 0, []
    done, failed = 0, []
    conn.disable_device()
    try:
        for uid, uid_s, name, u in changes:
            try:
                if u is not None:  # keep everything else exactly as it is: rights, password, card, fingerprints
                    conn.set_user(uid=u.uid, name=name, privilege=u.privilege, password=u.password or "",
                                  group_id=u.group_id or "", user_id=u.user_id, card=u.card or 0)
                else:
                    conn.set_user(uid=uid, name=name, privilege=0, password="", group_id="", user_id=uid_s, card=0)
                done += 1
            except Exception as e:
                failed.append((uid_s, str(e)[:120] or e.__class__.__name__))
    finally:
        try:
            conn.enable_device()
        except Exception:
            pass
    return done, failed


def check_names(conn, plan, roster, limit, failed):
    """Reads the machine's list again after writing, so only names the machine really kept are counted.
    Returns (users now or None, [changes still needed], [numbers the machine accepted but did not keep])."""
    try:
        now = conn.get_users() or []
    except Exception:
        return None, None, []
    left = plan_names(now, roster, limit)
    bad = {u for u, _ in failed}
    ids = {c[1] for c in left}
    return now, left, [c[1] for c in plan if c[1] in ids and c[1] not in bad]


def add_by_template(conn, changes):
    """Second way to add a new person (no fingerprints yet), for machines that answer the first way but do not keep it.
    Never used for people already on the machine, so their fingerprints are never touched."""
    try:
        from zk.user import User
    except Exception:
        return 0
    done = 0
    conn.disable_device()
    try:
        for uid, uid_s, name, u in changes:
            if u is not None:
                continue
            try:
                conn.save_user_template(User(uid, name, 0, "", "", uid_s, 0), [])
                done += 1
            except Exception as e:
                log(f"machine: second way to add number {uid_s} failed: {str(e)[:120]}")
    finally:
        try:
            conn.enable_device()
        except Exception:
            pass
    return done


# ---------- bridge 1.6: keep several machines in step ----------
def _fingers(conn, users):
    """{machine number: {finger index: template}} from the machine's fingerprint list."""
    slot = {getattr(u, "uid", None): str(u.user_id).strip() for u in users}
    out = {}
    for t in conn.get_templates() or []:
        if getattr(t, "valid", 1) in (0, False):
            continue
        no = slot.get(getattr(t, "uid", None))
        if no is not None:
            out.setdefault(no, {})[int(getattr(t, "fid", 0) or 0)] = t
    return out


def _finger(uid, t):
    try:
        from zk.finger import Finger
        return Finger(uid, int(t.fid), int(getattr(t, "valid", 1) or 1), t.template)
    except Exception:  # an older pyzk: keep the machine's own object, with the new slot
        try:
            t.uid = uid
        except Exception:
            pass
        return t


def plan_mirror(data, removed=(), unadmin=()):
    """data: [{"name", "users": {no: user}, "fp": {no: {fid: template}}}] for each machine.
    What each machine lacks, as [(machine index, kind, no, source index, [(finger, from machine), ...])]; kind is
    "add" (the person is not on it), "fingers" (fingers it lacks), "admin" (admin on another machine),
    "differ" (another machine has a different name on this number: nothing copied), and for numbers taken off
    or made non-admin in the app, "remove" / "unadmin". Never replaces a finger a machine already has, and
    fingers come only from a machine where the number has the same name (one person's fingers never go onto another)."""
    nos = []
    for m in data:
        for no in m["users"]:
            if no not in nos:
                nos.append(no)
    nm = lambda i, no: (data[i]["users"][no].name or "").strip().lower()
    out = []
    for j, m in enumerate(data):
        for no in nos:
            have = [i for i, x in enumerate(data) if no in x["users"]]
            src = max(have, key=lambda i: (len(data[i]["fp"].get(no, {})), -i))
            top = max(int(data[i]["users"][no].privilege or 0) for i in have)
            if no in removed:  # taken off in the app: finish taking it off, never copy it back
                if no in m["users"]:
                    out.append((j, "remove", no, src, []))
                continue
            others = [i for i in have if i != j]
            if no not in m["users"]:
                donors = [i for i in others if nm(i, no) == nm(src, no)]
                mine, own = {}, nm(src, no)
            else:
                mine, own = m["fp"].get(no, {}), nm(j, no)
                donors = [i for i in others if nm(i, no) == own]
                if not mine and not any(data[i]["fp"].get(no) for i in donors) and others:
                    best = max(others, key=lambda i: (len(data[i]["fp"].get(no, {})), -i))
                    donors = [i for i in others if nm(i, no) == nm(best, no)]  # none here yet: from the machine that has them
            take = {}
            for i in donors:
                for fid in data[i]["fp"].get(no, {}):
                    if fid not in mine:
                        take.setdefault(fid, i)
            fl = sorted(take.items())
            if no not in m["users"]:
                out.append((j, "add", no, src, fl))
                continue
            if fl:
                out.append((j, "fingers", no, src, fl))
            if any(i not in donors and data[i]["fp"].get(no) and nm(i, no) != own for i in others):
                out.append((j, "differ", no, src, []))
            if no in unadmin:
                if int(m["users"][no].privilege or 0) >= 14:
                    out.append((j, "unadmin", no, src, []))
            elif top >= 14 and int(m["users"][no].privilege or 0) < 14:
                out.append((j, "admin", no, src, []))
    return out


def mirror(cfg, devs, test=False):
    """Copies people, admin rights, passwords, cards and fingerprints between the machines (office network only).
    Returns {"added", "fingers", "admins", "err"} or None when there is only one machine."""
    if len(devs) < 2 or not cfg.get("sync_machines", True):
        return None
    try:
        from zk.user import User
    except Exception:
        User = None
    conns, data = [], []
    res = {"added": 0, "fingers": 0, "admins": 0, "removed": 0, "differ": [], "err": None,
           "at": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"), "machines": [d["name"] for d in devs]}
    removed = set((ROOT.get("removed") or {}).keys())
    unadmin = set((ROOT.get("unadmin") or {}).keys())
    if removed:  # a number given to someone in the app again is no longer "removed"
        try:
            ro = rpc(cfg, "dme_bio_roster", {"p_key": cfg["bridge_key"]})
            if isinstance(ro, dict) and isinstance(ro.get("list"), list):
                back = {str(r.get("u", "")).strip() for r in ro["list"]} & removed
                for no in back:
                    ROOT["removed"].pop(no, None)
                removed -= back
            else:
                removed = set()  # roster not known: do nothing about removals this time
        except Exception:
            removed = set()
    try:
        for d in devs:
            c = machine(dev_cfg(cfg, d))
            conns.append(c)
            users = c.get_users() or []
            data.append({"name": d["name"], "users": {str(u.user_id).strip(): u for u in users}, "fp": _fingers(c, users),
                         "next": max([int(u.uid) for u in users] or [0])})
        plan = plan_mirror(data, removed, unadmin)
        if test:
            for j, kind, no, src, fids in plan:
                log(f"to copy onto {devs[j]['name']}: number {no} ({kind}{', fingers ' + ','.join(str(f) for f, _ in fids) if fids else ''}) (nothing is changed by --test)")
            return {"plan": len(plan)}
        for j, m in enumerate(data):
            todo = [p for p in plan if p[0] == j]
            if not todo:
                continue
            c = conns[j]
            c.disable_device()
            try:
                for _, kind, no, src, fids in todo:
                    su = data[src]["users"][no]
                    top = 0 if no in unadmin else max(int(x["users"][no].privilege or 0) for x in data if no in x["users"])
                    try:
                        if kind == "differ":
                            if no not in res["differ"]:
                                res["differ"].append(no)
                            continue
                        if kind == "remove":
                            c.delete_user(uid=m["users"][no].uid)
                            res["removed"] += 1
                            continue
                        if kind == "unadmin":
                            admins = [x for x in m["users"].values() if int(x.privilege or 0) >= 14]
                            if len(admins) <= 1:
                                continue
                            u = m["users"][no]
                            c.set_user(uid=u.uid, name=u.name or "", privilege=0, password=u.password or "",
                                       group_id=u.group_id or "", user_id=u.user_id, card=u.card or 0)
                            u.privilege = 0
                            continue
                        if kind == "admin":
                            u = m["users"][no]
                            c.set_user(uid=u.uid, name=u.name or "", privilege=14, password=u.password or "",
                                       group_id=u.group_id or "", user_id=u.user_id, card=u.card or 0)
                            res["admins"] += 1
                            continue
                        if kind == "add":
                            m["next"] += 1
                            uid = m["next"]
                            nu = (User(uid, su.name or "", top, su.password or "", su.group_id or "", su.user_id, su.card or 0)
                                  if User else None)
                            fl = [_finger(uid, data[i]["fp"][no][fid]) for fid, i in fids]
                            if nu is None:
                                c.set_user(uid=uid, name=su.name or "", privilege=top, password=su.password or "", group_id="", user_id=su.user_id, card=su.card or 0)
                            else:
                                c.save_user_template(nu, fl)
                            res["added"] += 1
                            res["fingers"] += len(fl)
                            if top >= 14:
                                res["admins"] += 1
                            continue
                        # fingers it lacks: the person's full set goes back with the new ones added, nothing replaced
                        u = m["users"][no]
                        have = m["fp"].get(no, {})
                        fl = [_finger(u.uid, t) for t in have.values()] + [_finger(u.uid, data[i]["fp"][no][fid]) for fid, i in fids]
                        pv = 14 if (top >= 14 and no not in unadmin) else int(u.privilege or 0)
                        nu = User(u.uid, u.name or "", pv, u.password or "", u.group_id or "", u.user_id, u.card or 0) if User else u
                        c.save_user_template(nu, fl)
                        res["fingers"] += len(fids)
                    except Exception as e:
                        res["err"] = f"{devs[j]['name']} number {no}: {str(e)[:100] or e.__class__.__name__}"
                        log(f"could not copy number {no} onto {devs[j]['name']}: {str(e)[:150]}")
            finally:
                try:
                    c.enable_device()
                except Exception:
                    pass
        if res["added"] or res["fingers"] or res["admins"] or res["removed"]:
            log(f"machines kept in step: {res['added']} people added, {res['fingers']} fingerprints copied, {res['admins']} admin rights"
                + (f", {res['removed']} removed" if res["removed"] else ""))
        if res["differ"]:
            log(f"not copied: numbers {', '.join(res['differ'][:10])} have a different name on another machine (check them in the app)")
        res["differ"] = res["differ"][:20]
    except Exception as e:
        res["err"] = str(e)[:150] or e.__class__.__name__
        log(f"could not keep the machines in step: {res['err']}")
    finally:
        for c in conns:
            try:
                c.disconnect()
            except Exception:
                pass
    return res


def punch_rows(records, since):
    out = []
    for a in records:
        t = a.timestamp
        if since and t < since:
            continue
        out.append({"u": str(a.user_id).strip(), "t": t.strftime("%Y-%m-%d %H:%M:%S"), "s": int(a.status or 0), "v": int(a.punch or 0)})
    return out


def cycle(cfg, state, test=False):
    conn = machine(cfg)
    try:
        try:
            sn = (conn.get_serialnumber() or "").strip()
        except Exception:
            sn = ""
        if sn:
            state["sn"] = sn
        recs = conn.get_attendance() or []
        users = None
        today = datetime.date.today().isoformat()
        try:
            raw_users = conn.get_users() or []
        except Exception:
            raw_users = None
        # names from the app onto the machine (only if the machine's list was read, so nothing is overwritten by guess)
        named, plan, failed, nameerr, roster_n, pending, notkept = None, [], [], None, None, 0, []
        if not cfg.get("sync_names", True):
            nameerr = "switched off in the bridge settings (sync_names)"
        elif raw_users is None:
            nameerr = "the machine did not give its list of people"
        else:
            try:
                ro = rpc(cfg, "dme_bio_roster", {"p_key": cfg["bridge_key"]})
                if isinstance(ro, dict) and ro.get("error") == "bad_key":
                    raise RuntimeError(KEY_MSG)
                if isinstance(ro, dict) and isinstance(ro.get("list"), list):
                    roster_n = len(ro["list"])
                    limit = name_limit(conn)
                    plan = plan_names(raw_users, ro["list"], limit)
                    pending = len(plan)
                    if plan and not test:
                        wrote, failed = write_names(conn, plan)
                        now, left, notkept = check_names(conn, plan, ro["list"], limit, failed)
                        if notkept and any(c[3] is None for c in plan if c[1] in notkept):
                            if add_by_template(conn, [c for c in plan if c[1] in notkept]):
                                now, left, notkept = check_names(conn, plan, ro["list"], limit, failed)
                        if now is None:  # could not read the list again: trust what the machine answered
                            named, pending = wrote, len(plan) - wrote
                        else:
                            raw_users = now  # the app sees the machine's list as it is now
                            ids = {c[1] for c in left}
                            named, pending = sum(1 for c in plan if c[1] not in ids), len(left)
                        if named:
                            ok = [c for c in plan if c[1] not in {c2[1] for c2 in (left or [])}] if now is not None else plan
                            log(f"machine: {sum(1 for c in ok if c[3] is None)} added, {sum(1 for c in ok if c[3] is not None)} names corrected")
                        for uid_s, why in failed:
                            log(f"machine refused number {uid_s}: {why}")
                        if notkept:
                            log(f"machine answered but did not keep number{'s' if len(notkept) > 1 else ''} {', '.join(notkept)}")
                else:
                    nameerr = f"the app did not give the list of names ({str(ro)[:120]})"
            except Exception as e:
                if "did not accept" in str(e):
                    raise
                nameerr = str(e)[:200] or e.__class__.__name__
            if nameerr and state.get("names_warned") != today:
                log(f"names not sent to the machine: {nameerr}")
                state["names_warned"] = today
        # the machine's list goes to the app every round, so the app always shows what is on the machine now
        if raw_users is not None:
            users = [{"u": str(u.user_id).strip(), "n": (u.name or "").strip()} for u in raw_users]
        # bridge 1.5: how many fingers each number has, read only when the machine's fingerprint count changed (or daily)
        fps, fp_n = None, None
        try:
            conn.read_sizes()
            fp_n = int(getattr(conn, "fingers", 0) or 0)
        except Exception:
            fp_n = None
        if raw_users is not None and not test and (fp_n is None or fp_n != state.get("fp_n") or state.get("fp_day") != today):
            try:
                tm = conn.get_templates() or []
                slot = {}
                for u in raw_users:
                    slot[getattr(u, "uid", None)] = str(u.user_id).strip()
                cnt = {}
                for t in tm:
                    if getattr(t, "valid", 1) in (0, False):
                        continue
                    no = slot.get(getattr(t, "uid", None))
                    if no:
                        cnt[no] = cnt.get(no, 0) + 1
                fps = [{"u": str(u.user_id).strip(), "f": cnt.get(str(u.user_id).strip(), 0)} for u in raw_users]
            except Exception as e:
                if state.get("fp_warned") != today:
                    log(f"could not read the list of fingerprints: {str(e)[:150] or e.__class__.__name__}")
                    state["fp_warned"] = today
        # the machine's clock: put it right once a day if it is more than 2 minutes out
        drift = None
        try:
            mt = conn.get_time()
            drift = int((mt - datetime.datetime.now()).total_seconds())
            if cfg.get("sync_clock") and not test and abs(drift) > 120 and state.get("clock_set") != today:
                conn.set_time(datetime.datetime.now())
                state["clock_set"] = today
                log(f"machine clock was {drift} seconds out; set to this computer's time")
        except Exception:
            pass
    finally:
        try:
            conn.disconnect()
        except Exception:
            pass
    # send what is new, with a day's overlap (the app ignores punches it already has)
    since = None
    if state.get("last"):
        since = datetime.datetime.strptime(state["last"], "%Y-%m-%d %H:%M:%S") - datetime.timedelta(days=1)
    rows = punch_rows(recs, since)
    if test:
        log(f"machine {cfg.get('device_name') or ''} {sn or '(no serial no.)'}: {len(recs)} punches stored, {len(users or [])} people enrolled, clock {drift if drift is not None else '?'} s out")
        log(f"names from the app: {sum(1 for c in plan if c[3] is None)} to add, {sum(1 for c in plan if c[3] is not None)} to correct (nothing is changed by --test)")
        res = rpc(cfg, "dme_bio_push", {"p_key": cfg["bridge_key"], "p_sn": sn, "p_rows": [], "p_info": {"test": True}})
        if isinstance(res, dict) and res.get("ok"):
            log("the app accepted the bridge key: everything is ready")
        else:
            log(f"the app did not accept the bridge key: {res}")
        return
    info = {"version": VERSION, "pc": cfg.get("label"), "ip": cfg["device_ip"], "dev": cfg.get("device_name") or "", "sn": sn,
            "devs": len(devices(cfg)), "mirror": ROOT.get("mirror_info"), "stored": len(recs), "people": len(raw_users) if raw_users is not None else None,
            "drift": drift, "named": named, "namelen": name_limit(conn), "pending": pending, "notkept": notkept[:20],
            "roster": roster_n, "nameerr": nameerr, "refused": [[u, w[:80]] for u, w in failed[:10]],
            "fingers": fp_n}
    added = send(cfg, sn, rows, users, info)
    if sn:  # this machine's own report, so the app shows every machine (needs 25_bio_machines.sql; until then ignored)
        try:
            rpc(cfg, "dme_bio_dev_info", {"p_key": cfg["bridge_key"], "p_sn": sn, "p_info": info})
        except Exception:
            pass
    if users is not None:  # the app forgets numbers no longer on the machine (needs 20_bio_machine_requests.sql)
        try:
            rpc(cfg, "dme_bio_user_keep", {"p_key": cfg["bridge_key"], "p_sn": sn, "p_uids": [u["u"] for u in users]})
        except Exception:
            pass
    if fps is not None:  # needs 22_bio_fingerprints.sql; until then the app simply does not show it
        try:
            r = rpc(cfg, "dme_bio_fp", {"p_key": cfg["bridge_key"], "p_sn": sn, "p_list": fps})
            if isinstance(r, dict) and r.get("ok"):
                state["fp_n"], state["fp_day"] = fp_n, today
                log(f"fingerprints: {sum(1 for x in fps if x['f'])} of {len(fps)} numbers have one")
        except Exception:
            pass
    state["q"] = [len(recs), len(raw_users) if raw_users is not None else None, fp_n]
    if recs:
        state["last"] = max(a.timestamp for a in recs).strftime("%Y-%m-%d %H:%M:%S")
    if users is not None:
        state["users_sent"] = today
    save_state()
    log(f"sent {len(rows)} punches ({added} new)" if rows else "no new punches")
    return {"punches": len(rows), "new": added, "stored": len(recs), "people": info["people"], "pending": pending,
            "notkept": notkept[:20], "refused": info["refused"], "nameerr": nameerr}


# ---------- bridge 1.4: a light look at the machine, and requests from the app ----------
def quick_changed(cfg, state):
    """Asks the machine only how many punches and people it holds. True when that changed since the last round."""
    conn = machine(cfg)
    try:
        conn.read_sizes()
        now = [int(getattr(conn, "records", 0) or 0), int(getattr(conn, "users", 0) or 0), int(getattr(conn, "fingers", 0) or 0)]
    finally:
        try:
            conn.disconnect()
        except Exception:
            pass
    before = (state.get("q") or []) + [None, None, None]
    return now[0] != before[0] or (before[1] is not None and now[1] != before[1]) or (before[2] is not None and now[2] != before[2])


def find_user(conn, no):
    for u in conn.get_users() or []:
        if str(u.user_id).strip() == str(no).strip():
            return u
    return None


def on_roster(cfg, no):
    ro = rpc(cfg, "dme_bio_roster", {"p_key": cfg["bridge_key"]})
    return isinstance(ro, dict) and any(str(r.get("u", "")).strip() == str(no).strip() for r in ro.get("list") or [])


def run_request(cfg, state, c):
    """Carries out one request from the app. Returns (ok, result)."""
    kind, arg = c.get("kind"), c.get("arg") or {}
    no = str(arg.get("no", "")).strip()
    if kind == "check":
        return True, cycle(cfg, state)
    conn = machine(cfg)
    try:
        if kind == "info":
            conn.read_sizes()
            out = {"users": conn.users, "users_cap": conn.users_cap, "fingers": conn.fingers, "fingers_cap": conn.fingers_cap,
                   "records": conn.records, "rec_cap": conn.rec_cap, "faces": getattr(conn, "faces", 0), "namelen": name_limit(conn)}
            for k, f in (("serial", "get_serialnumber"), ("firmware", "get_firmware_version"), ("platform", "get_platform"),
                         ("name", "get_device_name"), ("mac", "get_mac")):
                try:
                    out[k] = str(getattr(conn, f)() or "").strip()
                except Exception:
                    pass
            try:
                t = conn.get_time()
                out["clock"] = t.strftime("%Y-%m-%d %H:%M:%S")
                out["drift"] = int((t - datetime.datetime.now()).total_seconds())
            except Exception:
                pass
            try:
                out["admins"] = [str(u.user_id).strip() for u in conn.get_users() or [] if int(u.privilege or 0) >= 14]
            except Exception:
                pass
            return True, out
        if kind == "time":
            before = None
            try:
                before = int((conn.get_time() - datetime.datetime.now()).total_seconds())
            except Exception:
                pass
            conn.set_time(datetime.datetime.now())
            return True, {"drift": before}
        if kind == "restart":
            conn.restart()
            return True, {}
        if kind == "remove":
            if on_roster(cfg, no):
                return False, {"why": f"number {no} is still given to someone in the app: take it off them first"}
            u = find_user(conn, no)
            if u is None:
                return False, {"why": f"number {no} is not on the machine"}
            conn.delete_user(uid=u.uid)
            return True, {"no": no, "name": (u.name or "").strip()}
        if kind == "admin":
            u = find_user(conn, no)
            if u is None:
                return False, {"why": f"number {no} is not on the machine"}
            on = bool(arg.get("on"))
            if not on:
                admins = [x for x in conn.get_users() or [] if int(x.privilege or 0) >= 14]
                if len(admins) <= 1 and int(u.privilege or 0) >= 14:
                    return False, {"why": "this is the only admin on the machine; make someone else admin first, or anyone could open the machine's menu"}
            conn.set_user(uid=u.uid, name=u.name or "", privilege=14 if on else 0, password=u.password or "",
                          group_id=u.group_id or "", user_id=u.user_id, card=u.card or 0)
            return True, {"no": no, "on": on}
        if kind == "clear":
            # every punch on the machine goes to the app first; only then is the machine's list emptied.
            # The machine is paused meanwhile, so no punch can be made between reading and emptying.
            sn = ""
            try:
                sn = (conn.get_serialnumber() or "").strip()
            except Exception:
                pass
            conn.disable_device()
            try:
                recs = conn.get_attendance() or []
                send(cfg, sn, punch_rows(recs, None))
                conn.clear_attendance()
            finally:
                try:
                    conn.enable_device()
                except Exception:
                    pass
            state["q"] = [0, (state.get("q") or [None, None])[1]]
            save_state()
            return True, {"cleared": len(recs)}
        if kind == "enrol":
            u = find_user(conn, no)
            if u is None:
                return False, {"why": f"number {no} is not on the machine yet: add the person in the app first"}
            fid = int(arg.get("finger") or 0)
            if not 0 <= fid <= 9:
                fid = 0
            if not hasattr(conn, "enroll_user"):
                return False, {"why": "this version of pyzk cannot start enrolment"}
            ok = conn.enroll_user(uid=u.uid, temp_id=fid, user_id=u.user_id)
            return bool(ok), ({"no": no, "finger": fid} if ok else {"why": "the machine did not finish enrolment (finger not placed three times in time, or the machine does not allow enrolment from outside)"})
        return False, {"why": f"unknown request {kind}"}
    finally:
        try:
            conn.disconnect()
        except Exception:
            pass


# ---------- bridge 1.6: every machine in turn, and requests sent to the right one ----------
def maybe_mirror(cfg, devs, test=False, force=False):
    """Keeps the machines in step when the number of people or fingerprints on any of them changed, once a day, or when asked."""
    if len(devs) < 2 or not cfg.get("sync_machines", True):
        return None
    sig = [list((dev_state(ROOT, i, d).get("q") or [None, None, None])[1:3]) for i, d in enumerate(devs)]
    today = datetime.date.today().isoformat()
    if not force and not test and ROOT.get("msig") == sig and ROOT.get("mday") == today:
        return ROOT.get("mirror_info")
    CUR["dev"] = ""
    res = mirror(cfg, devs, test)
    if not test and res is not None:
        ROOT["msig"], ROOT["mday"], ROOT["mirror_info"] = (sig if not res.get("err") else None), today, res
        save_state()
    return res


def round_all(cfg, test=False, force_mirror=False, only=None):
    """A full round on every machine (or only those in `only`), then the machines are kept in step.
    With one machine it is exactly bridge 1.5's round."""
    devs = devices(cfg)
    if len(devs) == 1:
        CUR["dev"] = ""
        return cycle(dev_cfg(cfg, devs[0]), dev_state(ROOT, 0, devs[0]), test=test)
    out = []
    for i, d in enumerate(devs):
        if only is not None and i not in only:
            continue
        CUR["dev"] = d["name"]
        try:
            r = cycle(dev_cfg(cfg, d), dev_state(ROOT, i, d), test=test)
            out.append({"name": d["name"], "ip": d["ip"], **(r or {})})
        except Exception as e:
            log(f"problem: {e}")
            out.append({"name": d["name"], "ip": d["ip"], "err": str(e)[:200] or e.__class__.__name__})
            if str(e) == KEY_MSG:
                CUR["dev"] = ""
                raise
    CUR["dev"] = ""
    m = maybe_mirror(cfg, devs, test, force_mirror)
    if test:
        return None
    first = dict(next((x for x in out if not x.get("err")), out[0] if out else {}))
    first["machines"] = out
    first["mirror"] = m
    return first


def quick_all(cfg):
    """The light look at every machine; a full round on those that changed. True if any did."""
    devs = devices(cfg)
    changed, errs = [], []
    for i, d in enumerate(devs):
        CUR["dev"] = d["name"] if len(devs) > 1 else ""
        try:
            if quick_changed(dev_cfg(cfg, d), dev_state(ROOT, i, d)):
                changed.append(i)
        except Exception as e:
            errs.append(e)
    CUR["dev"] = ""
    if changed:
        round_all(cfg, only=changed)
    if errs and not changed:
        raise errs[0]
    return bool(changed)


def serial_of(cfg, i, d):
    st = dev_state(ROOT, i, d)
    if not st.get("sn"):
        try:
            conn = machine(dev_cfg(cfg, d))
            try:
                st["sn"] = (conn.get_serialnumber() or "").strip()
            finally:
                conn.disconnect()
            save_state()
        except Exception:
            pass
    return st.get("sn") or ""


def run_routed(cfg, c):
    """A request goes to the machine the app chose (arg.sn); with no machine named, to the first.
    "check" with no machine named looks at every machine. Removing a number and admin rights are done on every machine."""
    devs = devices(cfg)
    kind, arg = c.get("kind"), c.get("arg") or {}
    sn = str(arg.get("sn") or "").strip()
    if len(devs) == 1:
        CUR["dev"] = ""
        if sn and serial_of(cfg, 0, devs[0]) and serial_of(cfg, 0, devs[0]) != sn:
            return False, {"why": f"this office computer is not set up for machine {sn}"}
        return run_request(dev_cfg(cfg, devs[0]), dev_state(ROOT, 0, devs[0]), c)
    if kind == "check" and not sn:
        return True, round_all(cfg, force_mirror=True)
    if kind in ("remove", "admin") and cfg.get("sync_machines", True):
        res = []
        for i, d in enumerate(devs):
            CUR["dev"] = d["name"]
            try:
                ok, out = run_request(dev_cfg(cfg, d), dev_state(ROOT, i, d), c)
            except Exception as e:
                ok, out = False, {"why": str(e)[:200] or e.__class__.__name__}
            res.append({"name": d["name"], "ok": ok, **(out or {})})
        CUR["dev"] = ""
        done = [r for r in res if r["ok"]]
        no = str(arg.get("no", "")).strip()
        if done or kind == "admin":
            if kind == "remove" and done:
                ROOT.setdefault("removed", {})[no] = datetime.date.today().isoformat()
            if kind == "admin" and done:
                if arg.get("on"):
                    (ROOT.get("unadmin") or {}).pop(no, None)
                else:
                    ROOT.setdefault("unadmin", {})[no] = datetime.date.today().isoformat()
            save_state()
        if not done:
            return False, {"why": "; ".join(f"{r['name']}: {r.get('why', '')}" for r in res), "machines": res}
        out = {k: v for k, v in done[0].items() if k not in ("name", "ok")}
        out["machines"] = res
        return True, out
    target = None
    if sn:
        for i, d in enumerate(devs):
            if serial_of(cfg, i, d) == sn:
                target = (i, d)
                break
        if target is None:
            return False, {"why": f"machine {sn} is not in this office computer's settings file"}
    else:
        target = (0, devs[0])
    i, d = target
    CUR["dev"] = d["name"]
    try:
        if kind == "check":
            r = cycle(dev_cfg(cfg, d), dev_state(ROOT, i, d))
            CUR["dev"] = ""
            r = dict(r or {})
            r["mirror"] = maybe_mirror(cfg, devs, force=True)
            return True, r
        ok, out = run_request(dev_cfg(cfg, d), dev_state(ROOT, i, d), c)
        if kind == "info" and ok:
            out = {**out, "dev": d["name"], "ip": d["ip"]}
        return ok, out
    finally:
        CUR["dev"] = ""


REQ_LABEL = {"check": "check now", "info": "machine information", "time": "set the clock", "restart": "restart",
             "remove": "remove number", "admin": "admin rights", "clear": "clear old punches", "enrol": "start enrolment"}


def ask_requests(cfg, state):
    """Asks the app for requests (this does not touch the machine) and carries them out one by one.
    Returns True if a full round was done."""
    res = rpc(cfg, "dme_bio_cmd_next", {"p_key": cfg["bridge_key"], "p_ver": VERSION})
    if isinstance(res, dict) and res.get("error") == "bad_key":
        raise RuntimeError(KEY_MSG)
    if not isinstance(res, dict) or res.get("error"):
        raise RuntimeError(f"the app did not give the requests: {res}")
    full = False
    for c in res.get("list") or []:
        what = REQ_LABEL.get(c.get("kind"), c.get("kind")) + (f" {c['arg'].get('no')}" if isinstance(c.get("arg"), dict) and c["arg"].get("no") else "")
        log(f"request from the app: {what}")
        try:
            ok, out = run_routed(cfg, c)
        except Exception as e:
            ok, out = False, {"why": str(e)[:300] or e.__class__.__name__}
        if c.get("kind") == "check" and ok:
            full = True
        log(f"  {'done' if ok else 'not done: ' + str((out or {}).get('why', ''))}")
        try:
            rpc(cfg, "dme_bio_cmd_done", {"p_key": cfg["bridge_key"], "p_id": c["id"], "p_ok": ok, "p_result": out})
        except Exception as e:
            log(f"  could not tell the app: {e}")
    return full


def setup():
    cfg = load(CONF, DEFAULTS)
    print("DME&T Office: biometric bridge set-up. Press Enter to keep the value in [brackets].\n")
    def ask(k, q):
        v = input(f"{q} [{cfg.get(k)}]: ").strip()
        if v:
            cfg[k] = int(v) if isinstance(DEFAULTS[k], int) and not isinstance(DEFAULTS[k], bool) and v.isdigit() else v
    ask("device_ip", "Machine IP address (on the machine: Menu -> Comm. -> Ethernet)")
    ask("device_port", "Machine port (usually 4370)")
    ask("device_password", "Machine communication password (Comm Key; usually 0)")
    print("\nThe next three come from the app (Fingerprint machine -> Office computer). Easier: download the settings file there.")
    ask("app_url", "App address (https://....supabase.co)")
    ask("app_key", "App public key")
    ask("bridge_key", "Bridge key")
    ask("every_minutes", "Send every how many minutes")
    save(CONF, cfg)
    print(f"\nSaved in {CONF}. Now run:  py dme-bridge.py --test")


def main():
    args = sys.argv[1:]
    if "--setup" in args:
        return setup()
    cfg = load(CONF, DEFAULTS)
    if not ready(cfg):
        print("Not set up yet. Run:  py dme-bridge.py --setup")
        return 1
    ROOT.clear()
    ROOT.update(load(STATE, {}))
    state = ROOT
    if "--test" in args:
        try:
            round_all(cfg, test=True)
        except Exception as e:
            log(f"problem: {e}")
            return 1
        return 0
    if "--requests" in args:  # carry out the requests waiting in the app once, then stop
        try:
            ask_requests(cfg, state)
        except Exception as e:
            log(f"problem: {e}")
            return 1
        return 0
    if "--quick" in args:  # the light look at the machines once (a full round only if something changed)
        try:
            if quick_all(cfg):
                log("read the machines that had new punches or people")
            else:
                log("nothing new on the machine" + ("s" if len(devices(cfg)) > 1 else ""))
        except Exception as e:
            log(f"problem: {e}")
            return 1
        return 0
    if "--once" in args:
        try:
            round_all(cfg)
        except Exception as e:
            log(f"problem: {e}")
            return 1
        return 0
    every = max(1, int(cfg.get("every_minutes") or 5)) * 60
    ask_s = int(cfg.get("ask_seconds") or 0)
    quick_s = int(cfg.get("quick_seconds") or 0)
    devs = devices(cfg)
    where = (f"machine {devs[0]['ip']}" if len(devs) == 1 else
             f"{len(devs)} machines ({', '.join(d['name'] + ' ' + d['ip'] for d in devs)})")
    log(f"bridge {VERSION} started: {where}; requests from the app every {ask_s or '-'} s, "
        f"a look at the machine every {quick_s or '-'} s, a full round every {every // 60} minutes. Leave this window open (minimise it).")
    next_full = next_quick = next_ask = 0.0
    ask_off_until, quick_warned = 0.0, 0.0
    try:
        conf_at = os.path.getmtime(CONF)
    except OSError:
        conf_at = 0
    while True:
        now = time.time()
        # a new settings file put in the folder is used at once (no need to restart)
        try:
            m = os.path.getmtime(CONF)
            if m != conf_at:
                conf_at = m
                new = load(CONF, DEFAULTS)
                if ready(new):
                    cfg = new
                    log("new settings file found: using it (" + ", ".join(d["name"] + " " + d["ip"] for d in devices(cfg)) + ")")
                    next_ask = next_full = 0.0
                    ask_off_until = 0.0
        except OSError:
            pass
        if ask_s and now >= next_ask and now >= ask_off_until:
            next_ask = now + max(5, ask_s)
            try:
                if ask_requests(cfg, state):
                    next_full = time.time() + every
                    next_quick = time.time() + max(15, quick_s)
            except Exception as e:
                msg = str(e)
                if "PGRST202" in msg or "404" in msg or "dme_bio_cmd_next" in msg:
                    log("requests from the app are not set up yet (run 20_bio_machine_requests.sql in Supabase); trying again in an hour")
                    ask_off_until = now + 3600
                elif msg == KEY_MSG:
                    log(f"problem: {e}")
                    ask_off_until = now + 600
                    next_full = max(next_full, now + 600)
                else:
                    log(f"problem asking the app for requests: {e}")
                    ask_off_until = now + 60
        now = time.time()
        if now >= next_full:
            try:
                round_all(cfg)
            except Exception as e:
                log(f"problem: {e}")
                if "--debug" in args:
                    traceback.print_exc()
            next_full = time.time() + every
            next_quick = time.time() + max(15, quick_s)
        elif quick_s and now >= next_quick:
            next_quick = now + max(15, quick_s)
            try:
                if quick_all(cfg):
                    next_full = time.time() + every
            except Exception as e:
                if now - quick_warned > 600:
                    log(f"problem: {e}")
                    quick_warned = now
        time.sleep(1)

if __name__ == "__main__":
    sys.exit(main() or 0)
