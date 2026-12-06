#!/usr/bin/env python3
"""Aggiorna tutto il portale sul weekend di gara in corso (o sul prossimo).

 1. trova il weekend: la prima gara 2026 che non e' ancora finita (resta "in corso" fino a 5 ore dopo il via)
 2. scrive sito/data/weekend.json (pista, giri, gomme portate, sessioni, gare passate sulla stessa pista...)
 3. telemetria: miglior giro di ogni sessione conclusa del weekend (prove, qualifiche, gara) in sito/data/tel/<key>.json,
    + i giri degli incidenti della gara; se non c'e' ancora nulla usa le qualifiche dell'anno scorso sulla stessa pista
    Il sistema sceglie da solo la sessione mostrata di default: l'ultima conclusa.
 4. presentazione pista (circuit.json), passo gara e forma 2026, super times, programma, meteo, notizie e foto
Le parti gia' scaricate non vengono rifatte (tools/.state.json).

Uso: python tools/update_weekend.py [--force]
"""
import json, subprocess, sys, time
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "sito" / "data"
STATE = Path(__file__).resolve().parent / ".state.json"
FORCE = "--force" in sys.argv
ALL = "--all" in sys.argv  # aggiorna tutto: nessun limite, riprova anche le sessioni fallite
FAST = "--fast" in sys.argv  # solo tempi, previsioni, super times e meteo: per pubblicare subito dopo una sessione
sys.argv = [sys.argv[0]]  # fetch_data legge sys.argv all'import

import fetch_data as fd  # noqa: E402  (stessa cartella tools/)
import tel_laps as tl  # noqa: E402
import times as tm  # noqa: E402

NAMES = {"Practice 1": ("Prove libere 1", "Practice 1"), "Practice 2": ("Prove libere 2", "Practice 2"), "Practice 3": ("Prove libere 3", "Practice 3"),
         "Qualifying": ("Qualifiche", "Qualifying"), "Sprint Qualifying": ("Qualifiche sprint", "Sprint qualifying"), "Sprint Shootout": ("Qualifiche sprint", "Sprint qualifying"),
         "Sprint": ("Sprint", "Sprint"), "Race": ("Gara", "Race")}
TEL_KINDS = ("Practice 1", "Practice 2", "Practice 3", "Qualifying", "Sprint Qualifying", "Sprint Shootout", "Sprint", "Race")
KIND = {"Practice 1": "fp", "Practice 2": "fp", "Practice 3": "fp", "Qualifying": "quali", "Sprint Qualifying": "quali", "Sprint Shootout": "quali", "Sprint": "race", "Race": "race"}


def safe(fn, *a):
    """un passo che fallisce (OpenF1 lento) non blocca il resto: si riprova al giro dopo"""
    try: return fn(*a)
    except Exception as e:
        print("  passo fallito:", getattr(fn, "__name__", fn), e); return None


def now_utc(): return datetime.now(timezone.utc)
def P(s): return datetime.fromisoformat(s.replace("Z", "+00:00"))
def load(p, d):
    try: return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception: return d


def main():
    t0 = time.time()
    state = {} if FORCE else load(STATE, {})
    statics = load(ROOT / "tools" / "weekends.json", {})
    if ALL:
        for k in ("fails", "pace", "form", "super", "seen", "pending"): state.pop(k, None)
        (DATA / "times" / "_failed.json").unlink(missing_ok=True)
    now = now_utc()
    try:
        ended_now = sorted(s["session_key"] for s in fd.get("sessions?year=2026") if P(s["date_end"]) + timedelta(minutes=15) < now)
    except Exception:
        ended_now = None
    last_full = state.get("last_full")
    fresh = last_full and (now - P(last_full)) < timedelta(hours=6)
    if not (FORCE or ALL) and ended_now is not None and state.get("seen") == ended_now and fresh and not state.get("pending"):
        print("nessuna sessione nuova: niente da aggiornare"); return
    races = sorted(fd.get("sessions?year=2026&session_name=Race"), key=lambda s: s["date_start"])
    cur = next((r for r in races if P(r["date_start"]) + timedelta(hours=5) >= now), races[-1])
    done = [r for r in races if P(r["date_end"]) < now]
    circ = cur["circuit_short_name"]; st = statics.get(circ, {})
    meeting = cur["meeting_key"]
    print("Weekend:", circ, cur["country_name"], cur["date_start"][:10])

    # gare passate sulla stessa pista + qualifica dell'anno scorso
    past, ref_q, ref_year = {}, None, None
    for y in (2023, 2024, 2025):
        r = fd.get(f"sessions?year={y}&circuit_short_name={circ.replace(' ', '%20')}&session_name=Race")
        if r: past[str(y)] = r[0]["session_key"]
    if past:
        ref_year = int(max(past))
        q = fd.get(f"sessions?year={ref_year}&circuit_short_name={circ.replace(' ', '%20')}&session_name=Qualifying")
        ref_q = q[0]["session_key"] if q else None

    # sessioni del weekend gia' concluse
    msess = sorted(fd.get(f"sessions?meeting_key={meeting}"), key=lambda s: s["date_start"])
    ended = [s for s in msess if s["session_name"] in TEL_KINDS and P(s["date_end"]) + timedelta(minutes=15) < now]
    # passo gara: gara o sprint di questo weekend, altrimenti la FP2 appena conclusa (FP1 nei weekend sprint); prima di allora l'ultima gara
    byname = {s["session_name"]: s["session_key"] for s in ended}; has_fp2 = any(s["session_name"] == "Practice 2" for s in msess)
    order = ("Race", "Sprint", "Practice 2") if has_fp2 else ("Race", "Sprint", "Practice 1")
    pace_session = next((byname[n] for n in order if n in byname), done[-1]["session_key"] if done else None)
    form_q = None
    qs = [s for s in fd.get("sessions?year=2026&session_name=Qualifying") if P(s["date_end"]) < now]
    if qs: form_q = sorted(qs, key=lambda s: s["date_start"])[-1]["session_key"]

    default_key = ended[-1]["session_key"] if ended else ref_q
    wk = {"updated": now.isoformat(timespec="minutes"), "name_it": st.get("it", cur["location"]), "name_en": st.get("en", cur["location"]),
          "circuit": circ, "circuit_full": st.get("circuit_full", circ), "country": cur["country_name"],
          "laps": st.get("laps"), "length_km": st.get("length_km"), "race_km": round(st["laps"] * st["length_km"], 2) if st.get("laps") else None,
          "lat": st.get("lat"), "lon": st.get("lon"), "tz": st.get("tz"), "tyres": st.get("tyres", {"H": "C3", "M": "C4", "S": "C5"}),
          "blurb_it": st.get("blurb_it", ""), "blurb_en": st.get("blurb_en", ""), "past_races": past, "ref_quali": ref_q, "ref_year": ref_year,
          "meeting_key": meeting, "race_date": cur["date_start"], "pace_session": pace_session, "form_quali": form_q,
          "telemetry_session": {"key": default_key}}
    (DATA / "weekend.json").write_text(json.dumps(wk, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    fd.CFG.clear(); fd.CFG.update(wk)
    fd.LV_RACES.clear(); fd.LV_RACES.update({int(k): v for k, v in past.items()}); fd.LV_QUALI_2025 = ref_q; fd.MEETING = meeting

    # ---- presentazione della pista
    if state.get("circuit") != circ or not (DATA / "circuit.json").exists():
        try:
            fd.circuit(); state["circuit"] = circ
        except Exception as e:
            print("  circuit() fallito:", e)
    else:  # programma: sempre aggiornato (e' leggero)
        c = load(DATA / "circuit.json", {})
        try:
            from datetime import timedelta as _td
            sched = []
            for x in msess:
                off = x.get("gmt_offset", "+00:00:00"); sg = -1 if off.startswith("-") else 1; hh, mm = [int(v) for v in off.lstrip("+-").split(":")[:2]]
                sched.append({"name": x["session_name"], "local": (P(x["date_start"]) + sg * _td(hours=hh, minutes=mm)).strftime("%Y-%m-%dT%H:%M"), "utc": x["date_start"]})
            c["schedule"] = sched; (DATA / "circuit.json").write_text(json.dumps(c, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
        except Exception as e: print("programma non aggiornato", e)

    # ---- programma completo del weekend (sessioni OpenF1 + extra)
    rows = []; tz = "+00:00"
    for x in msess:
        if x["session_name"] not in NAMES: continue
        off = x.get("gmt_offset", "+00:00:00"); sg = -1 if off.startswith("-") else 1; hh, mm = [int(v) for v in off.lstrip("+-").split(":")[:2]]
        tz = ("-" if sg < 0 else "+") + f"{hh:02d}:{mm:02d}"
        a = P(x["date_start"]) + sg * timedelta(hours=hh, minutes=mm); b = P(x["date_end"]) + sg * timedelta(hours=hh, minutes=mm)
        n = NAMES[x["session_name"]]
        rows.append({"d": a.strftime("%Y-%m-%d"), "s": a.strftime("%H:%M"), "e": b.strftime("%H:%M"), "series": "F1", "it": n[0], "en": n[1], "race": x["session_name"] == "Race", "name": x["session_name"]})
    rows += st.get("extra", []); rows.sort(key=lambda r: (r["d"], r["s"]))
    (DATA / "schedule.json").write_text(json.dumps({"source": "OpenF1, formula1.com", "tz": tz, "rows": rows}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    if FAST:  # corsia veloce: le previsioni vanno online appena finisce una sessione, la telemetria segue nel giro completo
        safe(tm.run, 6)
        qs_now = [s for s in safe(fd.get, "sessions?year=2026&session_name=Qualifying") or [] if P(s["date_end"]) < now]
        if qs_now:
            fq = sorted(qs_now, key=lambda s: s["date_start"])[-1]["session_key"]
            if state.get("form") != fq:
                fd.CFG["form_quali"] = fq
                if safe(fd.form): state["form"] = fq; STATE.write_text(json.dumps(state), encoding="utf-8")
        if pace_session and state.get("pace") != pace_session:
            fd.RACE = pace_session
            if safe(fd.pace): state["pace"] = pace_session; STATE.write_text(json.dumps(state), encoding="utf-8")
        safe(fd.supers)
        for script in ("forecast.py", "fetch_weather.py"):
            subprocess.run([sys.executable, str(Path(__file__).resolve().parent / script)], check=False)
        print("Previsioni aggiornate:", circ); return

    # ---- telemetria di tutti i giri: sessioni concluse del weekend + TUTTE le sessioni (qualifiche, gara, prove libere) degli anni passati sulla stessa pista + ultima quali 2026
    (DATA / "tel").mkdir(exist_ok=True); tel_done = set(state.get("tel2", []))

    def build_catalog():
        cat = {}
        for f in (DATA / "tel").glob("*/index.json"):
            ix = load(f, None)
            if not ix or not ix.get("drivers"): continue
            ss = ix["session"]; name = ss["name"]
            def best_t(v): return next((l[1] for l in v["laps"] if l[0] == v["best"]), None) or 999
            drivers = [[c, v["name"], v["team"], best_t(v), v["best"], len(v["laps"])] for c, v in sorted(ix["drivers"].items(), key=lambda kv: best_t(kv[1]))]
            cat.setdefault(ss["circuit"], []).append({"key": ss["key"], "year": ss["year"], "name": name, "kind": KIND.get(name, "fp"), "date": ss["date"], "drivers": drivers})
        for v in cat.values(): v.sort(key=lambda s: (s["date"], str(s["key"])), reverse=True)
        (DATA / "tel" / "catalog.json").write_text(json.dumps({"circuits": [{"circuit": c, "sessions": v} for c, v in cat.items()]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    keys = [s["session_key"] for s in ended]
    for y in sorted(past, reverse=True):  # anno piu recente per primo
        for name in ("Qualifying", "Race", "Practice 3", "Practice 2", "Practice 1"):
            r = safe(fd.get, f"sessions?year={y}&circuit_short_name={circ.replace(' ', '%20')}&session_name={name.replace(' ', '%20')}")
            if r: keys.append(r[0]["session_key"])
    if form_q: keys.append(form_q)
    back = []  # telemetria di tutto il 2026: qualifiche e gare prima, poi le prove; max 4 per esecuzione
    for nm in ("Qualifying", "Race", "Practice 3", "Practice 2", "Practice 1"):
        for s2 in sorted(fd.get(f"sessions?year=2026&session_name={nm.replace(' ', '%20')}"), key=lambda x: x["date_start"], reverse=True):
            if P(s2["date_end"]) + timedelta(minutes=15) < now and s2["session_key"] not in keys: back.append(s2["session_key"])
    build_catalog()
    new_back = 0; fails = state.setdefault("fails", {}); recent = {s["session_key"] for s in ended}
    gave_up = lambda k: fails.get(str(k), 0) >= (30 if k in recent else 2)
    for key in dict.fromkeys(keys + back):
        if (DATA / "tel" / str(key) / "index.json").exists() and not FORCE: tel_done.add(key); continue
        if key in back and key not in keys:
            if new_back >= (9999 if ALL else 4): continue
            new_back += 1
        if gave_up(key) or (key not in recent and not ALL and time.time() - t0 > 900): continue  # irraggiungibile, o tempo scaduto: al prossimo giro
        if safe(tl.run, key): tel_done.add(key); build_catalog(); print("catalogo aggiornato dopo", key, flush=True)
        else: fails[str(key)] = fails.get(str(key), 0) + 1
    wk_keys = [s["session_key"] for s in ended]
    state["pending"] = any(not (DATA / "tel" / str(k) / "index.json").exists() for k in wk_keys + back if not gave_up(k))  # resta del backfill 2026: la prossima esecuzione continua
    state["tel2"] = sorted(tel_done)
    build_catalog()

    # ---- forma 2026, passo gara, super times
    if form_q and state.get("form") != form_q:
        if safe(fd.form): state["form"] = form_q
    if pace_session and state.get("pace") != pace_session:
        fd.RACE = pace_session
        if safe(fd.pace): state["pace"] = pace_session
    nq = len([x for x in fd.get("sessions?year=2026") if x["session_name"] in ("Practice 1", "Practice 2", "Practice 3", "Qualifying", "Sprint Qualifying", "Sprint Shootout") and P(x["date_end"]) < now])  # si aggiorna dopo ogni sessione
    if state.get("super") != [nq, ref_q]:
        if safe(fd.supers): state["super"] = [nq, ref_q]

    safe(tm.run)  # tempi di tutte le sessioni 2024-2026 (scarica solo quelle nuove)
    subprocess.run([sys.executable, str(Path(__file__).resolve().parent / "forecast.py")], check=False)  # indicatori dei pronostici
    if ended_now is not None: state["seen"] = ended_now; state["last_full"] = now.isoformat()
    STATE.write_text(json.dumps(state), encoding="utf-8")
    for script in ("fetch_weather.py", "fetch_news.py"):
        subprocess.run([sys.executable, str(Path(__file__).resolve().parent / script)], check=False)
    print("Weekend aggiornato:", circ)


if __name__ == "__main__":
    import time as _t
    LOCK = Path(__file__).resolve().parent / ".lock"
    if LOCK.exists() and _t.time() - LOCK.stat().st_mtime < 5 * 3600:
        print("un altro aggiornamento e' in corso (tools/.lock): esco"); sys.exit(0)
    LOCK.write_text(str(_t.time()))
    try:
        main()
    finally:
        LOCK.unlink(missing_ok=True)
