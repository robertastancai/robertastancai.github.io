/* App senza internet: pagine e Python salvati sul dispositivo. VERSIONE e FILE li scrive tools/pubblica_libro.py */
const APP = "libro-app-16cf861e66", PY = "libro-python-0.26.4";
const FILE = ["./", "index.html", "LICENZA.txt", "app.js", "icona-192.png", "icona-512.png", "lezioni-1.js", "lezioni-2.js", "lezioni-3.js", "manifest.webmanifest", "offline.js", "python.js", "stile.css", "viz.js"];
const BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const PYTHON = ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"].map(f => BASE + f);

self.addEventListener("install", e => e.waitUntil((async () => {
  const app = await caches.open(APP), py = await caches.open(PY);
  await app.addAll(FILE.map(f => new Request(f, { cache: "reload" })));
  for (const u of PYTHON) if (!(await py.match(u))) await py.add(new Request(u, { mode: "cors", credentials: "omit" }));
  await self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("libro-") && k !== APP && k !== PY) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin && !u.href.startsWith(BASE)) return;
  e.respondWith((async () => {
    const r = u.origin === location.origin
      ? await (await caches.open(APP)).match(e.request, { ignoreSearch: true })
      : await (await caches.open(PY)).match(u.href, { ignoreVary: true });
    return r || fetch(e.request);
  })());
});
