#!/usr/bin/env python3
"""Notizie F1 + foto libere.

1. Legge i feed RSS pubblici di testate note: titolo, breve estratto, link all'articolo, data (NIENTE immagini delle testate).
2. Capisce di chi/che cosa parla ogni notizia (pilota, team, pista) con regole semplici.
3. Cerca su Wikimedia Commons una foto con licenza libera (CC BY, CC BY-SA, CC0, pubblico dominio), controlla la licenza,
   la scarica in sito/news-img/ e salva autore, licenza e link per il credito.
4. Scrive sito/data/news.json. Le notizie senza foto usano una grafica generata dalla pagina.

Uso: python tools/fetch_news.py
"""
import hashlib, html, json, re, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA, IMGDIR = ROOT / "sito" / "data", ROOT / "sito" / "news-img"
UA = "F1PortalNewsPhotos/1.0 (non-commercial hobby project; reads Wikimedia Commons API)"

FEEDS = [  # (nome, url, lingua)
    ("Motorsport.com IT", "https://it.motorsport.com/rss/f1/news/", "it"),
    ("Motorsport.com", "https://www.motorsport.com/rss/f1/news/", "en"),
    ("Autosport", "https://www.autosport.com/rss/f1/news/", "en"),
    ("BBC Sport", "https://feeds.bbci.co.uk/sport/formula1/rss.xml", "en"),
    ("The Race", "https://www.the-race.com/feed/", "en"),
    ("RaceFans", "https://www.racefans.net/feed/", "en"),
]
MAX_PER_SOURCE = 14
NS = {"c": "http://purl.org/rss/1.0/modules/content/"}
RUMOR = re.compile(r"reportedly|rumou?r|voci|indiscrezion|secondo (?:quanto|fonti)|could|potrebbe|linked|trattativ|source", re.I)
TECH = re.compile(r"upgrade|aggiorn|turbo|engine|motore|power unit|floor|ala |wing|tyre|gomm|pirelli|regolament|regulation|livery|livrea", re.I)
TEAMS = [  # (regex nel testo, nome, colore, parola da trovare nel titolo del file)
    (r"mclaren", "McLaren", "#ff8000", "mclaren"), (r"mercedes", "Mercedes", "#27f4d2", "mercedes"),
    (r"ferrari", "Ferrari", "#e8002d", "ferrari"), (r"red bull", "Red Bull", "#3671c6", "red bull"),
    (r"aston martin", "Aston Martin", "#229971", "aston martin"), (r"williams", "Williams", "#64c4ff", "williams"),
    (r"alpine", "Alpine", "#ff87bc", "alpine"), (r"haas", "Haas", "#b6babd", "haas"),
    (r"racing bulls|visa cash app|\brb\b", "Racing Bulls", "#6692ff", "racing bulls"),
    (r"\baudi\b", "Audi", "#f50537", "audi"), (r"cadillac", "Cadillac", "#aab1b9", "cadillac"),
]
CIRCUITS = {"las vegas": "Las Vegas", "monza": "Monza", "interlagos": "Interlagos", "silverstone": "Silverstone", "monaco": "Monaco",
            "spa": "Spa-Francorchamps", "suzuka": "Suzuka", "singapore": "Marina Bay", "abu dhabi": "Yas Marina", "yas marina": "Yas Marina",
            "lusail": "Lusail", "qatar": "Lusail", "austin": "Circuit of the Americas", "mexico": "Hermanos Rodriguez", "baku": "Baku City Circuit",
            "zandvoort": "Zandvoort", "hungaroring": "Hungaroring", "barcelona": "Barcelona-Catalunya", "jeddah": "Jeddah", "miami": "Miami International Autodrome",
            "melbourne": "Albert Park", "shanghai": "Shanghai", "montreal": "Gilles Villeneuve", "imola": "Imola", "bahrain": "Bahrain International Circuit", "spielberg": "Red Bull Ring"}
LIGHT_BL = ("logo", "signature", "cartoon", "drawing", "poster", "toy", "replica", "lego", "nascar", "indycar", "motogp", "motorcycle", "lawn", "boat", "aircraft")
ALLOWED = re.compile(r"^(CC BY(-SA)? [0-9.]+|CC0.*|Public domain.*|PD.*|Attribution.*)$", re.I)


def clean(t, n=120):
    t = re.sub(r"<[^>]+>", " ", html.unescape(t or ""))
    t = re.sub(r"\s+", " ", t).strip()
    return t if len(t) <= n else t[:n].rsplit(" ", 1)[0] + "…"


def http(url, binary=False):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for _ in range(4):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                d = r.read(); return d if binary else json.loads(d)
        except Exception:
            time.sleep(3)
    return None


def commons(query, must, n=4, strict=False, light=False, ctx=None, miny=None, nmax=40):
    """foto libere su Wikimedia Commons: controlla licenza, formato, soggetto"""
    time.sleep(0.5)
    q = urllib.parse.urlencode({"action": "query", "format": "json", "generator": "search", "gsrsearch": query + " filetype:bitmap", "gsrnamespace": 6, "gsrlimit": nmax,
                                "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 800,
                                "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|DateTimeOriginal|ImageDescription|Restrictions"})
    d = http("https://commons.wikimedia.org/w/api.php?" + q)
    pages = sorted(((d or {}).get("query", {}).get("pages", {})).values(), key=lambda p: p.get("index", 99))
    out = []
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]; md = ii.get("extmetadata") or {}
        title = p.get("title", "").lower(); lic = (md.get("LicenseShortName") or {}).get("value", "")
        w, h = ii.get("width", 0), ii.get("height", 1)
        if ii.get("mime") not in ("image/jpeg", "image/png") or not ALLOWED.match(lic.strip()): continue
        if w < 1000 or not 1.25 <= w / h <= 2.3: continue
        if any(b in title for b in (LIGHT_BL if light else ("logo", "signature", "crash", "wreck", "funeral", "cartoon", "drawing", "poster", "safety car", "model", "museum", "toy", "autoseum", "mp4", "replica", "exhibition", "simulator", "indycar", "long beach", "stand ", "booth", "hospitality", "classic", "historic", "vintage", "goodwood", "legends", "dbx", "vantage", "road car", "wmc", " walk", "autograph", "fan zone", "pit lane walk", "paddock", "arrow ", "nascar", "formula e", "formula 2", "formula 3", "motogp"))): continue
        if must and not re.search(must, title, re.I): continue
        if ctx and not re.search(ctx, title, re.I): continue
        year = re.search(r"(20\d\d)", (md.get("DateTimeOriginal") or {}).get("value", "") + title)
        yr = int(year.group(1)) if year else 0
        lo = miny if miny is not None else (2022 if strict else 2018)
        if (yr and yr < lo) or (strict and not yr and miny is None): continue
        artist = re.sub(r"<[^>]+>", "", html.unescape((md.get("Artist") or {}).get("value", ""))).strip() or "autore sconosciuto"
        sc = 0
        if re.search(r"\bgp\b|grand prix|race|qualifying|fp[123]|practice|sprint", title): sc += 2
        sc += (w >= 2400) + (w >= 1600) + (1.4 <= w / h <= 1.8)
        sc += 2 if yr >= 2025 else 1 if yr >= 2023 else 0
        if re.search(r"press|conference|interview|portrait|medal|trophy|garage|podium ceremony|fans?\b", title): sc -= 2
        out.append({"score": sc, "year": yr, "rank": len(out), "title": p["title"], "thumb": ii.get("thumburl"), "page": ii.get("descriptionurl"), "author": artist[:60], "license": lic.strip(),
                    "license_url": (md.get("LicenseUrl") or {}).get("value", "")})
    out.sort(key=lambda c: (-c["score"], c["rank"]))  # le piu belle e recenti per prime
    return out[:n]


def fetch_photos(key, query, must, **kw):
    """scarica (una volta sola) fino a n foto per soggetto; query puo essere una lista"""
    cache = IMGDIR / "index.json"
    idx = json.loads(cache.read_text(encoding="utf-8")) if cache.exists() else {}
    if key in idx and idx[key] and all((IMGDIR / x["file"]).exists() for x in idx[key]): return idx[key]
    n = kw.pop("n", 4); qs = query if isinstance(query, list) else [query]; cands, seen = [], set()
    for q in qs:
        for c in commons(q, must, n=n, strict=not key.startswith("driver:"), **kw):
            if c["title"] not in seen: seen.add(c["title"]); cands.append(c)
        if len(cands) >= n: break
    got = []
    for c in sorted(cands, key=lambda c: -c["score"])[:n]:
        if not c["thumb"]: continue
        ext = ".png" if c["thumb"].lower().endswith(".png") else ".jpg"
        name = hashlib.md5(c["title"].encode()).hexdigest()[:10] + ext
        data = http(c["thumb"], binary=True)
        if not data or len(data) < 5000: continue
        (IMGDIR / name).write_bytes(data)
        got.append({"file": name, "title": c["title"], "page": c["page"], "author": c["author"], "license": c["license"], "license_url": c["license_url"]})
    idx[key] = got; cache.write_text(json.dumps(idx, ensure_ascii=False, indent=1), encoding="utf-8")
    print("  foto", key, len(got))
    return got


# foto "inerenti": se la storia parla di motori, gomme o Dakar, mostra proprio quello
TOPICS = [  # (regex sul titolo, chiave, query, regex nel titolo del file, contesto F1, anno minimo)
    (r"\bv8s?\b|\bv10\b|\bv6\b|power unit|engine|motore|motori|turbo|aduo|combustion|combustione|powertrain|honda|renault engine", "topic:engine",
     ["Formula One engine", "Formula 1 power unit", "Formula One V6 turbo hybrid engine", "Formula One V8 engine", "Ferrari Formula One engine", "Mercedes Formula One engine", "Honda Formula One engine"],
     r"engine|power unit|\bpu\b|v6|v8|v10|turbo|motor", r"formula|f1|grand prix|ferrari|mercedes|renault|honda|cosworth|ilmor|red bull|\bhpp\b|ra6|m1\d|\b0\d{2}\b", 2000),
    (r"tyre|tire|gomm|pirelli|slick|intermediate|full wet", "topic:tyre", ["Pirelli Formula One tyres", "Formula One tyres wet rain", "Pirelli F1 tyre"], r"tyre|tire|pirelli", r"formula|f1|pirelli|grand prix", 2014),
]


def topic_of(title):
    if re.search(r"liver(?:y|ies)|livre[ae]", title, re.I): return None  # le livree si mostrano con l'auto del team
    for rx, key, qs, must, ctx, miny in TOPICS:
        if re.search(rx, title, re.I): return key, qs, must, ctx, miny
    return None


def drivers():
    try:
        t = json.loads((DATA / "telemetry.json").read_text(encoding="utf-8"))["drivers"]
    except Exception:
        return []
    out = []
    for d in t.values():
        parts = d["name"].split(); out.append({"code": d["code"], "name": d["name"], "sur": parts[-1].lower(), "team": d["team"], "color": d["color"]})
    return out


def subject_of(text, drv):
    t = text.lower(); best = None
    for d in drv:
        m = re.search(r"\b" + re.escape(d["sur"]) + r"\b", t)
        if m and (best is None or m.start() < best[0]): best = (m.start(), {"type": "driver", "code": d["code"], "name": d["name"], "team": d["team"], "color": d["color"], "sur": d["sur"]})
    if best: return best[1]
    for rx, name, color, must in TEAMS:
        if re.search(rx, t): return {"type": "team", "name": name, "color": color, "must": must}
    for k, v in CIRCUITS.items():
        if re.search(r"\b" + k + r"\b", t): return {"type": "circuit", "name": v, "color": "#e10600", "key": k}
    return {"type": "generic", "name": "Formula 1", "color": "#e10600"}


BIG = [  # (regex, peso): storie di grande spessore in alto
    (r"\bV8\b|203\d|202[789] (?:regulations?|regolament)|regulations?|regolament|power unit|\bengine|motore|motori", 4),
    (r"liver(?:y|ies)|livre[ae]", 4), (r"aduo|upgrade|aggiorn|turbo", 3), (r"penalt|penalit|grid drop|disqualif|squalific|stewards|commissari", 3),
    (r"contract|signs?\b|signed|confirms?\b|ufficiale|joins?\b|leaves?\b|exit|transfer|line-?up|2027 seat|sostitu", 2), (r"champion|titolo|title", 2),
    (r"las vegas", 2), (r"cadillac|audi|honda|ford|red bull powertrains|acura", 1),
    (r"\bquiz\b|\bpoll\b|podcast|orari tv|how to watch|on this day|featured comment|\bvideo\b|schedule|tv times|spotlight|talking points", -3),
]


def importance(it, now):
    t = (it["title"] + " " + it["excerpt"]).lower()
    sc = sum(w for rx, w in BIG if re.search(rx, t, re.I))
    age = (now - datetime.fromisoformat(it["date"])).total_seconds() / 86400
    return sc + max(0, 3 - age)


CAP = {"regs": 3, "livery": 2, "aduo": 2, "other": 5}
ORDER = {"regs": 0, "livery": 1, "aduo": 2, "other": 3}


def cluster(it):  # tema della storia: evita che 3 testate coprano la stessa cosa
    t = it["title"].lower()
    if re.search(r"v8|203\d|power unit|regolament|new regulations|engine rules|engine regs", t): return "regs"
    if re.search(r"liver(?:y|ies)|livre[ae]", t): return "livery"
    if re.search(r"aduo|turbo|penalt|penalit|grid drop", t): return "aduo"
    return "other"


def main():
    IMGDIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc); items = {}
    old = DATA / "news.json"
    if old.exists():  # tieni le storie importanti dei giorni scorsi: i feed ne mostrano solo le ultime
        try:
            for it in json.loads(old.read_text(encoding="utf-8"))["items"]:
                if (now - datetime.fromisoformat(it["date"])).days <= 8: items[it["url"]] = {k: v for k, v in it.items() if k not in ("photo", "subject", "score")}
        except Exception: pass
    for name, url, lang in FEEDS:
        try:
            root = ET.fromstring(http(url, binary=True))
        except Exception as e:
            print("salto", name, e); continue
        n = 0
        for it in root.iter("item"):
            title = (it.findtext("title") or "").strip(); link = (it.findtext("link") or "").strip()
            if not title or not link: continue
            try: dt = parsedate_to_datetime(it.findtext("pubDate")).astimezone(timezone.utc)
            except Exception: continue
            items[link] = {"title": clean(title, 140), "excerpt": clean(it.findtext("description")), "source": name, "lang": lang, "url": link,
                           "date": dt.isoformat(timespec="minutes"), "kind": "rumor" if RUMOR.search(title) else "tech" if TECH.search(title) else "news"}
            n += 1
            if n >= MAX_PER_SOURCE: break
    allit = list(items.values())
    for it in allit: it["score"] = round(importance(it, now), 1)
    allit.sort(key=lambda x: x["date"], reverse=True); allit.sort(key=lambda x: -x["score"])
    picked, per, seen, cnt = [], {}, set(), {}
    for it in allit:  # le piu importanti, max 4 per testata, senza doppioni evidenti
        key = re.sub(r"[^a-z0-9 ]", "", it["title"].lower())[:40]
        cl = cluster(it); it["topic"] = cl
        if per.get(it["source"], 0) >= 4 or key in seen or cnt.get(cl, 0) >= CAP[cl]: continue
        per[it["source"]] = per.get(it["source"], 0) + 1; cnt[cl] = cnt.get(cl, 0) + 1; seen.add(key); picked.append(it)
        if len(picked) >= 12: break
    items = sorted(picked, key=lambda x: ORDER[x["topic"]])  # sort stabile: dentro il tema resta l'ordine per importanza
    drv = drivers(); used = {}; taken = set()
    GENERIC = ["2026 Grand Prix Formula One car", "2025 Formula One Grand Prix race", "Formula One car on track"]
    def generic():
        for i, q in enumerate(GENERIC):
            ph = fetch_photos(f"generic{i}", q, None)
            if ph: return ph
        return []
    for it in items:
        s = subject_of(it["title"], drv); it["subject"] = {k: v for k, v in s.items() if k in ("type", "code", "name", "team", "color")}
        key, query, must = {"driver": (f"driver:{s.get('code')}", [f"2026 {s.get('team')} {s.get('name')} Grand Prix", f"{s.get('name')} {s.get('team')} Formula One race"], s.get("sur")),
                            "team": (f"team:{s.get('name')}", f"2026 {s.get('name')} Grand Prix", s.get("must")),
                            "circuit": (f"circuit:{s.get('name')}", f"{s.get('name')} Grand Prix Formula One", s.get("key", "").split()[0] if s.get("key") else None),
                            "generic": ("generic", None, None)}[s["type"]]
        tp = topic_of(it["title"]); ph = []
        if tp and s["type"] == "generic":  # se la storia parla di un pilota o di un team si mostra la loro macchina
            key = tp[0]; it["subject"] = {"type": "topic", "name": tp[0].split(":")[1], "color": "#e10600"}
            ph = fetch_photos(tp[0], tp[1], tp[2], ctx=tp[3], miny=tp[4], n=8, light=True)
        if not ph: ph = generic() if s["type"] == "generic" else fetch_photos(key, query, must)
        if not ph and s["type"] == "driver":  # pilota senza foto libere: prova con la sua scuderia
            tm = next((x for x in TEAMS if x[1].lower() in s["team"].lower()), None)
            if tm: ph = fetch_photos(f"team:{tm[1]}", f"2026 {tm[1]} Grand Prix", tm[3])
        if not ph: ph = generic()
        k = used.get(key, 0); used[key] = k + 1
        if ph:
            free = [x for x in ph if x["file"] not in taken]  # ogni notizia una foto diversa
            p = free[0] if free else ph[k % len(ph)]; taken.add(p["file"])
            it["photo"] = {"src": "news-img/" + p["file"], "author": p["author"], "license": p["license"], "license_url": p["license_url"], "page": p["page"]}
    out = {"updated": now.isoformat(timespec="minutes"), "items": items}
    (DATA / "news.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    idx = json.loads((IMGDIR / "index.json").read_text(encoding="utf-8")); keep = {x["file"] for v in idx.values() for x in v} | {"index.json"}
    for f in IMGDIR.iterdir():  # via le foto non piu usate
        if f.name not in keep: f.unlink()
    print("ok", len(items), "notizie,", sum(1 for i in items if i.get("photo")), "con foto libera")


main()
