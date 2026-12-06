#!/usr/bin/env python3
"""Tempi di tutte le sessioni (prove libere, qualifiche, sprint, gara) di ogni Gran Premio dal 2024 al 2026.

Per ogni sessione conclusa: classifica (posizione, tempi, distacco, giri), miglior giro, tutti i giri cronometrati con gomma e
giri di uscita/rientro dai box. Scrive sito/data/times/<session_key>.json e sito/data/times/index.json (anni -> GP -> sessioni).
Le sessioni gia' scaricate non vengono rifatte. Uso: python tools/times.py
"""
import json, sys
from datetime import datetime, timezone

sys.argv = [sys.argv[0]]
import fetch_data as fd  # noqa: E402

YEARS = (2024, 2025, 2026)
OUT = fd.OUT / "times"


def P(s): return datetime.fromisoformat(s.replace("Z", "+00:00"))


def build(s):
    key = s["session_key"]; kind = s["session_name"]
    dr = fd.drivers_of(key)
    try:
        laps = fd.get(f"laps?session_key={key}")
    except Exception:  # sessioni molto grandi: pilota per pilota (se il primo fallisce si rinuncia subito)
        laps = []
        for num in dr: laps += fd.get(f"laps?session_key={key}&driver_number={num}")
    if not laps: raise RuntimeError("nessun giro disponibile (ancora)")
    res = {r["driver_number"]: r for r in fd.get(f"session_result?session_key={key}")}
    stints = fd.get(f"stints?session_key={key}")
    comp = lambda num, n: next(((x["compound"] or "?")[0] for x in stints if x["driver_number"] == num and x["lap_start"] <= n <= (x["lap_end"] or 999)), "?")
    by = {}
    for l in laps: by.setdefault(l["driver_number"], []).append(l)
    rows = []
    allbest = None
    for num, d in dr.items():
        ls = sorted(by.get(num, []), key=lambda l: l["lap_number"]); r = res.get(num, {})
        if not ls and not r: continue
        out_laps = {l["lap_number"] for l in ls if l.get("is_pit_out_lap")}
        timed = [l for l in ls if l.get("lap_duration")]
        cand = [l for l in timed if not l.get("is_pit_out_lap")] or timed
        best = min(cand, key=lambda l: l["lap_duration"]) if cand else None
        if best and (allbest is None or best["lap_duration"] < allbest): allbest = best["lap_duration"]
        lap_rows = []
        for l in ls:
            n = l["lap_number"]; pit = "o" if n in out_laps else ("i" if (n + 1) in out_laps else "")
            lap_rows.append([n, round(l["lap_duration"], 3) if l.get("lap_duration") else None, pit, comp(num, n)])
        du = r.get("duration"); gap = r.get("gap_to_leader")
        rows.append({"code": d["name_acronym"], "name": d["full_name"].title(), "team": d["team_name"], "color": "#" + d["team_colour"], "number": num,
                     "pos": r.get("position"), "dur": du, "gap": gap, "nlaps": r.get("number_of_laps") or len(ls), "dnf": bool(r.get("dnf")), "dns": bool(r.get("dns")), "dsq": bool(r.get("dsq")),
                     "best": round(best["lap_duration"], 3) if best else None, "best_lap": best["lap_number"] if best else None,
                     "sectors": [best.get("duration_sector_1"), best.get("duration_sector_2"), best.get("duration_sector_3")] if best else None,
                     "stops": max(0, len([x for x in stints if x["driver_number"] == num]) - 1), "laps": lap_rows})
    rows.sort(key=lambda x: (x["pos"] is None, x["pos"] or 99, x["best"] or 999))
    return {"s": {"key": key, "year": s["year"], "name": kind, "date": s["date_start"][:10], "circuit": s["circuit_short_name"], "country": s["country_name"], "location": s["location"], "meeting": s["meeting_key"]},
            "best_all": round(allbest, 3) if allbest else None, "drivers": rows}


def write_index():
    idx = {"years": {}}
    for y in YEARS:
        try: meets = {m["meeting_key"]: m for m in fd.get(f"meetings?year={y}")}
        except Exception: meets = {}
        groups = {}
        for f in OUT.glob("*.json"):
            if f.name == "index.json" or f.name.startswith("_"): continue
            d = json.loads(f.read_text(encoding="utf-8")); s = d["s"]
            if s["year"] != y: continue
            g = groups.setdefault(s["meeting"], {"meeting": s["meeting"], "circuit": s["circuit"], "country": s["country"], "location": s["location"], "date": s["date"], "name": (meets.get(s["meeting"]) or {}).get("meeting_name") or s["location"], "sessions": []})
            g["date"] = min(g["date"], s["date"]); g["sessions"].append({"key": s["key"], "name": s["name"], "date": s["date"]})
        for g in groups.values(): g["sessions"].sort(key=lambda x: (x["date"], x["key"]))
        idx["years"][str(y)] = sorted(groups.values(), key=lambda g: g["date"])
    (OUT / "index.json").write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def run(limit=None):
    OUT.mkdir(parents=True, exist_ok=True); now = datetime.now(timezone.utc); done = 0
    sess = []
    for y in YEARS: sess += fd.get(f"sessions?year={y}")
    sess = [s for s in sess if P(s["date_end"]) < now and s["session_name"] in ("Practice 1", "Practice 2", "Practice 3", "Qualifying", "Sprint Qualifying", "Sprint Shootout", "Sprint", "Race")]
    sess.sort(key=lambda s: s["date_start"], reverse=True)  # prima i piu' recenti
    fail = {}
    try: fail = json.loads((OUT / "_failed.json").read_text(encoding="utf-8"))
    except Exception: pass
    todo = [s for s in sess if not (OUT / f"{s['session_key']}.json").exists() and fail.get(str(s["session_key"]), 0) < 2]
    print("sessioni da scaricare:", len(todo), "su", len(sess), flush=True)
    for s in todo:
        try:
            d = build(s)
            (OUT / f"{s['session_key']}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            done += 1; print("  ok", s["year"], s["location"], s["session_name"], flush=True)
            if done % 5 == 0: write_index()
        except Exception as e:
            if (now - P(s["date_end"])).days >= 3:  # le sessioni appena finite si riprovano sempre
                fail[str(s["session_key"])] = fail.get(str(s["session_key"]), 0) + 1; (OUT / "_failed.json").write_text(json.dumps(fail), encoding="utf-8")
            print("  salto", s["session_key"], s["location"], s["session_name"], e, flush=True)
        if limit and done >= limit: break
    write_index()
    return done


if __name__ == "__main__":
    import time as _t
    from pathlib import Path
    LOCK = Path(__file__).resolve().parent / ".lock"
    if LOCK.exists() and _t.time() - LOCK.stat().st_mtime < 5 * 3600:
        print("un altro aggiornamento e' in corso (tools/.lock): esco"); sys.exit(0)
    LOCK.write_text(str(_t.time()))
    try:
        run()
    finally:
        LOCK.unlink(missing_ok=True)
