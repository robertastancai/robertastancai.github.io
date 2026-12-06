#!/usr/bin/env python3
"""Scarica da OpenF1 (API pubblica) i dati statici del portale in sito/data/:
  lasvegas.json    tracciato, record, vmax, soste storiche, gomme usate, temperature storiche, programma 2026
  telemetry.json   giro di qualifica di tutti i piloti (velocita, gas, freno, marcia, giri motore, DRS, traiettoria, g laterali stimati)
  pace.json        passo gara + tutti i giri della gara (giro per giro)
  supertimes.json  migliori settori per team e giro ideale dalla qualifica
Uso: python tools/fetch_data.py [quali_key] [race_key] [lasvegas pace quali super ...]
"""
import json, math, re, statistics, sys, time, urllib.request
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

N = 300
OUT = Path(__file__).resolve().parent.parent / "sito" / "data"
API = "https://api.openf1.org/v1/"
try:
    CFG = json.loads((OUT / "weekend.json").read_text(encoding="utf-8"))
except Exception:
    CFG = {}
args = [a for a in sys.argv[1:]]
QUALI = int(args[0]) if args else CFG.get("telemetry_session", {}).get("key", 11408)   # sessione per la telemetria
RACE = int(args[1]) if len(args) > 1 else CFG.get("pace_session", 11412)              # gara per il passo
WHICH = args[2:] or ["circuit", "pace", "quali", "form", "super"]
LV_RACES = {int(k): v for k, v in CFG.get("past_races", {"2023": 9189, "2024": 9644, "2025": 9858}).items()}  # gare passate sulla pista del weekend
LV_QUALI_2025 = CFG.get("ref_quali", 9854)      # qualifica dell'anno scorso sulla stessa pista
MEETING = CFG.get("meeting_key")                # weekend in corso (per il programma)


def get(path):
    # OpenF1 gratuito: max 3 richieste/s e 30 al minuto -> una ogni 2.2 s
    for _ in range(4):
        time.sleep(2.2)
        try:
            with urllib.request.urlopen(API + path, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            if getattr(e, "code", None) == 404: return []  # OpenF1 risponde 404 quando non c'e' nessun dato: inutile riprovare
            time.sleep(15)
    raise RuntimeError("OpenF1 non risponde: " + path)


P = lambda s: datetime.fromisoformat(s.replace("Z", "+00:00"))
ISO = lambda d: d.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "+00:00"
save = lambda name, obj: (OUT / name).write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")


def at(series, t, k):
    lo, hi = 0, len(series) - 1
    while hi - lo > 1:
        m = (lo + hi) // 2
        if series[m][0] <= t: lo = m
        else: hi = m
    a, b = series[lo], series[hi]
    if b[0] == a[0]: return a[k]
    return a[k] + (b[k] - a[k]) * (t - a[0]) / (b[0] - a[0])


def window(session, num, lap):
    t0 = P(lap["date_start"]); t1 = t0 + timedelta(seconds=lap["lap_duration"])
    return t0, f"session_key={session}&driver_number={num}&date>={ISO(t0)}&date<={ISO(t1)}"


def telemetry(session, num, lap, ref_total=None):
    """telemetria ricampionata sulla distanza. Con ref_total (lunghezza del giro di riferimento) un giro incompleto
    (incidente) finisce dove finiscono i dati: il resto resta null."""
    t0, q = window(session, num, lap); dur = lap["lap_duration"]
    cs = [((P(c["date"]) - t0).total_seconds(), c["speed"], c["throttle"], 100 if c["brake"] else 0, c["n_gear"], c["rpm"], 1 if c["drs"] in (10, 12, 14) else 0) for c in get("car_data?" + q)]
    ls = [((P(l["date"]) - t0).total_seconds(), l["x"], l["y"]) for l in get("location?" + q)]
    steps = 1200; ts = [dur * i / steps for i in range(steps + 1)]; dist = [0.0]
    for i in range(1, len(ts)):
        dist.append(dist[-1] + (at(cs, ts[i], 1) + at(cs, ts[i - 1], 1)) / 7.2 * (ts[i] - ts[i - 1]))
    total = dist[-1]; span = ref_total or total
    keys = ("t", "speed", "throttle", "brake", "gear", "rpm", "drs", "x", "y"); o = {k: [] for k in keys}; j = 0
    for k in range(N):
        tg = span * k / (N - 1)
        if tg > total:
            for kk in keys: o[kk].append(None)
            continue
        while j < len(dist) - 2 and dist[j + 1] < tg: j += 1
        f = min(max((tg - dist[j]) / ((dist[j + 1] - dist[j]) or 1), 0), 1); t = ts[j] + (ts[j + 1] - ts[j]) * f
        o["t"].append(round(t, 3)); o["speed"].append(round(at(cs, t, 1))); o["throttle"].append(round(at(cs, t, 2)))
        o["brake"].append(round(at(cs, t, 3))); o["gear"].append(round(at(cs, t, 4))); o["rpm"].append(round(at(cs, t, 5) / 10) * 10)
        o["drs"].append(1 if at(cs, t, 6) > .5 else 0); o["x"].append(round(at(ls, t, 1))); o["y"].append(round(at(ls, t, 2)))
    M = sum(1 for v in o["t"] if v is not None)  # punti validi
    xs, ys = o["x"][:M], o["y"][:M]
    plen = sum(math.hypot(xs[i + 1] - xs[i], ys[i + 1] - ys[i]) for i in range(M - 1)) or 1
    w = 4; th = []
    for i in range(M):
        a_, b_ = max(0, i - w), min(M - 1, i + w); th.append(math.atan2(ys[b_] - ys[a_], xs[b_] - xs[a_]))
    for i in range(1, M): th[i] = th[i - 1] + (math.atan2(math.sin(th[i] - th[i - 1]), math.cos(th[i] - th[i - 1])))
    ds = (span if ref_total else total) / (N - 1); glat, steer = [], []
    for i in range(M):
        a_, b_ = max(0, i - w), min(M - 1, i + w); kk = (th[b_] - th[a_]) / (((b_ - a_) * ds) or 1)
        v = o["speed"][i] / 3.6
        glat.append(max(-7, min(7, round(v * v * kk / 9.81, 2)))); steer.append(max(-40, min(40, round(math.degrees(math.atan(3.4 * kk)), 1))))
    def sm(a):
        return [round(sum(a[max(0, i - 2):i + 3]) / len(a[max(0, i - 2):i + 3]), 2) for i in range(len(a))] + [None] * (N - len(a))
    o["glat"] = sm(glat); o["steer"] = sm(steer)
    return o, round(total)


def drivers_of(session):
    return {d["driver_number"]: d for d in get(f"drivers?session_key={session}")}


def circuit():
    print("Pista", CFG.get("circuit", "?"))
    recs, top, pit, comp, wx, pace = [], [], [], Counter(), [], []
    comp_pace = {}; strategies = []
    for y, key in LV_RACES.items():
        dr = drivers_of(key)
        laps = [l for l in get(f"laps?session_key={key}") if l.get("lap_duration") and not l.get("is_pit_out_lap")]
        b = min(laps, key=lambda l: l["lap_duration"]); d = dr[b["driver_number"]]
        recs.append({"year": y, "time": round(b["lap_duration"], 3), "driver": d["full_name"].title(), "team": d["team_name"]})
        m = max((l for l in laps if l.get("st_speed")), key=lambda l: l["st_speed"]); d = dr[m["driver_number"]]
        top.append({"year": y, "kmh": m["st_speed"], "driver": d["full_name"].title()})
        sts = get(f"stints?session_key={key}")
        res = {r["driver_number"]: r for r in get(f"session_result?session_key={key}")}
        stops = Counter()
        for num in res:
            if res[num].get("dnf") or res[num].get("dns") or res[num].get("dsq"): continue
            n = len([s for s in sts if s["driver_number"] == num]) - 1
            if n >= 0: stops[n] += 1
        mode = stops.most_common(1)[0][0] if stops else None
        pit.append({"year": y, "stops": mode, "dist": {str(k): v for k, v in sorted(stops.items())}})
        if y == max(LV_RACES):
            strat = {}
            for num in res:
                if res[num].get("dnf") or res[num].get("dns") or res[num].get("dsq"): continue
                ss = sorted((x for x in sts if x["driver_number"] == num), key=lambda x: x["stint_number"])
                if not ss: continue
                strat.setdefault("-".join((x["compound"] or "?")[0] for x in ss), []).append(ss[0]["lap_end"] or 0)
            strategies.extend(sorted(({"seq": k, "n": len(v), "stop_lap": int(statistics.median(v))} for k, v in strat.items()), key=lambda z: -z["n"]))
            for s in sts:
                if s.get("compound") and s["lap_end"]: comp[s["compound"]] += 1
            cl = [l["lap_duration"] for l in laps if l["lap_number"] > 3 and l["lap_duration"] < min(x["lap_duration"] for x in laps) * 1.06]
            pace.append(round(statistics.median(cl), 3))
            # passo medio per mescola (giri puliti, no primi 3 giri, no ingresso/uscita box)
            starts = {(x["driver_number"], x["lap_start"]) for x in sts}
            byc = {}
            for l in laps:
                if l["lap_number"] <= 3 or l["lap_duration"] > min(x["lap_duration"] for x in laps) * 1.06: continue
                if (l["driver_number"], l["lap_number"] + 1) in starts: continue
                c = next((x["compound"] for x in sts if x["driver_number"] == l["driver_number"] and x["lap_start"] <= l["lap_number"] <= (x["lap_end"] or 999)), None)
                if c: byc.setdefault(c, []).append(l["lap_duration"])
            comp_pace = {c: round(statistics.mean(v), 3) for c, v in byc.items() if len(v) >= 10}
        try: w = get(f"weather?session_key={key}")
        except Exception: w = []
        if w:
            wx.append({"year": y, "track_min": min(x["track_temperature"] for x in w), "track_max": max(x["track_temperature"] for x in w),
                       "air_min": min(x["air_temperature"] for x in w), "air_max": max(x["air_temperature"] for x in w), "rain": any(x.get("rainfall") for x in w)})
    dr = drivers_of(LV_QUALI_2025)
    laps = [l for l in get(f"laps?session_key={LV_QUALI_2025}") if l.get("lap_duration") and not l.get("is_pit_out_lap")]
    b = min(laps, key=lambda l: l["lap_duration"]); t0, q = window(LV_QUALI_2025, b["driver_number"], b)
    loc = get("location?" + q); pts = [[l["x"], l["y"]] for l in loc][::max(1, len(loc) // 260)]
    # programma del weekend (ora locale), dalle sessioni OpenF1
    sched = []
    try:
        for x in get(f"sessions?meeting_key={MEETING}"):
            off = x.get("gmt_offset", "+00:00:00"); sign = -1 if off.startswith("-") else 1
            hh, mm = int(off.lstrip("+-").split(":")[0]), int(off.lstrip("+-").split(":")[1])
            loc_t = P(x["date_start"]) + sign * timedelta(hours=hh, minutes=mm)
            sched.append({"name": x["session_name"], "local": loc_t.strftime("%Y-%m-%dT%H:%M"), "utc": x["date_start"]})
    except Exception as e:
        print("  programma non disponibile", e)
    rq = get(f"session_result?session_key={LV_QUALI_2025}")
    rq = [x for x in rq if isinstance(x.get("duration"), list) and [d for d in x["duration"] if d]]
    pole_q = None
    if rq:
        pq = min(rq, key=lambda x: [d for d in x["duration"] if d][-1])
        pole_q = {"time": round([d for d in pq["duration"] if d][-1], 3), "driver": dr[pq["driver_number"]]["full_name"].title(), "year": CFG.get("ref_year", 2025)}
    best = min(recs, key=lambda r: r["time"]); fast = max(top, key=lambda r: r["kmh"])
    last = pit[-1]
    save("circuit.json", {"name": CFG.get("circuit", ""), "circuit": CFG.get("circuit_full", ""), "laps": CFG.get("laps"), "length_km": CFG.get("length_km"), "race_km": CFG.get("race_km"),
        "record": best, "record_all": recs, "top_speed": fast, "top_speed_all": top,
                "pit_history": pit, "pit_expected": {"stops": last["stops"], "year": last["year"], "dist": last["dist"]},
        "stints_2025": dict(comp), "comp_pace_2025": comp_pace, "strategies_2025": strategies[:4], "pole_2025": pole_q, "pace_2025": pace[0] if pace else None, "weather_hist": wx, "schedule": sched, "track": pts})
    print("  ok circuit.json", len(sched), "sessioni")


def best_lap_of(laps, kind, dur):
    ok = [l for l in laps if l.get("lap_duration") and not l.get("is_pit_out_lap") and l.get("date_start")]
    if not ok: return None
    if kind == "Qualifying" and dur: return min(ok, key=lambda l: abs(l["lap_duration"] - dur[-1]))  # giro della fase piu avanzata
    return min(ok, key=lambda l: l["lap_duration"])


def tel_session(key):
    """miglior giro di ogni pilota in una sessione -> sito/data/tel/<key>.json"""
    print("Telemetria sessione", key)
    sess = get(f"sessions?session_key={key}")[0]; kind = sess["session_name"]
    dr = drivers_of(key); res = {r["driver_number"]: r for r in get(f"session_result?session_key={key}")}
    out = {}; length = 0; outline = None; rows = []
    for num, r in res.items():
        d = dr.get(num)
        if not d: continue
        du = r.get("duration"); dur = [x for x in du if x] if isinstance(du, list) else []
        laps = get(f"laps?session_key={key}&driver_number={num}")
        lap = best_lap_of(laps, kind, dur)
        if lap: rows.append((lap["lap_duration"], num, d, r, lap))
    rows.sort(key=lambda x: x[0])
    for pos, (t, num, d, r, lap) in enumerate(rows, 1):
        tel, total = telemetry(key, num, lap)
        if outline is None: outline = {"x": list(tel["x"]), "y": list(tel["y"])}; length = total
        out[d["name_acronym"]] = {"code": d["name_acronym"], "name": d["full_name"].title(), "team": d["team_name"], "color": "#" + d["team_colour"],
            "number": num, "pos": pos, "grid": r.get("position"), "time": round(lap["lap_duration"], 3), "lap": lap["lap_number"],
            "sectors": [lap.get("duration_sector_1"), lap.get("duration_sector_2"), lap.get("duration_sector_3")], "tel": tel}
        print("  ", d["name_acronym"], round(lap["lap_duration"], 3))
    (OUT / "tel").mkdir(exist_ok=True)
    save(f"tel/{key}.json", {"session": {"key": key, "circuit": sess["circuit_short_name"], "country": sess["country_name"], "date": sess["date_start"][:10], "name": kind, "year": sess["year"]},
                             "length_m": length, "outline": outline, "drivers": out})
    print("  ok tel", key, len(out), "piloti")
    return len(out)


INC_RX = re.compile(r"INCIDENT INVOLVING CARS? (\d+) \((\w+)\)(?: AND (\d+) \((\w+)\))?.*?(COLLISION|SPUN|CRASH|CONTACT)", re.I)


def tel_incidents(key, limit=2):
    """giri degli incidenti (collisioni, testacoda) di una sessione, confrontati con il miglior giro dello stesso pilota"""
    msgs = [m for m in get(f"race_control?session_key={key}") if m.get("message") and "FIA STEWARDS" not in m["message"].upper() and m.get("lap_number")]
    found = []
    for m in msgs:
        x = INC_RX.search(m["message"])
        if x: found.append((m["lap_number"], [(int(x.group(1)), x.group(2).upper())] + ([(int(x.group(3)), x.group(4).upper())] if x.group(3) else []), m["message"].title()))
    sess = get(f"sessions?session_key={key}")[0]; out = []
    for n, (lap_no, cars, text) in enumerate(found[:limit], 1):
        drv = {}; outline = None; length = 0
        for num, code in cars:
            laps = get(f"laps?session_key={key}&driver_number={num}")
            best = best_lap_of(laps, "Race", None); inc = next((l for l in laps if l["lap_number"] == lap_no), None)
            if not best or not inc or not inc.get("date_start"): continue
            if not inc.get("lap_duration"):  # giro non finito: fino al giro dopo o al massimo 140 s
                nxt = next((l for l in laps if l["lap_number"] == lap_no + 1), None)
                inc = dict(inc, lap_duration=min(140.0, (P(nxt["date_start"]) - P(inc["date_start"])).total_seconds()) if nxt and nxt.get("date_start") else 140.0)
            tb, total = telemetry(key, num, best); ti, _ = telemetry(key, num, inc, ref_total=total)
            if outline is None: outline = {"x": list(tb["x"]), "y": list(tb["y"])}; length = total
            d = drivers_of(key)[num]; base = {"name": d["full_name"].title(), "team": d["team_name"], "color": "#" + d["team_colour"], "number": num}
            drv[code] = dict(base, code=code, pos=len(drv) + 1, time=round(best["lap_duration"], 3), lap=best["lap_number"], sectors=[None, None, None], tel=tb)
            drv[code + "!"] = dict(base, code=code + "!", name=base["name"] + " (incidente)", color="#ffffff", pos=len(drv) + 1, time=round(inc["lap_duration"], 3), lap=lap_no, sectors=[None, None, None], tel=ti)
        if not drv: continue
        fid = f"{key}_inc{n}"
        save(f"tel/{fid}.json", {"session": {"key": key, "circuit": sess["circuit_short_name"], "country": sess["country_name"], "date": sess["date_start"][:10], "name": "Incident", "year": sess["year"], "lap": lap_no, "text": text},
                                 "length_m": length, "outline": outline, "drivers": drv})
        out.append({"id": fid, "lap": lap_no, "cars": [c for _, c in cars], "text": text})
        print("  incidente", fid, lap_no, [c for _, c in cars])
    return out


def pace():
    print("Passo gara", RACE)
    sess = get(f"sessions?session_key={RACE}")[0]
    dr = drivers_of(RACE); res = {r["driver_number"]: r for r in get(f"session_result?session_key={RACE}")}
    laps = get(f"laps?session_key={RACE}"); stints = get(f"stints?session_key={RACE}")
    practice = sess["session_name"].startswith("Practice")  # in prova libera conta solo il passo dei long run
    rows = []
    for num, d in dr.items():
        L = sorted((l for l in laps if l["driver_number"] == num), key=lambda l: l["lap_number"])
        ok = [l for l in L if l.get("lap_duration") and not l.get("is_pit_out_lap") and l["lap_number"] > 1]
        if len(ok) < 5: continue
        comp_of = lambda n: next((s["compound"] for s in stints if s["driver_number"] == num and s["lap_start"] <= n <= (s["lap_end"] or 999)), None)
        pit_laps = {s["lap_start"] for s in stints if s["driver_number"] == num and s["lap_start"] > 1}
        clean = [l for l in ok if (l["lap_number"] + 1) not in pit_laps and comp_of(l["lap_number"]) in ("SOFT", "MEDIUM", "HARD")]
        if practice:  # long run: stint di almeno 5 giri slick; i giri lanciati (stint brevi) non fanno passo
            runs = []
            for s in stints:
                if s["driver_number"] != num: continue
                ls = [l for l in clean if s["lap_start"] <= l["lap_number"] <= (s["lap_end"] or 999)]
                if len(ls) < 5: continue
                m = statistics.median(l["lap_duration"] for l in ls); ls = [l for l in ls if m * .975 <= l["lap_duration"] <= m * 1.025]  # via giri lanciati e giri di raffreddamento
                if len(ls) >= 5: runs += ls
            clean = runs
        else:
            ref2 = min((l["lap_duration"] for l in clean), default=0)
            clean = [l for l in clean if l["lap_duration"] <= ref2 * 1.05]
        if len(clean) < 5: continue
        sts = []
        for s in sorted((s for s in stints if s["driver_number"] == num), key=lambda s: s["stint_number"]):
            ls = [l for l in clean if s["lap_start"] <= l["lap_number"] <= (s["lap_end"] or 999)]
            n_l = (s["lap_end"] or 0) - s["lap_start"] + 1
            if len(ls) < 3: sts.append({"compound": s["compound"], "laps": n_l, "avg": None, "deg": None}); continue
            xs = [l["lap_number"] for l in ls]; ys = [l["lap_duration"] for l in ls]; mx, my = statistics.mean(xs), statistics.mean(ys)
            den = sum((x - mx) ** 2 for x in xs)
            deg = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / den if den and len(ls) >= 8 else None
            sts.append({"compound": s["compound"], "laps": n_l, "avg": round(my, 3), "deg": None if deg is None else round(deg, 3)})
        ds = sorted(l["lap_duration"] for l in clean)
        srt = sorted((s for s in stints if s["driver_number"] == num), key=lambda s: s["stint_number"]); med = ds[len(ds) // 2]
        for k, (st, s) in enumerate(zip(sts, srt)):
            age = s.get("tyre_age_at_start") or 0; last = k == len(srt) - 1
            rng = [l for l in L if s["lap_start"] <= l["lap_number"] <= (s["lap_end"] or 999) and l["lap_number"] > 1]
            # cool lap: giri di uscita/rientro dai box e giri lenti (>12% sopra il passo)
            cool = sum(1 for l in rng if l.get("is_pit_out_lap") or (not last and l["lap_number"] == s["lap_end"]) or (s["compound"] in ("SOFT", "MEDIUM", "HARD") and l.get("lap_duration") and l["lap_duration"] > 1.12 * med))
            st.update({"new": age == 0, "age": age, "cool": cool, "from": s["lap_start"], "to": s["lap_end"]})
        import bisect
        iv = [] if practice else get(f"intervals?session_key={RACE}&driver_number={num}")
        ivs = sorted(((P(x["date"]).timestamp(), x["interval"]) for x in iv if isinstance(x.get("interval"), (int, float))), key=lambda z: z[0])
        def traf(l):  # distacco mediano dall'auto davanti durante il giro (s), per segnalare il traffico
            if not l.get("date_start") or not l.get("lap_duration"): return None
            t0 = P(l["date_start"]).timestamp(); t1 = t0 + l["lap_duration"]
            v = [z[1] for z in ivs[bisect.bisect_left(ivs, (t0, -1)):bisect.bisect_right(ivs, (t1, 1e9))]]
            return round(statistics.median(v), 1) if v else None
        every = [[l["lap_number"], round(l["lap_duration"], 3) if l.get("lap_duration") else None, (comp_of(l["lap_number"]) or "?")[0], 1 if (l.get("is_pit_out_lap") or (l["lap_number"] + 1) in pit_laps) else 0, traf(l)] for l in L]
        rows.append({"code": d["name_acronym"], "name": d["full_name"].title(), "team": d["team_name"], "color": "#" + d["team_colour"],
            "pos": res.get(num, {}).get("position"), "avg": round(statistics.mean(ds), 3), "median": round(statistics.median(ds), 3), "best": round(ds[0], 3), "top5": round(statistics.mean(ds[:5]), 3),
            "clean": len(clean), "stints": sts, "laps": every})
    rows.sort(key=lambda r: r["avg"])
    # rapporto passo bagnato/asciutto dalla stessa gara (se ci sono giri su intermedie)
    wet = [l["lap_duration"] for l in laps if l.get("lap_duration") and not l.get("is_pit_out_lap") and l["lap_number"] > 1 and
           any(s["driver_number"] == l["driver_number"] and s["lap_start"] <= l["lap_number"] <= (s["lap_end"] or 999) and s["compound"] == "INTERMEDIATE" for s in stints)]
    dry = [l["lap_duration"] for l in laps if l.get("lap_duration") and not l.get("is_pit_out_lap") and l["lap_number"] > 1 and
           any(s["driver_number"] == l["driver_number"] and s["lap_start"] <= l["lap_number"] <= (s["lap_end"] or 999) and s["compound"] in ("SOFT", "MEDIUM", "HARD") for s in stints)]
    ratio = None
    if len(wet) > 30 and len(dry) > 30:
        ratio = {"inter_median": round(statistics.median(wet), 3), "dry_median": round(statistics.median(dry), 3), "ratio": round(statistics.median(wet) / statistics.median(dry), 3)}
    if not rows: print("  passo: nessun long run utile, tengo quello precedente"); return False
    save("pace.json", {"session": {"key": RACE, "name": sess["session_name"], "year": sess["year"], "circuit": sess["circuit_short_name"], "country": sess["country_name"], "date": sess["date_start"][:10]}, "wet_ratio": ratio, "drivers": rows})
    print("  ok pace.json", len(rows), "piloti", ratio)
    return True


def team_bests(session):
    dr = drivers_of(session); laps = get(f"laps?session_key={session}"); teams = {}
    for l in laps:
        d = dr.get(l["driver_number"])
        if not d: continue
        t = teams.setdefault(d["team_name"], {"team": d["team_name"], "color": "#" + d["team_colour"], "s": [None, None, None], "lap": None})
        for i, k in enumerate(("duration_sector_1", "duration_sector_2", "duration_sector_3")):
            v = l.get(k)
            if v and (t["s"][i] is None or v < t["s"][i]["t"]): t["s"][i] = {"t": round(v, 3), "d": d["name_acronym"]}
        v = l.get("lap_duration")
        if v and not l.get("is_pit_out_lap") and (t["lap"] is None or v < t["lap"]["t"]): t["lap"] = {"t": round(v, 3), "d": d["name_acronym"]}
    rows = []
    for t in teams.values():
        if None in t["s"] or t["lap"] is None: continue
        t["ideal"] = round(sum(x["t"] for x in t["s"]), 3); rows.append(t)
    rows.sort(key=lambda r: r["ideal"])
    return rows


def supers():
    """Super times: i migliori settori di ogni team in TUTTO il weekend (prove libere + qualifiche), per ogni GP 2026 gia' disputato
    + lo stesso weekend dell'anno scorso sulla pista in corso. I risultati per sessione sono in cache (_sup_cache.json)."""
    print("Super times per weekend")
    now = datetime.now().astimezone()
    names = ("Practice 1", "Practice 2", "Practice 3", "Qualifying", "Sprint Qualifying", "Sprint Shootout")
    sess = [x for x in get("sessions?year=2026") if x["session_name"] in names and P(x["date_end"]) < now]
    ref = []
    if CFG.get("circuit") and CFG.get("ref_year"):
        ref = [x for x in get(f"sessions?year={CFG['ref_year']}&circuit_short_name={CFG['circuit'].replace(' ', '%20')}") if x["session_name"] in names]
    cf = OUT / "_sup_cache.json"
    try: cache = json.loads(cf.read_text(encoding="utf-8"))
    except Exception: cache = {}
    groups = {}
    for x in ref + sess:
        k = str(x["session_key"])
        if k not in cache:
            try:
                cache[k] = team_bests(x["session_key"]); cf.write_text(json.dumps(cache), encoding="utf-8")
            except Exception as e:
                print("   salto", k, x["session_name"], e)
                if now - P(x["date_start"]) > timedelta(days=7): cache[k] = []; cf.write_text(json.dumps(cache), encoding="utf-8")  # vecchia e irraggiungibile: non riprovare
                continue
        g = groups.setdefault(x["meeting_key"], {"year": x["year"], "circuit": x["circuit_short_name"], "country": x["country_name"], "date": x["date_start"][:10], "teams": {}, "sessions": [], "key": x["session_key"]})
        g["date"] = min(g["date"], x["date_start"][:10]); g["sessions"].append(x["session_name"])
        for t in cache[k]:
            c = g["teams"].setdefault(t["team"], {"team": t["team"], "color": t["color"], "s": [None, None, None], "lap": None})
            for i in range(3):
                if t["s"][i] and (c["s"][i] is None or t["s"][i]["t"] < c["s"][i]["t"]): c["s"][i] = t["s"][i]
            if t["lap"] and (c["lap"] is None or t["lap"]["t"] < c["lap"]["t"]): c["lap"] = t["lap"]
    out = []
    for g in groups.values():
        rows = []
        for t in g["teams"].values():
            if None in t["s"] or t["lap"] is None: continue
            t["ideal"] = round(sum(v["t"] for v in t["s"]), 3); rows.append(t)
        if not rows: continue
        rows.sort(key=lambda r: r["ideal"]); out.append({"key": g["key"], "year": g["year"], "circuit": g["circuit"], "country": g["country"], "date": g["date"], "sessions": g["sessions"], "teams": rows})
    first = [c for c in out if c["year"] != 2026]; rest = sorted([c for c in out if c["year"] == 2026], key=lambda c: c["date"], reverse=True)
    save("supertimes.json", {"circuits": first + rest})
    print("  ok supertimes.json", len(first + rest), "weekend")
    return True


def form():
    """ultima qualifica 2026 conclusa: pilota, team di quest'anno e miglior tempo (serve alle previsioni)"""
    q = CFG.get("form_quali")
    if not q: return
    sess = get(f"sessions?session_key={q}")[0]; dr = drivers_of(q); out = []
    for r in get(f"session_result?session_key={q}"):
        d = dr.get(r["driver_number"]); du = r.get("duration"); t = [x for x in du if x] if isinstance(du, list) else []
        if d and t: out.append({"code": d["name_acronym"], "team": d["team_name"], "time": round(t[-1], 3), "pos": r.get("position")})
    save("form.json", {"session": {"circuit": sess["circuit_short_name"], "date": sess["date_start"][:10]}, "drivers": out})
    print("  ok form.json", len(out))
    return True


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    fn = {"circuit": circuit, "lasvegas": circuit, "pace": pace, "quali": lambda: tel_session(QUALI), "form": form, "super": supers}
    for w in WHICH: fn[w]()
