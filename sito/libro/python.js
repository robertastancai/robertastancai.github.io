/* Python vero nel browser (Pyodide) dentro un worker: se un ciclo non finisce mai, lo si spegne. */
(function () {
  "use strict";
  var BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";

  var PY = String.raw`
import sys, io, json, traceback, os, types

FILE = {'poesia.txt': 'Nel mezzo del cammin di nostra vita\nmi ritrovai per una selva oscura\nche la diritta via era smarrita\n',
        'rubrica.txt': 'Marco: 5551234\nLuisa: 5557653\nSara: 5558723\n'}

def _prepara():
    for n, t in FILE.items():
        with open(n, 'w', encoding='utf8') as f: f.write(t)
    os.makedirs('Informatica/Hardware', exist_ok=True)
    os.makedirs('Informatica/Software', exist_ok=True)
    for p in ['Informatica/Hardware/CPU.txt', 'Informatica/Hardware/RAM.txt', 'Informatica/Software/Python.txt']:
        open(p, 'w').close()

def _senza_input(*a):
    raise RuntimeError("Qui input() non si usa: scrivi il valore direttamente in una variabile.")

def _enc(v, visti, liv):
    if v is None or isinstance(v, bool): return {'t': 'bool' if v is not None else 'None', 'v': repr(v)}
    if isinstance(v, (int, float, complex)): return {'t': type(v).__name__, 'v': repr(v)[:40]}
    if isinstance(v, str): return {'t': 'str', 'v': v[:80]}
    if isinstance(v, (types.FunctionType, types.BuiltinFunctionType)): return {'t': 'funzione', 'v': v.__name__ + '()'}
    if isinstance(v, type): return {'t': 'classe', 'v': v.__name__}
    i = id(v)
    if i in visti or liv > 5: return {'t': 'rif', 'v': '↺ ' + type(v).__name__, 'id': i}
    visti = visti | {i}
    e = lambda x: _enc(x, visti, liv + 1)
    if isinstance(v, (list, tuple)):
        return {'t': 'list' if isinstance(v, list) else 'tuple', 'id': i, 'n': len(v), 'e': [e(x) for x in list(v)[:40]]}
    if isinstance(v, (set, frozenset)):
        return {'t': 'set', 'id': i, 'n': len(v), 'e': [e(x) for x in list(v)[:40]]}
    if isinstance(v, dict):
        return {'t': 'dict', 'id': i, 'n': len(v), 'k': [[e(a), e(b)] for a, b in list(v.items())[:40]]}
    if hasattr(v, '__dict__') and not isinstance(v, types.ModuleType):
        return {'t': 'oggetto', 'cls': type(v).__name__, 'id': i, 'k': [[{'t': 'attr', 'v': a}, e(b)] for a, b in list(vars(v).items())[:20]]}
    return {'t': type(v).__name__, 'v': repr(v)[:60]}

def _variabili(d):
    return [[k, _enc(v, frozenset(), 0)] for k, v in list(d.items())
            if k != '_' and not k.startswith(('__', '.')) and not isinstance(v, types.ModuleType)]

def _errore(e):
    riga = None
    if isinstance(e, SyntaxError): riga = e.lineno
    for fr in traceback.extract_tb(e.__traceback__):
        if fr.filename == '<tu>': riga = fr.lineno
    return {'tipo': type(e).__name__, 'msg': str(e), 'riga': riga}

def _esegui(src, test, traccia):
    _prepara()
    out = io.StringIO()
    passi = []
    ns = {'__name__': '__main__', 'input': _senza_input}
    def foto(frame, evento, arg):
        pila = []
        f = frame
        while f is not None and f.f_code.co_filename == '<tu>':
            nome = f.f_code.co_name
            pila.append({'nome': 'programma' if nome == '<module>' else nome,
                         'var': _variabili({k: v for k, v in f.f_locals.items() if k != 'input'})})
            f = f.f_back
        p = {'riga': frame.f_lineno, 'pila': pila[::-1], 'out': out.getvalue()[-2000:], 'ev': evento}
        if evento == 'return' and frame.f_code.co_name != '<module>': p['ret'] = _enc(arg, frozenset(), 0)
        passi.append(p)
    def tr(frame, evento, arg):
        if frame.f_code.co_filename != '<tu>' or len(passi) >= 400: return None
        if evento in ('line', 'return'): foto(frame, evento, arg)
        return tr
    ris = {'passi': passi, 'err': None, 'test': None}
    vecchio = sys.stdout
    sys.stdout = out
    sys.setrecursionlimit(300)
    try:
        codice = compile(src, '<tu>', 'exec')
        if traccia: sys.settrace(tr)
        try: exec(codice, ns)
        finally: sys.settrace(None)
    except BaseException as e:
        ris['err'] = _errore(e)
    ris['out'] = out.getvalue()[-4000:]
    if test and not ris['err']:
        ns['_out'] = out.getvalue()
        ns['_src'] = src
        try:
            sys.stdout = io.StringIO()
            exec(compile(test, '<test>', 'exec'), ns)
            ris['test'] = 'ok'
        except AssertionError as e:
            ris['test'] = str(e) or 'Il risultato non è quello richiesto.'
        except BaseException as e:
            ris['test'] = type(e).__name__ + ': ' + str(e)
    sys.stdout = vecchio
    sys.setrecursionlimit(1000)
    return json.dumps(ris)
`;

  var CORPO = "importScripts('" + BASE + "pyodide.js');" +
    "var py;" +
    "var pronto=loadPyodide({indexURL:'" + BASE + "'}).then(function(p){py=p;py.runPython(" + JSON.stringify(PY) + ");postMessage({pronto:1})}).catch(function(e){postMessage({guasto:String(e)})});" +
    "onmessage=function(m){pronto.then(function(){var f=py.globals.get('_esegui');try{postMessage({id:m.data.id,r:f(m.data.src,m.data.test,m.data.traccia)})}catch(e){postMessage({id:m.data.id,errore:String(e)})}f.destroy()})}";

  // questo stesso file fa anche da worker: cosi' il service worker puo' servirgli Python senza rete
  if (typeof document === "undefined") { (0, eval)(CORPO); return; }
  function nuovo() {
    var sw = null; try { sw = navigator.serviceWorker; } catch (e) {}
    return new Worker(sw && sw.controller ? "python.js" : URL.createObjectURL(new Blob([CORPO], { type: "text/javascript" })));
  }

  var w = null, attese = {}, n = 0, stato = "carico", ascolta = function () {};
  function cambia(s) { stato = s; ascolta(s); }
  function avvia() {
    cambia("carico");
    w = nuovo();
    w.onmessage = function (m) {
      var d = m.data;
      if (d.pronto) return cambia("pronto");
      if (d.guasto) return guasto();
      var a = attese[d.id]; if (!a) return;
      delete attese[d.id]; clearTimeout(a.t);
      if (d.errore) a.no(new Error(d.errore)); else a.si(JSON.parse(d.r));
    };
    w.onerror = guasto;
  }
  function guasto() {
    cambia("guasto");
    Object.keys(attese).forEach(function (k) { clearTimeout(attese[k].t); attese[k].no(new Error("Python non si è caricato: serve internet. Ricarica la pagina.")); delete attese[k]; });
  }
  function esegui(src, test, traccia) {
    if (stato === "guasto") { w.terminate(); avvia(); }
    return new Promise(function (si, no) {
      var id = ++n;
      var a = attese[id] = { si: si, no: no };
      var scaduto = function () {
        if (stato !== "pronto") { a.t = setTimeout(scaduto, 5000); return; }
        delete attese[id]; w.terminate(); avvia();
        no(new Error("Il programma non finisce: probabilmente c'è un ciclo infinito. L'ho fermato."));
      };
      a.t = setTimeout(scaduto, 9000);
      w.postMessage({ id: id, src: src, test: test || "", traccia: !!traccia });
    });
  }
  window.Python = { esegui: esegui, quando: function (f) { ascolta = f; f(stato); } };
  avvia();
})();
