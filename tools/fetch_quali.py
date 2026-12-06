#!/usr/bin/env python3
"""Scarica da OpenF1 (API pubblica) il miglior giro di qualifica dei piloti scelti
e salva telemetria + traiettoria in sito/data/quali.json (dati statici: il sito
non chiama nessun servizio esterno).

Uso:  python tools/fetch_quali.py [session_key]
"""
import json, sys, time, urllib.request
from datetime import datetime, timedelta
from pathlib import Path

SESSION = int(sys.argv[1]) if len(sys.argv) > 1 else 11408  # Interlagos, quali 2026
N = 400  # punti per giro (ricampionati sulla distanza)
# duelli: (id, etichetta IT, etichetta EN, pilota A, pilota B)
DUELS = [
    ("top", "Vertice: McLaren vs Mercedes", "Front: McLaren vs Mercedes", "NOR", "RUS"),
    ("ferrari", "Ferrari vs Mercedes", "Ferrari vs Mercedes", "LEC", "ANT"),
    ("mid1", "Centro gruppo: Racing Bulls vs Audi", "Midfield: Racing Bulls vs Audi", "LAW", "HUL"),
    ("mid2", "Centro gruppo: Red Bull vs Haas", "Midfield: Red Bull vs Haas", "HAD", "BEA"),
]

API = "https://api.openf1.org/v1/"


def get(path):
    time.sleep(0.6)  # limite OpenF1: ~3 richieste/s
    for _ in range(6):
        try:
            with urllib.request.urlopen(API + path, timeout=40) as r:
                return json.load(r)
        except Exception as e:  # 429 ecc.
            time.sleep(6)
    raise RuntimeError("OpenF1 non risponde: " + path)


def parse(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "+00:00"


def lap_data(num, target):
    laps = [l for l in get(f"laps?session_key={SESSION}&driver_number={num}")
            if l.get("lap_duration") and not l.get("is_pit_out_lap")]
    # giro valido della fase piu avanzata raggiunta (Q3 > Q2 > Q1), non il minimo assoluto
    best = min(laps, key=lambda l: abs(l["lap_duration"] - target))
    t0 = parse(best["date_start"])
    t1 = t0 + timedelta(seconds=best["lap_duration"])
    q = f"session_key={SESSION}&driver_number={num}&date%3E={iso(t0)}&date%3C={iso(t1)}"
    car = get("car_data?" + q.replace("date%3E", "date>").replace("date%3C", "date<"))
    loc = get("location?" + q.replace("date%3E", "date>").replace("date%3C", "date<"))
    return best, t0, car, loc


def at(series, t, key):
    """interpolazione lineare di series[(sec, ...)] al tempo t"""
    lo, hi = 0, len(series) - 1
    while hi - lo > 1:
        m = (lo + hi) // 2
        if series[m][0] <= t:
            lo = m
        else:
            hi = m
    a, b = series[lo], series[hi]
    if b[0] == a[0]:
        return a[key]
    f = (t - a[0]) / (b[0] - a[0])
    return a[key] + (b[key] - a[key]) * f


def build(num, target):
    best, t0, car, loc = lap_data(num, target)
    dur = best["lap_duration"]
    cs = [((parse(c["date"]) - t0).total_seconds(), c["speed"], c["throttle"],
           100 if c["brake"] else 0, c["n_gear"]) for c in car]
    ls = [((parse(l["date"]) - t0).total_seconds(), l["x"], l["y"]) for l in loc]
    # tempo -> distanza integrando la velocita (km/h -> m/s)
    steps = 1200
    ts = [dur * i / steps for i in range(steps + 1)]
    dist, d = [0.0], 0.0
    for i in range(1, len(ts)):
        v = (at(cs, ts[i], 1) + at(cs, ts[i - 1], 1)) / 2 / 3.6
        d += v * (ts[i] - ts[i - 1])
        dist.append(d)
    total = dist[-1]
    out = {"t": [], "d": [], "speed": [], "throttle": [], "brake": [], "gear": [], "x": [], "y": []}
    j = 0
    for k in range(N):
        target = total * k / (N - 1)
        while j < len(dist) - 2 and dist[j + 1] < target:
            j += 1
        span = dist[j + 1] - dist[j] or 1
        f = min(max((target - dist[j]) / span, 0), 1)
        t = ts[j] + (ts[j + 1] - ts[j]) * f
        out["t"].append(round(t, 3))
        out["d"].append(round(target / total, 4))
        out["speed"].append(round(at(cs, t, 1), 1))
        out["throttle"].append(round(at(cs, t, 2)))
        out["brake"].append(round(at(cs, t, 3)))
        out["gear"].append(round(at(cs, t, 4)))
        out["x"].append(round(at(ls, t, 1)))
        out["y"].append(round(at(ls, t, 2)))
    return {"lap": best["lap_number"], "time": round(dur, 3),
            "sectors": [best.get("duration_sector_1"), best.get("duration_sector_2"),
                        best.get("duration_sector_3")], "length_m": round(total), "tel": out}


def main():
    sess = get(f"sessions?session_key={SESSION}")[0]
    drivers = {d["name_acronym"]: d for d in get(f"drivers?session_key={SESSION}")}
    res = {r["driver_number"]: r for r in get(f"session_result?session_key={SESSION}")}
    cache, duels = {}, []
    for did, it, en, a, b in DUELS:
        for acr in (a, b):
            if acr not in cache:
                print("scarico", acr)
                d = drivers[acr]
                target = [x for x in res[d["driver_number"]]["duration"] if x][-1]
                cache[acr] = build(d["driver_number"], target)
                cache[acr].update(code=acr, name=d["full_name"].title(), team=d["team_name"],
                                  color="#" + d["team_colour"], number=d["driver_number"],
                                  pos=res.get(d["driver_number"], {}).get("position"))
        duels.append({"id": did, "it": it, "en": en, "a": a, "b": b})
    data = {"session": {"name": "Qualifiche", "circuit": sess["circuit_short_name"],
                        "country": sess["country_name"], "date": sess["date_start"][:10],
                        "year": sess["year"], "source": "OpenF1"},
            "drivers": cache, "duels": duels}
    out = Path(__file__).resolve().parent.parent / "sito" / "data" / "quali.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    print("ok", out, out.stat().st_size // 1024, "KB")


main()
