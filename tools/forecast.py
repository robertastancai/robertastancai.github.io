#!/usr/bin/env python3
"""Indicatori per i pronostici, calcolati sui dati 2026 (tempi di tutti i giri + telemetria): sito/data/forecast.json

Per ogni team e pilota:
  quali   distacco % dal poleman, media pesata delle ultime 6 qualifiche
  race    distacco % del passo gara (mediana dei giri puliti su slick) dal migliore, ultime 6 gare
  deg     degrado medio %/giro sugli stint slick di almeno 10 giri
  grain   quota di stint con graining (i primi 10 giri sopra il trend per 3+ giri di fila)
  drop    quota di stint con calo netto a fine stint
  weekend distacco % del weekend in corso: qualifiche, prove libere (miglior giro) e long run (passo su stint slick)
  vmax    velocita massima dalla telemetria del weekend in corso (km/h)
Uso: python tools/forecast.py
"""
import json, statistics
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "sito" / "data"
SLICK = ("S", "M", "H")
LAST = 6


def load(p, d=None):
    try: return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception: return d


def sessions(year):
    out = []
    for f in (D / "times").glob("*.json"):
        if f.name == "index.json" or f.name.startswith("_"): continue
        d = load(f)
        if d and d["s"]["year"] == year: out.append(d)
    return sorted(out, key=lambda d: d["s"]["date"])


def stints(laps):
    """gli stint slick di un pilota: giri consecutivi con la stessa mescola, senza giri box; solo giri puliti"""
    res, cur = [], []
    for n, t, pit, comp in sorted(laps, key=lambda l: l[0]):
        if pit == "o" or (cur and comp != cur[-1][3]):
            if cur: res.append(cur)
            cur = []
        if pit == "i": cur.append([n, t, pit, comp]); res.append(cur); cur = []; continue
        cur.append([n, t, pit, comp])
    if cur: res.append(cur)
    return res


def clean(st):
    ts = [l for l in st if l[1] and l[2] == "" and l[0] > 1 and l[3] in SLICK]
    if not ts: return []
    ref = min(l[1] for l in ts)
    return [l for l in ts if l[1] <= ref * 1.07]


def analyse_stint(c):
    """pendenza (s/giro), graining, calo: stessa logica della tabella giro per giro"""
    n = len(c)
    xs = [l[0] for l in c]; ys = [l[1] for l in c]; mx, my = sum(xs) / n, sum(ys) / n
    den = sum((x - mx) ** 2 for x in xs) or 1
    sl = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / den
    fit = lambda x: my + sl * (x - mx); r = lambda l: l[1] / fit(l[0]) - 1
    first = c[0][0]; run, grain = [], False
    for l in c:
        if l[0] - first >= 10: break
        if r(l) > .005: run.append(l)
        else:
            if len(run) >= 3: grain = True
            run = []
    if len(run) >= 3: grain = True
    late = [l for l in c if l[0] >= first + int((c[-1][0] - first) * .6)]
    drop = any(.008 < r(late[i]) < .03 and r(late[i + 1]) > .008 for i in range(len(late) - 1))
    return sl / my * 100, grain, drop


def wmean(vals):
    """media pesata: le gare piu recenti pesano di piu"""
    if not vals: return None
    w = [0.8 ** (len(vals) - 1 - i) for i in range(len(vals))]
    return sum(v * k for v, k in zip(vals, w)) / sum(w)


def main():
    ses = sessions(2026)
    teams, drivers = {}, {}
    ev = lambda: {"quali": [], "race": [], "deg": [], "grain": [], "drop": []}
    # ---- qualifiche
    for d in [x for x in ses if x["s"]["name"] == "Qualifying"][-LAST:]:
        best = min((r["best"] for r in d["drivers"] if r["best"]), default=None)
        if not best: continue
        by = {}
        for r in d["drivers"]:
            if not r["best"]: continue
            g = (r["best"] / best - 1) * 100
            drivers.setdefault(r["code"], dict(ev(), team=r["team"]))["quali"].append(g); by.setdefault(r["team"], []).append(g)
        for t, g in by.items(): teams.setdefault(t, ev())["quali"].append(sum(g) / len(g))
    # ---- gare: passo, degrado, graining
    for d in [x for x in ses if x["s"]["name"] == "Race"][-LAST:]:
        med = {}; dets = {}
        for r in d["drivers"]:
            sl = [clean(st) for st in stints(r["laps"])]; sl = [c for c in sl if len(c) >= 6]
            allc = [l[1] for c in sl for l in c]
            if len(allc) < 10: continue
            med[r["code"]] = (statistics.median(allc), r["team"])
            for c in sl:
                if len(c) >= 10:
                    deg, grain, drop = analyse_stint(c); dets.setdefault(r["code"], []).append((deg, grain, drop, r["team"]))
        if not med: continue
        bm = min(v[0] for v in med.values()); by = {}
        for code, (m, team) in med.items():
            g = (m / bm - 1) * 100
            drivers.setdefault(code, dict(ev(), team=team))["race"].append(g); by.setdefault(team, []).append(g)
        for t, g in by.items(): teams.setdefault(t, ev())["race"].append(sum(g) / len(g))
        for code, lst in dets.items():
            team = lst[0][3]
            for deg, grain, drop, _ in lst:
                for tgt in (drivers.setdefault(code, dict(ev(), team=team)), teams.setdefault(team, ev())):
                    tgt["deg"].append(deg); tgt["grain"].append(1 if grain else 0); tgt["drop"].append(1 if drop else 0)
    # ---- weekend in corso
    wk = load(D / "weekend.json", {}); wkey = wk.get("meeting_key"); wend = {}
    cur = [x for x in ses if x["s"]["meeting"] == wkey]
    vmax = {}
    for x in cur:
        nm = x["s"]["name"]
        if nm in ("Practice 1", "Practice 2", "Practice 3", "Qualifying", "Sprint Qualifying", "Sprint Shootout"):
            best = min((r["best"] for r in x["drivers"] if r["best"]), default=None)
            if best:
                by = {}
                for r in x["drivers"]:
                    if r["best"]: by.setdefault(r["team"], []).append((r["best"] / best - 1) * 100)
                for t, g in by.items(): wend.setdefault(t, {}).setdefault("quali" if nm in ("Qualifying", "Sprint Qualifying", "Sprint Shootout") else "fp", []).append(min(g))
        if nm.startswith("Practice") or nm == "Sprint":  # long run: stint slick di almeno 6 giri puliti
            lr = {}
            for r in x["drivers"]:
                best_c = None
                for st in stints(r["laps"]):
                    c = clean(st)
                    if len(c) >= 6 and (best_c is None or len(c) > len(best_c)): best_c = c
                if best_c: lr[r["code"]] = (statistics.median(l[1] for l in best_c[1:]), r["team"])
            if lr:
                b0 = min(v[0] for v in lr.values()); by = {}
                for code, (m, t) in lr.items(): by.setdefault(t, []).append((m / b0 - 1) * 100)
                for t, g in by.items(): wend.setdefault(t, {}).setdefault("long", []).append(min(g))
    for f in (D / "tel").glob("*/index.json"):  # velocita massima dalla telemetria del weekend
        ix = load(f)
        if not ix or ix["session"]["year"] != 2026 or ix["session"]["circuit"] != wk.get("circuit"): continue
        for code, v in ix["drivers"].items():
            dd = load(f.parent / f"{code}.json")
            if not dd: continue
            top = max((max(s for s in l["tel"]["speed"] if s is not None) for l in dd["laps"] if l["tel"]["speed"]), default=None)
            if top: vmax[v["team"]] = max(vmax.get(v["team"], 0), top)
    # ---- riassunto
    def summ(e):
        mean = lambda a: round(sum(a) / len(a), 3) if a else None
        return {"quali": round(wmean(e["quali"]), 3) if e["quali"] else None, "race": round(wmean(e["race"]), 3) if e["race"] else None,
                "deg": mean(e["deg"]), "grain": round(sum(e["grain"]) / len(e["grain"]), 2) if e["grain"] else None, "drop": round(sum(e["drop"]) / len(e["drop"]), 2) if e["drop"] else None,
                "stints": len(e["deg"])}
    out_t = {t: summ(e) for t, e in teams.items()}
    for t, w in wend.items():
        out_t.setdefault(t, {})["weekend"] = {k: round(sum(v) / len(v), 3) for k, v in w.items()}  # media tra le sessioni del weekend
    for t, v in vmax.items(): out_t.setdefault(t, {})["vmax"] = v
    out_d = {c: dict(summ(e), team=e["team"]) for c, e in drivers.items()}
    races = [{"circuit": x["s"]["circuit"], "date": x["s"]["date"]} for x in ses if x["s"]["name"] == "Race"][-LAST:]
    (D / "forecast.json").write_text(json.dumps({"updated": __import__("datetime").datetime.now().isoformat(timespec="minutes"), "weekend": wk.get("circuit"), "races": races, "teams": out_t, "drivers": out_d}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("ok forecast:", len(out_t), "team,", len(out_d), "piloti,", len(races), "gare")


if __name__ == "__main__":
    main()
