#!/usr/bin/env python3
"""Previsioni meteo del weekend in corso per ogni sessione F1 (Open-Meteo, gratuito, senza chiave) -> sito/data/weather.json
Legge pista/coordinate da sito/data/weekend.json e gli orari da sito/data/schedule.json (ora locale). Uso: python tools/fetch_weather.py
"""
import json, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "sito" / "data"
wk = json.loads((D / "weekend.json").read_text(encoding="utf-8"))
sc = json.loads((D / "schedule.json").read_text(encoding="utf-8"))
if not wk.get("lat"):
    raise SystemExit("coordinate mancanti per " + wk.get("circuit", "?"))
q = urllib.parse.urlencode({"latitude": wk["lat"], "longitude": wk["lon"], "timezone": wk["tz"], "forecast_days": 10,
                            "hourly": "temperature_2m,precipitation_probability,precipitation,relative_humidity_2m,wind_speed_10m,cloud_cover,weather_code"})
h = json.load(urllib.request.urlopen("https://api.open-meteo.com/v1/forecast?" + q, timeout=30))["hourly"]
idx = {t: i for i, t in enumerate(h["time"])}
out = []
for r in sc["rows"]:
    if not r.get("name"): continue  # solo le sessioni F1 vere
    st = datetime.fromisoformat(f"{r['d']}T{r['s']}"); vals = []
    for k in range(3):  # prime 3 ore della sessione
        key = (st + timedelta(hours=k)).strftime("%Y-%m-%dT%H:00")
        if key in idx: vals.append(idx[key])
    if not vals: continue
    avg = lambda f, n=1: round(sum(h[f][i] for i in vals) / len(vals), n)
    out.append({"name": r["name"], "local": f"{r['d']}T{r['s']}", "temp": avg("temperature_2m"), "rain_prob": max(h["precipitation_probability"][i] for i in vals),
                "rain_mm": round(sum(h["precipitation"][i] for i in vals), 1), "humidity": avg("relative_humidity_2m", 0), "wind": avg("wind_speed_10m"),
                "cloud": avg("cloud_cover", 0), "code": h["weather_code"][vals[0]]})
(D / "weather.json").write_text(json.dumps({"updated": datetime.now(timezone.utc).isoformat(timespec="minutes"), "source": "Open-Meteo", "sessions": out}, separators=(",", ":")), encoding="utf-8")
print("ok", len(out), "sessioni")
