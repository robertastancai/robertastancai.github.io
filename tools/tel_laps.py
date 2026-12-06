#!/usr/bin/env python3
"""Telemetria di TUTTI i giri cronometrati di una sessione, per pilota.

Per ogni pilota scarica una sola volta car_data e location dell'intera sessione (a finestre di 20 minuti), poi ritaglia
ogni giro e lo ricampiona sulla distanza. Ogni giro e' marcato:
  best      miglior giro del pilota nella sessione (tra i giri non cool)
  cool      giro di uscita/rientro dai box o molto lento
  traffic   un'altra auto a meno di 70 m per almeno 3 secondi (dalle posizioni di tutte le auto)
  incident  giro di un incidente (collisione/testacoda dai messaggi della direzione gara), anche se non finito
Scrive sito/data/tel/<key>/index.json (giri di tutti, leggero) e sito/data/tel/<key>/<CODICE>.json (telemetria dei giri).
Uso: python tools/tel_laps.py <session_key>
"""
import bisect, json, math, re, sys
from datetime import timedelta
from pathlib import Path

sys.argv = [sys.argv[0]] + sys.argv[1:2]
import fetch_data as fd  # noqa: E402

N = 300
NEAR = 700          # 70 m (le coordinate di OpenF1 sono in 1/10 di metro)
NEAR_S = 3.0        # secondi minimi con un'auto vicina
DT = 0.5
INC_RX = re.compile(r"INCIDENT INVOLVING CARS? (\d+) \((\w+)\)(?: AND (\d+) \((\w+)\))?.*?(COLLISION|SPUN|CRASH|CONTACT)", re.I)


def rng(endpoint, key, num, t0, t1):
    """car_data / location a finestre di 20 minuti"""
    out, a = [], t0
    while a < t1:
        b = min(a + timedelta(minutes=20), t1)
        out += fd.get(f"{endpoint}?session_key={key}&driver_number={num}&date>={fd.ISO(a)}&date<={fd.ISO(b)}")
        a = b
    return out


def interp(ts, vs, t):
    i = bisect.bisect_left(ts, t)
    if i <= 0: return vs[0]
    if i >= len(ts): return vs[-1]
    t0, t1 = ts[i - 1], ts[i]
    return vs[i - 1] if t1 == t0 else vs[i - 1] + (vs[i] - vs[i - 1]) * (t - t0) / (t1 - t0)


def lap_tel(cts, cv, lts, lx, ly, t0, dur, span=None):
    """un giro ricampionato sulla distanza (N punti); con span, un giro incompleto finisce dove finiscono i dati"""
    lo, hi = bisect.bisect_left(cts, t0 - 1), bisect.bisect_right(cts, t0 + dur + 1)
    if hi - lo < 8: return None, 0, None
    ct = [x - t0 for x in cts[lo:hi]]; cc = cv[lo:hi]
    a, b = bisect.bisect_left(lts, t0 - 1), bisect.bisect_right(lts, t0 + dur + 1)
    if b - a < 8: return None, 0, None
    lt = [x - t0 for x in lts[a:b]]; xs_, ys_ = lx[a:b], ly[a:b]
    col = lambda k: [c[k] for c in cc]
    sp, th_, br, gr, rp, dr = col(0), col(1), col(2), col(3), col(4), col(5)
    steps = 500; ts = [dur * i / steps for i in range(steps + 1)]; dist = [0.0]
    for i in range(1, steps + 1):
        dist.append(dist[-1] + (interp(ct, sp, ts[i]) + interp(ct, sp, ts[i - 1])) / 7.2 * (ts[i] - ts[i - 1]))
    total = dist[-1]; span = span or total; j = 0
    out = {k: [] for k in ("t", "speed", "throttle", "brake", "gear", "rpm", "drs")}; X, Y = [], []
    for k in range(N):
        tg = span * k / (N - 1)
        if tg > total:
            for kk in out: out[kk].append(None)
            X.append(None); Y.append(None); continue
        while j < steps - 1 and dist[j + 1] < tg: j += 1
        f = min(max((tg - dist[j]) / ((dist[j + 1] - dist[j]) or 1), 0), 1); t = ts[j] + (ts[j + 1] - ts[j]) * f
        out["t"].append(int(round(t * 1000))); out["speed"].append(int(round(interp(ct, sp, t)))); out["throttle"].append(int(round(interp(ct, th_, t))))
        out["brake"].append(1 if interp(ct, br, t) > 50 else 0); out["gear"].append(int(round(interp(ct, gr, t)))); out["rpm"].append(int(round(interp(ct, rp, t) / 10)))
        out["drs"].append(1 if interp(ct, dr, t) > .5 else 0); X.append(round(interp(lt, xs_, t))); Y.append(round(interp(lt, ys_, t)))
    M = sum(1 for v in out["t"] if v is not None)
    if M < 20: return None, 0, None
    xs, ys = X[:M], Y[:M]; th = []; w = 4
    for i in range(M):
        p, q = max(0, i - w), min(M - 1, i + w); th.append(math.atan2(ys[q] - ys[p], xs[q] - xs[p]))
    for i in range(1, M): th[i] = th[i - 1] + math.atan2(math.sin(th[i] - th[i - 1]), math.cos(th[i] - th[i - 1]))
    ds = span / (N - 1); glat, steer = [], []
    for i in range(M):
        p, q = max(0, i - w), min(M - 1, i + w); kk = (th[q] - th[p]) / (((q - p) * ds) or 1); v = out["speed"][i] / 3.6
        glat.append(max(-7, min(7, v * v * kk / 9.81))); steer.append(max(-40, min(40, math.degrees(math.atan(3.4 * kk)))))
    sm = lambda arr, mul: [int(round(sum(arr[max(0, i - 2):i + 3]) / len(arr[max(0, i - 2):i + 3]) * mul)) for i in range(len(arr))] + [None] * (N - len(arr))
    out["steer"] = sm(steer, 10); out["glat"] = sm(glat, 100)  # gradi*10, G*100
    return out, total, (X, Y)


def run(key):
    print("Giri della sessione", key)
    sess = fd.get(f"sessions?session_key={key}")[0]; kind = sess["session_name"]
    dr = fd.drivers_of(key); stints = fd.get(f"stints?session_key={key}")
    inc = {}
    if kind in ("Race", "Sprint"):
        for m in fd.get(f"race_control?session_key={key}"):
            msg = m.get("message", "")
            if "FIA STEWARDS" in msg.upper() or not m.get("lap_number"): continue
            x = INC_RX.search(msg)
            if x:
                for num in [int(x.group(1))] + ([int(x.group(3))] if x.group(3) else []): inc.setdefault(num, set()).add(m["lap_number"])
    # ---- 1. scarico di ogni pilota
    D = {}
    for num, d in dr.items():
        laps = [l for l in fd.get(f"laps?session_key={key}&driver_number={num}") if l.get("date_start")]
        if not laps: continue
        t0 = fd.P(laps[0]["date_start"]); lastl = laps[-1]
        t1 = fd.P(lastl["date_start"]) + timedelta(seconds=lastl.get("lap_duration") or 140)
        car = rng("car_data", key, num, t0 - timedelta(seconds=2), t1 + timedelta(seconds=2)); loc = rng("location", key, num, t0 - timedelta(seconds=2), t1 + timedelta(seconds=2))
        if len(car) < 50 or len(loc) < 50: continue
        car.sort(key=lambda c: c["date"]); loc.sort(key=lambda c: c["date"])
        D[num] = {"d": d, "laps": laps,
                  "cts": [fd.P(c["date"]).timestamp() for c in car], "cv": [(c["speed"], c["throttle"], 100 if c["brake"] else 0, c["n_gear"], c["rpm"], 1 if c["drs"] in (10, 12, 14) else 0) for c in car],
                  "lts": [fd.P(c["date"]).timestamp() for c in loc], "lx": [c["x"] for c in loc], "ly": [c["y"] for c in loc]}
        print("  scaricato", d["name_acronym"], len(laps), "giri")
    if not D: return 0
    # ---- 2. posizioni di tutte le auto su una griglia comune (per il traffico)
    T0 = min(v["lts"][0] for v in D.values()); T1 = max(v["lts"][-1] for v in D.values()); G = int((T1 - T0) / DT) + 1
    grid = {}
    for num, v in D.items():
        gx = [None] * G; gy = [None] * G; gs = [0] * G; a, b = v["lts"][0], v["lts"][-1]
        for i in range(G):
            t = T0 + i * DT
            if t < a or t > b: continue
            gx[i] = interp(v["lts"], v["lx"], t); gy[i] = interp(v["lts"], v["ly"], t); gs[i] = interp(v["cts"], [c[0] for c in v["cv"]], t) if v["cts"][0] <= t <= v["cts"][-1] else 0
        grid[num] = (gx, gy, gs)
    def traffic(num, t0, t1):
        gx, gy, gs = grid[num]; cnt = 0
        for i in range(max(0, int((t0 - T0) / DT)), min(G, int((t1 - T0) / DT) + 1)):
            if gx[i] is None or gs[i] < 60: continue
            for o, (ox, oy, os_) in grid.items():
                if o == num or ox[i] is None or os_[i] < 60: continue
                if (gx[i] - ox[i]) ** 2 + (gy[i] - oy[i]) ** 2 < NEAR * NEAR: cnt += 1; break
        return cnt * DT >= NEAR_S
    # ---- 3. giro per giro
    out_dir = fd.OUT / "tel" / str(key); out_dir.mkdir(parents=True, exist_ok=True)
    index = {"session": {"key": key, "circuit": sess["circuit_short_name"], "country": sess["country_name"], "date": sess["date_start"][:10], "name": kind, "year": sess["year"]},
             "length_m": None, "outline": None, "drivers": {}}
    comp_of = lambda num, n: next(((s["compound"] or "?")[0] for s in stints if s["driver_number"] == num and s["lap_start"] <= n <= (s["lap_end"] or 999)), "?")
    for num, v in D.items():
        d = v["d"]; laps = v["laps"]; by_n = {l["lap_number"]: l for l in laps}
        timed = [l for l in laps if l.get("lap_duration")]
        if not timed: continue
        cand = [l["lap_duration"] for l in timed if not l.get("is_pit_out_lap")]; ref = min(cand) if cand else min(l["lap_duration"] for l in timed)
        def is_cool(l):
            n = l["lap_number"]; nxt = by_n.get(n + 1)
            return bool(l.get("is_pit_out_lap")) or bool(nxt and nxt.get("is_pit_out_lap")) or l["lap_duration"] > ref * 1.12
        pool = [l for l in timed if not is_cool(l)] or timed
        best = min(pool, key=lambda l: l["lap_duration"]); meta, items = [], []
        want = {l["lap_number"] for l in timed} | {n for n in inc.get(num, set()) if n in by_n}
        span = None
        for n in sorted(want):
            l = by_n[n]; incident = n in inc.get(num, set()); dur = l.get("lap_duration")
            if not dur:
                nx = by_n.get(n + 1); dur = min(140.0, (fd.P(nx["date_start"]) - fd.P(l["date_start"])).total_seconds()) if nx else 140.0
            t0 = fd.P(l["date_start"]).timestamp()
            tel, total, xy = lap_tel(v["cts"], v["cv"], v["lts"], v["lx"], v["ly"], t0, dur, span=span if (incident and not l.get("lap_duration")) else None)
            if l is best and tel and total:
                span = total
                if index["length_m"] is None: index["length_m"] = round(total); index["outline"] = {"x": xy[0], "y": xy[1]}
            if not tel: continue
            flag = "incident" if incident else "best" if l is best else "cool" if l.get("lap_duration") and is_cool(l) else "traffic" if traffic(num, t0, t0 + dur) else ""
            comp = comp_of(num, n)
            meta.append([n, round(l["lap_duration"], 3) if l.get("lap_duration") else None, flag, comp])
            items.append({"n": n, "time": round(l["lap_duration"], 3) if l.get("lap_duration") else None, "flag": flag, "comp": comp,
                          "sectors": [l.get("duration_sector_1"), l.get("duration_sector_2"), l.get("duration_sector_3")], "tel": tel})
        if not items: continue
        code = d["name_acronym"]
        index["drivers"][code] = {"name": d["full_name"].title(), "team": d["team_name"], "color": "#" + d["team_colour"], "number": num, "best": best["lap_number"], "laps": meta}
        (out_dir / f"{code}.json").write_text(json.dumps({"code": code, "laps": items}, separators=(",", ":")), encoding="utf-8")
        print("  giri", code, len(items))
    fd.save(f"tel/{key}/index.json", index)
    return len(index["drivers"])


if __name__ == "__main__":
    run(int(sys.argv[1]))
