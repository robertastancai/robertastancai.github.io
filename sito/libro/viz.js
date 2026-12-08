/* Disegna le variabili: scatole, liste a vagoni, dizionari a tabella, immagini a pixel, oggetti. */
(function () {
  "use strict";
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  /* valore JS scritto nelle lezioni -> stesso formato del tracciatore Python.
     {tuple:[..]} tupla, {set:[..]} insieme, {obj:"Classe", a:{..}} oggetto, {fl:1.5} float */
  function da(v) {
    if (v === null) return { t: "None", v: "None" };
    if (typeof v === "boolean") return { t: "bool", v: v ? "True" : "False" };
    if (typeof v === "number") return { t: Number.isInteger(v) ? "int" : "float", v: String(v) };
    if (typeof v === "string") return { t: "str", v: v };
    if (Array.isArray(v)) return { t: "list", n: v.length, e: v.map(da) };
    if (v.fl !== undefined) return { t: "float", v: v.fl };
    if (v.tuple) return { t: "tuple", n: v.tuple.length, e: v.tuple.map(da) };
    if (v.set) return { t: "set", n: v.set.length, e: v.set.map(da) };
    if (v.obj) return { t: "oggetto", cls: v.obj, k: Object.keys(v.a).map(function (k) { return [{ t: "attr", v: k }, da(v.a[k])]; }) };
    return { t: "dict", n: Object.keys(v).length, k: Object.keys(v).map(function (k) { return [da(k), da(v[k])]; }) };
  }

  function testo(x) {
    if (x.t === "str") return "'" + x.v.replace(/\n/g, "\\n") + "'";
    if (x.e) { var a = x.e.map(testo).join(", "); if (x.t === "list") return "[" + a + "]"; if (x.t === "tuple") return "(" + a + (x.e.length === 1 ? ",)" : ")"); return x.e.length ? "{" + a + "}" : "set()"; }
    if (x.t === "dict") return "{" + x.k.map(function (c) { return testo(c[0]) + ": " + testo(c[1]); }).join(", ") + "}";
    if (x.t === "oggetto") return "un oggetto " + x.cls;
    return x.v;
  }

  function colore(x) {
    if (x.t !== "tuple" || x.e.length !== 3) return null;
    var ok = x.e.every(function (c) { return c.t === "int" && +c.v >= 0 && +c.v <= 255; });
    return ok ? "rgb(" + x.e.map(function (c) { return c.v; }).join(",") + ")" : null;
  }
  function immagine(x) {
    return x.t === "list" && x.e.length > 1 && x.e.every(function (r) { return r.t === "list" && r.e.length > 1 && r.e.every(colore); });
  }

  /* ---------- motion design: confronta il disegno di prima con quello nuovo ---------- */
  var MOLLA = "cubic-bezier(.34,1.56,.64,1)";
  function posto(e) {
    var p = e.parentElement.closest("[data-k]"), r = e.getBoundingClientRect();
    var b = (p || e.closest(".palcoscenico")).getBoundingClientRect();
    return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height };
  }
  function fotografa(dove) {
    // misura le posizioni vere: chiude le animazioni ancora in corso
    dove.getAnimations({ subtree: true }).forEach(function (a) { try { a.finish(); } catch (e) { a.cancel(); } });
    var m = {};
    dove.querySelectorAll("[data-k]").forEach(function (e) {
      var r = e.getBoundingClientRect(), d = dove.getBoundingClientRect();
      m[e.dataset.k] = { nodo: e, v: e.dataset.v, rel: posto(e), x: r.left - d.left + dove.scrollLeft, y: r.top - d.top + dove.scrollTop, w: r.width,
        pixel: Array.prototype.map.call(e.querySelectorAll(".pixel > i"), function (i) { return i.style.background; }) };
    });
    return m;
  }
  /* dà a ogni elemento della sequenza un nome che lo segue anche se si sposta */
  var seriale = 0;
  function nomi(prima, base, valori) {
    var vecchi = Object.keys(prima).filter(function (k) { return k.indexOf(base + "/#") === 0 && k.slice(base.length + 2).indexOf("/") < 0; })
      .map(function (k) { return { k: k, v: prima[k].v, i: +prima[k].nodo.dataset.i }; });
    var presi = {}, ris = valori.map(function () { return null; });
    function prendi(i, prova) {
      if (ris[i]) return;
      for (var j = 0; j < vecchi.length; j++) if (!presi[j] && prova(vecchi[j])) { presi[j] = 1; ris[i] = vecchi[j].k; return; }
    }
    valori.forEach(function (v, i) { prendi(i, function (o) { return o.v === v && o.i === i; }); });
    valori.forEach(function (v, i) { prendi(i, function (o) { return o.v === v; }); });
    // stesso posto, valore diverso (solo se la lunghezza non cambia): la cella si capovolge
    if (valori.length === vecchi.length) valori.forEach(function (v, i) { prendi(i, function (o) { return o.i === i; }); });
    return ris.map(function (k) { return k || base + "/#" + (++seriale); });
  }
  /* il valore vola dalla variabile che lo fornisce (es. G) al posto dove finisce (es. img[2][2]) */
  function fonte(dove, val, bersaglio, riga) {
    if (!riga || !val || val.length > 60) return null;
    var tv = bersaglio.closest(".variabile"), nomeT = tv && tv.dataset.var;
    if (!nomeT || !new RegExp("\\b" + nomeT + "\\b").test(riga)) return null;
    var vs = dove.querySelectorAll(".variabile");
    for (var i = 0; i < vs.length; i++) {
      var n = vs[i].dataset.var;
      if (n !== nomeT && vs[i].dataset.v === val && new RegExp("\\b" + n + "\\b").test(riga)) return vs[i].querySelector(".nome").nextElementSibling;
    }
    return null;
  }
  function vola(dove, da, a, nodo, scala) {
    var d = dove.getBoundingClientRect(), r1 = da.getBoundingClientRect(), r2 = a.getBoundingClientRect();
    var v = el("div", "volo"); v.appendChild(nodo); dove.appendChild(v);
    var w = v.offsetWidth, h = v.offsetHeight;
    v.style.left = (r1.left + r1.width / 2 - d.left + dove.scrollLeft - w / 2) + "px";
    v.style.top = (r1.top + r1.height / 2 - d.top + dove.scrollTop - h / 2) + "px";
    var dx = (r2.left + r2.width / 2) - (r1.left + r1.width / 2), dy = (r2.top + r2.height / 2) - (r1.top + r1.height / 2);
    var s = scala ? Math.max(.25, r2.width / w) : 1;
    v.animate([{ transform: "scale(.5)", opacity: 0 }, { transform: "scale(1.25)", opacity: 1, offset: .15 },
      { transform: "translate(" + dx / 2 + "px," + (dy / 2 - 70) + "px) scale(1.1) rotate(-6deg)", offset: .55 },
      { transform: "translate(" + dx + "px," + dy + "px) scale(" + s + ")", opacity: 1 }],
      { duration: VOLO, easing: "cubic-bezier(.45,0,.25,1)", fill: "forwards" }).onfinish = function () { v.remove(); };
  }
  var VOLO = 900;
  function anima(dove, prima, riga) {
    var ora = {}, entrate = 0;
    dove.querySelectorAll("[data-k]").forEach(function (e) {
      var k = e.dataset.k, o = prima[k];
      ora[k] = 1;
      if (!o) {
        var f0 = e.classList.contains("cella") && fonte(dove, e.dataset.v, e, riga);
        if (f0) {
          vola(dove, f0, e, e.querySelector(".atomo, .seq").cloneNode(true));
          e.animate([{ opacity: 0 }, { opacity: 1, transform: "scale(1.2)" }, { transform: "none" }], { duration: 400, delay: VOLO - 80, fill: "backwards" });
        } else e.animate([{ opacity: 0, transform: "translateY(-46px) scale(.4) rotate(-8deg)" }, { opacity: 1, transform: "none" }],
          { duration: 650, delay: Math.min(entrate++, 8) * 70, easing: MOLLA, fill: "backwards" });
        if (e.classList.contains("cella")) e.classList.add("arrivata");
        return;
      }
      var p = posto(e), dx = o.rel.x - p.x, dy = o.rel.y - p.y;
      if (e.classList.contains("cella") && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        // scorre con un piccolo salto
        e.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "translate(" + dx / 2 + "px," + (dy / 2 - 22) + "px) scale(1.08)" }, { transform: "none" }],
          { duration: 700, easing: "ease-in-out" });
      }
      if (e.dataset.v !== o.v && !e.classList.contains("variabile")) {
        var pix = e.querySelector(".pixel");
        if (pix) Array.prototype.forEach.call(pix.children, function (c, i) {
          if (o.pixel[i] === c.style.background) return;
          var f = fonte(dove, c.title, e, riga), rit = 0;
          if (f) { var q = el("i", "goccia"); q.style.background = c.style.background; vola(dove, f, c, q, true); rit = VOLO - 60; }
          c.animate([{ background: o.pixel[i], transform: "none", boxShadow: "none" }, { background: c.style.background, transform: "scale(1.9)", boxShadow: "0 0 0 3px #fff, 0 0 22px #fff", offset: .3 }, { transform: "none", boxShadow: "none" }],
            { duration: 900, delay: rit, easing: "ease-out", fill: "backwards" });
        });
        else if (!e.querySelector("[data-k]")) {
          var f2 = fonte(dove, e.dataset.v, e, riga), rit2 = 0;
          if (f2) { vola(dove, f2, e, e.querySelector(".atomo").cloneNode(true)); rit2 = VOLO - 80; }
          e.animate([{ transform: "rotateX(0)" }, { transform: "rotateX(90deg) scale(1.25)" }, { transform: "rotateX(0)" }], { duration: 650, delay: rit2, easing: "ease-in-out" });
          e.classList.add("cambiata");
        }
      }
    });
    // chi non c'è più cade giù e sparisce
    Object.keys(prima).forEach(function (k) {
      var o = prima[k];
      if (ora[k] || !o.nodo.classList.contains("cella") && !o.nodo.classList.contains("coppia")) return;
      var padre = k.slice(0, k.lastIndexOf("/"));
      if (!ora[padre]) return;
      var f = o.nodo.cloneNode(true);
      f.removeAttribute("data-k");
      f.querySelectorAll("[data-k]").forEach(function (x) { x.removeAttribute("data-k"); });
      f.classList.add("fantasma");
      f.style.left = o.x + "px"; f.style.top = o.y + "px"; f.style.width = o.w + "px";
      dove.appendChild(f);
      f.animate([{ opacity: 1, transform: "none" }, { opacity: 1, transform: "translateY(-18px) scale(1.12)", offset: .25 }, { opacity: 0, transform: "translateY(80px) rotate(18deg) scale(.6)" }],
        { duration: 900, easing: "ease-in", fill: "forwards" }).onfinish = function () { f.remove(); };
    });
  }

  var AZIONI = [
    [/\.append\(/, "➕ append", "aggiunge in fondo"], [/\.insert\(/, "↘ insert", "si infila e gli altri si spostano"],
    [/\.pop\(/, "⤴ pop", "estrae un elemento"], [/\.remove\(/, "✖ remove", "toglie il primo uguale"],
    [/\.sort\(|sorted\(/, "⇅ ordina", "rimette in ordine"], [/\.reverse\(/, "⇄ reverse", "ribalta"],
    [/\.add\(/, "➕ add", "aggiunge all'insieme, senza doppioni"], [/^\s*for\s/, "🔁 for", "prossimo giro"],
    [/^\s*while\s/, "🔁 while", "controllo la condizione"], [/^\s*(if|elif)\s/, "❓ if", "vero o falso?"],
    [/^\s*return\b/, "↩ return", "restituisce"], [/^\s*def\s/, "🧩 def", "definisco la funzione"],
    [/print\(/, "🖨 print", "scrive in uscita"], [/\w\]\s*[-+*\/]?=[^=]/, "✏️ cambia", "scrive in una posizione"],
    [/[-+*\/]=/, "✏️ aggiorna", "nuovo valore"], [/^[^=]*[^=<>!]=[^=]/, "📦 assegna", "metto il valore nella variabile"]
  ];
  /* frecce sotto le celle e mirino sui pixel: valuta gli indici scritti nella riga, es. img[i][4 - i] */
  function puntatori(quadro, f, riga) {
    if (!riga) return;
    function segna(c, testoFreccia) {
      if (!c) return;
      c.classList.add("puntata");
      var p = c.querySelector(":scope > .puntatore") || c.appendChild(el("b", "puntatore", "▲"));
      p.textContent += " " + testoFreccia;
    }
    function celle(cont) {
      var s = cont && cont.querySelector(":scope > .seq");
      return s ? Array.prototype.filter.call(s.children, function (c) { return c.classList.contains("cella"); }) : [];
    }
    var interi = {};
    f.var.forEach(function (c) { if (c[1].t === "int") interi[c[0]] = +c[1].v; });
    function valuta(s) {
      var t = s.replace(/[A-Za-z_]\w*/g, function (n) { return n in interi ? "(" + interi[n] + ")" : "x"; });
      if (!/^[\d\s+\-*\/%()]+$/.test(t)) return null;
      try { var r = Function("return " + t.replace(/\/\//g, "/"))(); return isFinite(r) ? Math.floor(r) : null; } catch (e) { return null; }
    }
    var re = /([A-Za-z_]\w*)((?:\[[^\[\]:]+\])+)/g, m;
    while ((m = re.exec(riga))) {
      var nome = m[1], v = f.var.filter(function (c) { return c[0] === nome; })[0];
      if (!v || !v[1].e) continue;
      var exp = m[2].slice(1, -1).split("]["), num = exp.map(valuta);
      if (num.some(function (n) { return n === null; })) continue;
      var box = quadro.querySelector('[data-var="' + nome + '"]');
      if (immagine(v[1]) && num.length >= 2) {
        var h = v[1].e.length, w = v[1].e[0].e.length, r = (num[0] + h) % h, c = (num[1] + w) % w;
        var px = box.querySelectorAll(".pixel > i")[r * w + c];
        if (!px) continue;
        px.classList.add("mirino");
        var ar = box.querySelectorAll(".ax-r small")[r], ac = box.querySelectorAll(".ax-c small")[c];
        if (ar) ar.classList.add("on"); if (ac) ac.classList.add("on");
        var cart = el("p", "mira-testo");
        cart.appendChild(el("b", "", "◎ " + nome + "[" + exp.join("][") + "]"));
        cart.appendChild(document.createTextNode(" = riga " + r + ", colonna " + c));
        box.querySelector(".guscio").appendChild(cart);
        continue;
      }
      var x = v[1], cont = box, cella = null;
      for (var j = 0; j < num.length && x && x.e; j++) {
        var n = num[j] < 0 ? num[j] + x.e.length : num[j];
        cella = celle(cont)[n]; if (!cella) break;
        cont = cella; x = x.e[n];
      }
      if (cella) segna(cella, "[" + exp.join("][") + "]");
    }
    // la variabile del for che sta scorrendo la lista
    var mf = /^\s*for\s+(\w+)\s+in\s+(\w+)\s*:/.exec(riga);
    if (mf) f.var.forEach(function (c) {
      if (c[0] !== mf[1]) return;
      f.var.forEach(function (l) {
        if (l[0] !== mf[2] || !l[1].e) return;
        var uguali = l[1].e.map(testo).reduce(function (a, v, i) { if (v === testo(c[1])) a.push(i); return a; }, []);
        if (uguali.length === 1) segna(celle(quadro.querySelector('[data-var="' + l[0] + '"]'))[uguali[0]], mf[1]);
      });
    });
  }

  /* vecchio = lo stesso valore al passo prima: serve a far lampeggiare solo ciò che cambia */
  function valore(x, vecchio, k, foto) {
    var nuovo = !vecchio || testo(vecchio) !== testo(x);
    var box;
    if (immagine(x)) {
      var h = x.e.length, w = x.e[0].e.length, s = Math.max(6, Math.min(42, Math.floor(320 / w)));
      box = el("div", "immagine"); box.style.setProperty("--s", s + "px");
      var px = el("div", "pixel"); px.style.gridTemplateColumns = "repeat(" + w + ", var(--s))";
      x.e.forEach(function (r) { r.e.forEach(function (c) { var p = el("i"); p.style.background = colore(c); p.title = testo(c); px.appendChild(p); }); });
      if (w <= 20 && h <= 20) {
        box.classList.add("con-assi");
        box.appendChild(el("span"));
        var ac = el("div", "ax-c"); ac.style.gridTemplateColumns = px.style.gridTemplateColumns;
        for (var i = 0; i < w; i++) ac.appendChild(el("small", "", String(i)));
        var ar = el("div", "ax-r");
        for (var j = 0; j < h; j++) ar.appendChild(el("small", "", String(j)));
        box.appendChild(ac); box.appendChild(ar);
      }
      box.appendChild(px);
      if (box.classList.contains("con-assi")) box.appendChild(el("small", "legenda", "↓ righe (primo indice)   → colonne (secondo indice)"));
      return box;
    }
    var rgb = colore(x);
    if (x.e) {
      box = el("div", "seq " + x.t);
      if (rgb) { var q = el("i", "campione"); q.style.background = rgb; box.appendChild(q); }
      if (!x.e.length) box.appendChild(el("span", "vuota", x.t === "list" ? "lista vuota [ ]" : x.t === "tuple" ? "tupla vuota ( )" : "insieme vuoto"));
      var chiavi = nomi(foto, k, x.e.map(testo));
      x.e.forEach(function (c, i) {
        var prima = vecchio && vecchio.e && vecchio.e[i];
        var cella = el("div", "cella" + (!prima || testo(prima) !== testo(c) ? " nuova" : ""));
        cella.dataset.k = chiavi[i]; cella.dataset.v = testo(c); cella.dataset.i = i;
        cella.appendChild(valore(c, prima, chiavi[i], foto));
        if (x.t !== "set") cella.appendChild(el("small", "", String(i)));
        box.appendChild(cella);
      });
      if (x.n > x.e.length) box.appendChild(el("span", "vuota", "… " + x.n + " elementi"));
      return box;
    }
    if (x.k) {
      box = el("div", "mappa " + x.t);
      if (x.t === "oggetto") box.appendChild(el("b", "cls", x.cls));
      if (!x.k.length) box.appendChild(el("span", "vuota", "dizionario vuoto { }"));
      x.k.forEach(function (c) {
        var prima = null;
        if (vecchio && vecchio.k) vecchio.k.forEach(function (o) { if (testo(o[0]) === testo(c[0])) prima = o[1]; });
        var r = el("div", "coppia" + (!prima || testo(prima) !== testo(c[1]) ? " nuova" : ""));
        r.appendChild(el("span", "chiave", x.t === "oggetto" ? "." + c[0].v : testo(c[0])));
        r.appendChild(el("span", "freccia", "→"));
        var kk = k + "/" + testo(c[0]).replace(/\//g, "∕");
        r.dataset.k = kk; r.dataset.v = testo(c[1]);
        r.appendChild(valore(c[1], prima, kk, foto));
        box.appendChild(r);
      });
      return box;
    }
    return el("span", "atomo " + x.t + (nuovo ? " nuova" : ""), x.t === "str" ? testo(x) : x.v);
  }

  /* pila = [{nome, var:[[nome, valore]]}] */
  function scena(dove, pila, prima, riga) {
    dove.classList.add("palcoscenico");
    var foto = fotografa(dove);
    dove.textContent = "";
    var azione = riga && AZIONI.filter(function (a) { return a[0].test(riga); })[0];
    var cartello = null;
    if (azione) { cartello = el("div", "azione"); cartello.appendChild(el("b", "", azione[1])); cartello.appendChild(el("span", "", azione[2])); dove.appendChild(cartello); }
    var stessi = {};
    pila.forEach(function (f) { f.var.forEach(function (c) { if (c[1].id && c[1].t !== "tuple") (stessi[c[1].id] = stessi[c[1].id] || []).push(c[0]); }); });
    pila.forEach(function (f, i) {
      var vecchio = prima && prima[i] && prima[i].nome === f.nome ? prima[i] : null;
      var quadro = el("section", "quadro" + (!vecchio ? " entra" : "") + (i === pila.length - 1 ? " attivo" : ""));
      if (pila.length > 1 || f.nome !== "programma") quadro.appendChild(el("h4", "", f.nome === "programma" ? "programma" : "funzione " + f.nome + "()"));
      if (!f.var.length) quadro.appendChild(el("p", "vuota", "ancora nessuna variabile"));
      f.var.forEach(function (c) {
        var v0 = null;
        if (vecchio) vecchio.var.forEach(function (o) { if (o[0] === c[0]) v0 = o[1]; });
        var riga_ = el("div", "variabile");
        var kv = i + ":" + f.nome + "/" + c[0];
        riga_.dataset.k = kv; riga_.dataset.v = testo(c[1]); riga_.dataset.var = c[0];
        var nome = el("div", "nome", c[0]);
        nome.appendChild(el("small", "", c[1].t === "oggetto" ? c[1].cls : c[1].t));
        riga_.appendChild(nome);
        var corpo = valore(c[1], v0, kv, foto);
        if (!corpo.querySelector("[data-k]")) { var guscio = el("div", "guscio"); guscio.dataset.k = kv + "/="; guscio.dataset.v = testo(c[1]); guscio.appendChild(corpo); corpo = guscio; }
        riga_.appendChild(corpo);
        var altri = (stessi[c[1].id] || []).filter(function (n) { return n !== c[0]; });
        if (altri.length) riga_.appendChild(el("em", "alias", "🔗 stesso oggetto di " + altri.join(", ")));
        quadro.appendChild(riga_);
      });
      puntatori(quadro, f, riga);
      dove.appendChild(quadro);
    });
    if (cartello) cartello.animate([{ opacity: 0, transform: "translateX(-30px) scale(.8)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: MOLLA });
    anima(dove, foto, riga);
  }

  /* frase che racconta cosa è cambiato tra due foto */
  var TIPI = { list: "la lista", tuple: "la tupla", set: "l'insieme", dict: "il dizionario", str: "la stringa", int: "il numero intero", float: "il numero decimale", bool: "il booleano", oggetto: "l'oggetto", funzione: "la funzione", classe: "la classe" };
  function scava(o, x, via) {
    for (var j = 0; j < x.e.length; j++) {
      if (testo(x.e[j]) === testo(o.e[j])) continue;
      var a = o.e[j], b = x.e[j], p = via.concat(j);
      if (a.e && b.e && a.t === b.t && b.t !== "tuple" && a.e.length === b.e.length) return scava(a, b, p);
      return [p, b];
    }
    return null;
  }
  function racconta(prima, dopo) {
    var frasi = [];
    var a = prima ? prima.pila : [], b = dopo.pila;
    if (b.length > a.length && b.length > 1) frasi.push("Entro nella funzione " + b[b.length - 1].nome + ".");
    if (b.length < a.length) frasi.push("La funzione " + a[a.length - 1].nome + " è finita, torno indietro.");
    b.forEach(function (f, i) {
      var v0 = {};
      if (a[i] && a[i].nome === f.nome) a[i].var.forEach(function (c) { v0[c[0]] = c[1]; });
      f.var.forEach(function (c) {
        var n = c[0], x = c[1], o = v0[n];
        if (!o) { frasi.push("Creo " + (TIPI[x.t] || "il valore") + " " + n + (x.t === "funzione" || x.t === "classe" || x.t === "oggetto" ? "." : ", che vale " + testo(x).slice(0, 70) + ".")); return; }
        if (testo(o) === testo(x)) {
          if (x.k && JSON.stringify(o.k) !== JSON.stringify(x.k)) frasi.push("Cambia qualcosa dentro " + n + ".");
          return;
        }
        if (x.e && o.e && x.t === o.t) {
          if (x.n > o.n) { var vecchi = o.e.map(testo); var agg = x.e.map(testo).filter(function (t) { var j = vecchi.indexOf(t); if (j >= 0) { vecchi.splice(j, 1); return false; } return true; }); frasi.push("Aggiungo " + agg.join(", ") + " a " + n + ": ora ha " + x.n + " elementi."); return; }
          if (x.n < o.n) { frasi.push("Tolgo un elemento da " + n + ": ne restano " + x.n + "."); return; }
          var d = scava(o, x, []);
          if (d) {
            var dove = n + "[" + d[0].join("][") + "]";
            if (immagine(x) && d[0].length === 2) frasi.push("Coloro il pixel in riga " + d[0][0] + ", colonna " + d[0][1] + " con il colore " + testo(d[1]) + ".");
            else frasi.push(dove + " ora vale " + testo(d[1]) + ".");
            return;
          }
        }
        frasi.push(n + " ora vale " + testo(x).slice(0, 70) + ".");
      });
      Object.keys(v0).forEach(function (n) { if (!f.var.some(function (c) { return c[0] === n; })) frasi.push("La variabile " + n + " non esiste più."); });
    });
    var o0 = prima ? prima.out : "";
    if (dopo.out.length > o0.length) frasi.push("Stampo: " + dopo.out.slice(o0.length).trim().slice(0, 80) + ".");
    if (dopo.ret && dopo.ret.t !== "None") frasi.push("La funzione restituisce " + testo(dopo.ret).slice(0, 70) + ".");
    return frasi.slice(0, 4).join(" ") || "Controllo la riga: le variabili non cambiano.";
  }

  window.Viz = { da: da, scena: scena, racconta: racconta, testo: testo };
})();
