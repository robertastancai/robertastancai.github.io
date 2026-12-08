(function () {
  "use strict";
  var CAP = window.CAPITOLI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function btn(txt, cls, f) { var b = el("button", cls, txt); b.type = "button"; b.onclick = f; return b; }
  // testo con `codice` e **evidenziato**
  function ricco(tag, cls, s) {
    var e = el(tag, cls);
    String(s).split(/(`[^`]+`|\*\*[^*]+\*\*)/).forEach(function (p) {
      if (!p) return;
      if (p[0] === "`") e.appendChild(el("code", "", p.slice(1, -1)));
      else if (p.slice(0, 2) === "**") e.appendChild(el("mark", "", p.slice(2, -2)));
      else e.appendChild(document.createTextNode(p));
    });
    return e;
  }
  var leggi = function (k, d) { try { var v = JSON.parse(localStorage.getItem("lib-" + k)); return v == null ? d : v; } catch (e) { return d; } };
  var salva = function (k, v) { try { localStorage.setItem("lib-" + k, JSON.stringify(v)); } catch (e) {} };

  /* ---------- colori del codice ---------- */
  var RE = /(#.*$)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")|\b(def|return|for|in|if|elif|else|while|break|continue|with|as|import|from|not|and|or|class|pass|try|except|raise|True|False|None)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_]\w*)(?=\()/g;
  var CL = [null, "co", "st", "kw", "nu", "fn"];
  function colora(riga) {
    var f = document.createDocumentFragment(), m, u = 0;
    RE.lastIndex = 0;
    while ((m = RE.exec(riga))) {
      f.appendChild(document.createTextNode(riga.slice(u, m.index)));
      var k = 1; while (m[k] === undefined) k++;
      f.appendChild(el("span", CL[k], m[0]));
      u = m.index + m[0].length;
    }
    f.appendChild(document.createTextNode(riga.slice(u)));
    return f;
  }
  function listato(src) {
    var ol = el("ol", "codice");
    src.split("\n").forEach(function (r) { var li = el("li"); var c = el("code"); c.appendChild(colora(r)); li.appendChild(c); ol.appendChild(li); });
    return ol;
  }
  function accendi(ol, righe) {
    Array.prototype.forEach.call(ol.children, function (li, i) { li.classList.toggle("on", righe.indexOf(i + 1) >= 0); });
    var on = $("li.on", ol); if (on) ol.scrollTop = Math.max(0, on.offsetTop - ol.offsetTop - ol.clientHeight / 2);
  }


  /* ---------- XP, serie di giorni, coriandoli ---------- */
  var PUNTI = { pred: 5, guid: 10, comp: 10, solo: 20 };
  function serie() {
    var g = leggi("giorni", []), n = 0, d = new Date();
    if (g[g.length - 1] !== d.toDateString()) d.setDate(d.getDate() - 1);
    while (g.indexOf(d.toDateString()) >= 0) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function mostraXP() { var x = $("#xp"); if (x) x.textContent = "⚡ " + leggi("xp", 0) + " XP" + (serie() ? "  🔥 " + serie() : ""); }
  function festa(dove, scritta) {
    var r = dove.getBoundingClientRect(), x = r.left + r.width / 2, y = Math.max(80, r.top + 30);
    var colori = ["#6ff3e1", "#ffd23f", "#ff7474", "#c79bff", "#6fc8ff"];
    for (var i = 0; i < 40; i++) {
      var c = el("i", "coriandolo"); c.style.left = x + "px"; c.style.top = y + "px"; c.style.background = colori[i % 5];
      document.body.appendChild(c);
      var a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 240;
      c.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: "translate(" + Math.cos(a) * v + "px," + (Math.sin(a) * v * .6 + 280) + "px) rotate(" + (Math.random() * 900) + "deg)", opacity: 0 }],
        { duration: 1100 + Math.random() * 700, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = function () { this.effect.target.remove(); };
    }
    var t = el("div", "toast", scritta); document.body.appendChild(t);
    t.animate([{ transform: "translate(-50%,-30px) scale(.5)", opacity: 0 }, { transform: "translate(-50%,0) scale(1.1)", opacity: 1, offset: .2 }, { transform: "translate(-50%,0) scale(1)", opacity: 1, offset: .8 }, { transform: "translate(-50%,-20px)", opacity: 0 }],
      { duration: 1900, easing: "ease-out" }).onfinish = function () { t.remove(); };
  }
  function premio(card, e, nuovo) {
    var g = leggi("giorni", []), oggi = new Date().toDateString();
    if (g[g.length - 1] !== oggi) { g.push(oggi); salva("giorni", g.slice(-90)); }
    if (nuovo) { salva("xp", leggi("xp", 0) + PUNTI[e.t]); festa(card, "+" + PUNTI[e.t] + " XP"); }
    else festa(card, "Ripassato ✔");
    mostraXP();
  }

  /* ---------- editor colorato: il testo vero è trasparente, sotto c'è una copia colorata ---------- */
  function veste(t) {
    if (t.parentNode.classList.contains("ed") || t.classList.contains("risposta")) return;
    var w = el("div", "ed"), o = el("pre", "ombra"), d = el("div");
    o.appendChild(d); t.parentNode.insertBefore(w, t); w.appendChild(o); w.appendChild(t);
    t.wrap = "off";
    function scorri() { d.style.transform = "translate(" + (-t.scrollLeft) + "px," + (-t.scrollTop) + "px)"; }
    function rinfresca() {
      d.textContent = "";
      t.value.split("\n").forEach(function (r, i) { if (i) d.appendChild(document.createTextNode("\n")); d.appendChild(colora(r)); });
      d.appendChild(document.createTextNode("\n "));
      scorri();
    }
    t.addEventListener("input", rinfresca); t.addEventListener("scroll", scorri);
    rinfresca();
  }

  /* ---------- tasti: spazio = play, frecce = passi ---------- */
  var tasti = null;
  document.addEventListener("keydown", function (e) {
    if (!tasti || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.altKey) return;
    if (e.key === " ") { e.preventDefault(); tasti.p(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); tasti.d(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); tasti.a(); }
  });
  function compare(e) { e.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.34,1.56,.64,1)" }); }

  /* ---------- voce ---------- */
  var synth = window.speechSynthesis, voci = [], giro = 0, vivo = null;
  var muto = leggi("muto", false), vel = leggi("vel", 1);
  function caricaVoci() {
    voci = synth ? synth.getVoices().filter(function (v) { return /^it/i.test(v.lang); }) : [];
    voci.sort(function (a, b) { return (/google/i.test(b.name) ? 1 : 0) - (/google/i.test(a.name) ? 1 : 0); });
    var s = $("#voce"); if (s) riempiVoci(s);
  }
  function riempiVoci(s) {
    s.textContent = "";
    voci.forEach(function (v) { var o = el("option", "", v.name); o.value = v.name; s.appendChild(o); });
    if (!voci.length) s.appendChild(el("option", "", "voce di sistema"));
    var p = leggi("voce", ""); if (voci.some(function (v) { return v.name === p; })) s.value = p;
  }
  if (synth) { caricaVoci(); synth.onvoiceschanged = caricaVoci; }
  var DIRE = [[/(\w+)\[(\d+)\]\[(\d+)\]/g, "$1 riga $2 colonna $3"], [/(\w+)\[(\d+)\]/g, "$1 in posizione $2"], [/__init__/g, "init"], [/==/g, " uguale uguale "], [/!=/g, " diverso da "], [/<=/g, " minore o uguale "], [/>=/g, " maggiore o uguale "], [/\*\*/g, ""], [/`\+=`/g, " più uguale "], [/`/g, ""], [/\[\s*\]/g, " lista vuota "], [/_/g, " "]];
  function zitto() { giro++; if (synth) synth.cancel(); }
  function parla(t, fine) {
    zitto();
    var g = giro;
    DIRE.forEach(function (r) { t = t.replace(r[0], r[1]); });
    // senza rete vanno solo le voci installate sul dispositivo
    var usabili = navigator.onLine === false ? voci.filter(function (v) { return v.localService; }) : voci;
    if (muto || !synth || (voci.length && !usabili.length)) { if (fine) setTimeout(function () { if (g === giro) fine(); }, 1200 + t.length * 45); return; }
    // frasi corte: la voce Google si interrompe da sola su testi lunghi
    var pezzi = [];
    t.replace(/([.!?;:])\s+/g, "$1\n").split("\n").forEach(function (f) {
      while (f.length > 180) { var i = f.lastIndexOf(" ", 180); pezzi.push(f.slice(0, i)); f = f.slice(i + 1); }
      pezzi.push(f);
    });
    var i = 0;
    (function avanti() {
      if (g !== giro) return;
      if (i >= pezzi.length) { if (fine) setTimeout(function () { if (g === giro) fine(); }, 500); return; }
      var u = vivo = new SpeechSynthesisUtterance(pezzi[i++]);
      var nome = leggi("voce", "");
      u.voice = usabili.filter(function (v) { return v.name === nome; })[0] || usabili[0] || null;
      u.lang = "it-IT"; u.rate = vel;
      u.onend = avanti;
      u.onerror = function (e) { if (e.error !== "interrupted" && e.error !== "canceled") setTimeout(avanti, 600 + u.text.length * 45); };
      synth.speak(u);
    })();
  }
  function impostazioniVoce() {
    var d = el("div", "voce");
    var s = el("select"); s.id = "voce"; s.setAttribute("aria-label", "Voce"); riempiVoci(s); s.onchange = function () { salva("voce", s.value); };
    var v = el("select"); v.setAttribute("aria-label", "Velocità");
    [["lenta", 0.85], ["normale", 1], ["veloce", 1.2]].forEach(function (x) { var o = el("option", "", x[0]); o.value = x[1]; v.appendChild(o); });
    v.value = String(vel); v.onchange = function () { vel = +v.value; salva("vel", vel); };
    var m = btn(muto ? "🔇 Voce spenta" : "🔊 Voce accesa", "", function () { muto = !muto; salva("muto", muto); m.textContent = muto ? "🔇 Voce spenta" : "🔊 Voce accesa"; if (muto) zitto(); });
    d.appendChild(s); d.appendChild(v); d.appendChild(m);
    var k = el("span", "nota"); k.innerHTML = "<kbd>Spazio</kbd> play · <kbd>←</kbd> <kbd>→</kbd> passi"; d.appendChild(k);
    return d;
  }

  /* ---------- lettore: passi, play, barra ---------- */
  var ferma = function () {};
  function lettore(n, mostra) {
    var i = 0, play = false, timer = null;
    var barra = el("div", "comandi");
    var bPlay = btn("▶ Ascolta", "primario", function () { play ? stop() : avvia(); });
    var range = el("input"); range.type = "range"; range.min = 0; range.max = n - 1; range.value = 0; range.setAttribute("aria-label", "Passo");
    var conta = el("span", "conta");
    range.oninput = function () { stop(); vai(+range.value, false); };
    barra.appendChild(btn("⏮", "", function () { stop(); vai(i - 1, true); }));
    barra.appendChild(bPlay);
    barra.appendChild(btn("⏭", "", function () { stop(); vai(i + 1, true); }));
    barra.appendChild(range); barra.appendChild(conta);
    function vai(k, voce, fine) {
      i = Math.max(0, Math.min(n - 1, k));
      range.value = i; conta.textContent = (i + 1) + " / " + n;
      var frase = mostra(i);
      if (voce || fine) parla(frase, fine); else zitto();
    }
    function avvia() {
      play = true; bPlay.textContent = "⏸ Pausa";
      if (i === n - 1) i = 0;
      (function passo() {
        vai(i, true, function () { if (!play) return; if (i < n - 1) { i++; passo(); } else stop(); });
      })();
    }
    function stop() { play = false; bPlay.textContent = "▶ Ascolta"; clearTimeout(timer); zitto(); }
    ferma = stop;
    tasti = { p: function () { play ? stop() : avvia(); }, a: function () { stop(); vai(i - 1, true); }, d: function () { stop(); vai(i + 1, true); } };
    barra.avvia = avvia;
    vai(0, false);
    return barra;
  }

  /* ---------- lezione animata ---------- */
  function lezione(c) {
    var box = el("div", "lezione");
    var palco = el("div", "palco");
    var sx = el("div", "sx"), dx = el("div", "dx");
    var sotto = el("p", "sottotitoli");
    var out = el("pre", "uscita");
    palco.appendChild(sx); palco.appendChild(dx);
    var scene = el("div", "scene");
    var stato = [], corrente = { c: "", v: null, img: null };
    c.lezione.forEach(function (p) {
      corrente = {
        c: p.c !== undefined ? p.c : corrente.c,
        v: p.v !== undefined ? p.v : (p.c !== undefined ? null : corrente.v),
        img: p.img !== undefined ? p.img : (p.c !== undefined || p.v !== undefined ? null : corrente.img),
        l: p.l || [], d: p.d, out: p.out || "", t: p.t || ""
      };
      stato.push(corrente);
    });
    var ultimoCodice = null, ol = null, prima = null;
    var sc = el("div"); // resta lo stesso tra un passo e l'altro, così le celle si muovono
    var barra = lettore(stato.length, function (i) {
      var s = stato[i];
      if (s.c !== ultimoCodice) {
        ultimoCodice = s.c; sx.textContent = "";
        if (s.c) { ol = listato(s.c); sx.appendChild(ol); } else ol = null;
        sx.appendChild(out);
      }
      palco.classList.toggle("senza", !s.c);
      if (ol) accendi(ol, s.l);
      out.textContent = s.out; out.hidden = !s.out;
      Array.prototype.slice.call(dx.children).forEach(function (n) { if (n !== sc || !s.v) n.remove(); });
      if (!s.v) sc.textContent = "";
      if (s.t) dx.appendChild(ricco("p", "titolone", s.t));
      if (s.img) {
        var fl = el("div", "figura");
        s.img.forEach(function (n, k) {
          if (k) fl.appendChild(el("i", "", "→"));
          var q = el("div", "nodo"); q.style.setProperty("--i", k);
          q.appendChild(el("b", "", n[0])); q.appendChild(ricco("span", "", n[1]));
          fl.appendChild(q);
        });
        dx.appendChild(fl);
      }
      if (s.v) {
        var pila = [{ nome: "programma", var: Object.keys(s.v).map(function (k) { return [k, Viz.da(s.v[k])]; }) }];
        dx.appendChild(sc); Viz.scena(sc, pila, prima); prima = pila;
      }
      sotto.textContent = ""; sotto.appendChild(ricco("span", "", s.d)); compare(sotto);
      return s.d;
    });
    box.appendChild(palco); box.appendChild(sotto); box.appendChild(barra); box.appendChild(impostazioniVoce());
    if (c.lezione.some(function (p) { return p.c; })) box.appendChild(el("p", "nota", "Vuoi smontare un esempio? Copialo nel Laboratorio e guardalo riga per riga."));
    return box;
  }

  /* ---------- editor ---------- */
  function editor(testo, righe) {
    var t = el("textarea", "editor");
    t.value = testo; t.spellcheck = false; t.rows = righe || Math.max(6, testo.split("\n").length + 2);
    t.setAttribute("autocapitalize", "off"); t.setAttribute("aria-label", "Codice Python");
    t.onkeydown = function (e) {
      var a = t.selectionStart, b = t.selectionEnd;
      if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); t.setRangeText("    ", a, b, "end"); t.dispatchEvent(new Event("input")); }
      else if (e.key === "Enter" && !e.ctrlKey) {
        e.preventDefault();
        var riga = t.value.slice(0, a).split("\n").pop();
        var ind = riga.match(/^ */)[0] + (/:\s*$/.test(riga) ? "    " : "");
        t.setRangeText("\n" + ind, a, b, "end"); t.dispatchEvent(new Event("input"));
      }
    };
    return t;
  }

  var AIUTI = {
    SyntaxError: "C'è un errore di scrittura: controlla due punti, parentesi e virgolette.",
    IndentationError: "L'indentazione non torna: usa 4 spazi dentro if, for, def.",
    NameError: "Stai usando un nome che non esiste ancora: controlla come l'hai scritto.",
    TypeError: "Stai mescolando tipi che non vanno d'accordo, per esempio testo e numero.",
    IndexError: "Hai chiesto una posizione che non c'è. Gli indici partono da 0.",
    KeyError: "Quella chiave nel dizionario non esiste.",
    ValueError: "Il valore non è adatto all'operazione.",
    AttributeError: "Quell'oggetto non ha quel metodo o attributo.",
    ZeroDivisionError: "Stai dividendo per zero.",
    RecursionError: "La ricorsione non si ferma: manca il caso base."
  };
  function testoErrore(e) { return e.tipo + (e.riga ? " alla riga " + e.riga : "") + ": " + e.msg + "\n" + (AIUTI[e.tipo] || ""); }

  /* ---------- visualizzatore di un programma eseguito ---------- */
  function mostraTraccia(dove, src, r) {
    ferma(); dove.textContent = "";
    if (r.err) dove.appendChild(el("pre", "esito no", testoErrore(r.err)));
    if (!r.passi.length) return;
    // si illumina la riga appena eseguita: è quella che spiega cosa è cambiato
    // via i passi ripetuti in cui non cambia niente (es. i giri interni di una comprensione)
    var foto = r.passi.filter(function (p, i, t) {
      var q = t[i - 1];
      return !q || q.riga !== p.riga || q.out !== p.out || JSON.stringify(q.pila) !== JSON.stringify(p.pila);
    });
    var palco = el("div", "palco"), sx = el("div", "sx"), dx = el("div", "dx");
    var ol = listato(src), out = el("pre", "uscita"), detto = el("p", "sottotitoli");
    sx.appendChild(ol); sx.appendChild(out); palco.appendChild(sx); palco.appendChild(dx);
    var barra = lettore(foto.length, function (i) {
      var p = foto[i], q = i ? foto[i - 1] : null;
      accendi(ol, [q ? q.riga : p.riga]);
      Viz.scena(dx, p.pila, q && q.pila, q ? src.split("\n")[q.riga - 1] : "");
      if (!q || q.out !== p.out) compare(out);
      out.textContent = p.out || "(niente stampato)";
      var frase = i ? Viz.racconta(q, p) : "Si parte dalla riga illuminata.";
      if (i === foto.length - 1) frase += r.err ? " Qui il programma si ferma per un errore." : " Fine del programma.";
      detto.textContent = frase; compare(detto);
      return frase;
    });
    dove.appendChild(palco); dove.appendChild(detto); dove.appendChild(barra); dove.appendChild(impostazioniVoce());
    if (foto.length >= 400) dove.appendChild(el("p", "nota", "Mostro solo i primi 400 passi."));
    return barra;
  }

  function parti(barra, dove) {
    if (!barra) return;
    dove.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(barra.avvia, 450);
  }
  /* niente alert/confirm: nella versione online sono bloccati */
  function avviso(testo) {
    var t = el("div", "toast avviso", testo); t.setAttribute("role", "alert"); document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 6000);
  }
  function lancia(bottone, f) {
    var t = bottone.textContent; bottone.disabled = true; bottone.textContent = "…";
    var fine = function () { bottone.disabled = false; bottone.textContent = t; };
    return f().then(fine, function (e) { fine(); avviso(e.message); });
  }

  /* ---------- esercizi ---------- */
  var TIPI = { pred: "👀 Cosa stampa?", guid: "🧭 Guidato", comp: "🧩 Completa", solo: "🚀 Da solo" };
  var ORD = ["pred", "guid", "comp", "solo"];
  var fatti = leggi("fatti", {});
  function chiave(c, e) { return c.n + ":" + c.esercizi.indexOf(e); }

  function esercizio(c, e, segnato) {
    var k = chiave(c, e);
    var card = el("article", "esercizio" + (fatti[k] ? " fatto" : ""));
    var testa = el("div", "testa");
    testa.appendChild(el("span", "tipo " + e.t, TIPI[e.t]));
    testa.appendChild(el("span", "spunta", "✔ fatto"));
    card.appendChild(testa);
    card.appendChild(ricco("p", "domanda", e.q));
    var esito = el("pre", "esito"); esito.hidden = true;
    var visivo = el("div", "visivo");
    var errori = 0;
    function giudica(ok, msg) {
      esito.hidden = false; esito.className = "esito " + (ok ? "si" : "no"); esito.textContent = msg;
      if (ok) { var nuovo = !fatti[k]; fatti[k] = Date.now(); salva("fatti", fatti); card.classList.add("fatto"); premio(card, e, nuovo); if (segnato) segnato(); }
      else errori++;
    }
    var azioni = el("div", "azioni");

    if (e.t === "pred") {
      card.appendChild(listato(e.code));
      var ris = editor(leggi(k, ""), 3); ris.classList.add("risposta"); ris.placeholder = "Scrivi cosa viene stampato, una riga per ogni print";
      card.appendChild(ris);
      var norm = function (s) { return s.trim().split("\n").map(function (r) { return r.trim().replace(/"/g, "'").replace(/\s*([,:\[\](){}])\s*/g, "$1"); }).join("\n"); };
      var b1 = btn("Controlla", "primario", function () {
        salva(k, ris.value);
        lancia(b1, function () {
          return Python.esegui(e.code, "", false).then(function (r) {
            var vero = r.out.trim();
            if (norm(ris.value) === norm(vero)) giudica(true, "Esatto!");
            else giudica(false, errori ? "Non ancora. L'uscita vera è:\n" + vero + "\nPremi «Guarda passo passo» per capire perché." : "Non ancora. Rileggi riga per riga e riprova (al secondo errore ti mostro la risposta).");
          });
        });
      });
      var b2 = btn("Guarda passo passo", "", function () { lancia(b2, function () { return Python.esegui(e.code, "", true).then(function (r) { parti(mostraTraccia(visivo, e.code, r), visivo); }); }); });
      azioni.appendChild(b1); azioni.appendChild(b2);
    } else {
      var leggiCodice, buchi = [];
      if (e.t === "guid") {
        var ol = el("ol", "passi");
        e.passi.forEach(function (p) {
          var li = el("li"); li.appendChild(ricco("span", "", p[0]));
          var aiuto = btn("aiuto", "mini", function () { aiuto.replaceWith(el("code", "suggerito", p[1])); });
          li.appendChild(aiuto); ol.appendChild(li);
        });
        card.appendChild(ol);
      }
      if (e.t === "comp") {
        var pre = el("pre", "completa"); var parti = e.code.split("___");
        var vecchi = leggi(k, []);
        parti.forEach(function (p, i) {
          p.split("\n").forEach(function (r, j) { if (j) pre.appendChild(document.createTextNode("\n")); pre.appendChild(colora(r)); });
          if (i < parti.length - 1) {
            var inp = el("input"); inp.spellcheck = false; inp.value = vecchi[i] || ""; inp.size = Math.max(4, e.sol[i].length + 1); inp.setAttribute("aria-label", "Spazio " + (i + 1)); inp.setAttribute("autocapitalize", "off");
            inp.oninput = function () { this.size = Math.max(4, e.sol[i].length + 1, this.value.length + 1); };
            buchi.push(inp); pre.appendChild(inp);
          }
        });
        card.appendChild(pre);
        leggiCodice = function () { salva(k, buchi.map(function (b) { return b.value; })); return parti.reduce(function (s, p, i) { return i ? s + buchi[i - 1].value + p : p; }, ""); };
      } else {
        var ed = editor(leggi(k, e.start || ""));
        card.appendChild(ed);
        ed.oninput = function () { salva(k, ed.value); };
        leggiCodice = function () { return ed.value; };
      }
      var verifica = btn("Verifica", "primario", function () {
        lancia(verifica, function () {
          return Python.esegui(leggiCodice(), e.test, false).then(function (r) {
            if (r.err) giudica(false, testoErrore(r.err));
            else if (r.test === "ok") giudica(true, "Giusto! Tutti i controlli passati." + (r.out ? "\n\nUscita:\n" + r.out : ""));
            else giudica(false, r.test + (r.out ? "\n\nUscita:\n" + r.out : ""));
          });
        });
      });
      var vedi = btn("Guarda cosa fa", "", function () {
        var src = leggiCodice() + (e.prova ? "\n\n" + e.prova : "");
        lancia(vedi, function () { return Python.esegui(src, "", true).then(function (r) { parti(mostraTraccia(visivo, src, r), visivo); }); });
      });
      azioni.appendChild(verifica); azioni.appendChild(vedi);
      var chiesto = false, soluzione = btn("Soluzione", "", function () {
        if (!errori && !chiesto) { chiesto = true; soluzione.textContent = "Non hai provato: tocca ancora per vederla"; return; }
        soluzione.textContent = "Soluzione";
        var s = e.t === "comp" ? e.code.split("___").reduce(function (a, p, i) { return i ? a + e.sol[i - 1] + p : p; }, "") : e.sol;
        esito.hidden = false; esito.className = "esito"; esito.textContent = "Una soluzione possibile:\n\n" + s;
      });
      azioni.appendChild(soluzione);
    }
    card.appendChild(azioni); card.appendChild(esito); card.appendChild(visivo);
    return card;
  }

  /* ---------- pagine ---------- */
  function quanti(c) { return c.esercizi.filter(function (e) { return fatti[chiave(c, e)]; }).length; }

  function casa(m) {
    var tot = 0, ok = 0;
    CAP.forEach(function (c) { tot += c.esercizi.length; ok += quanti(c); });
    var eroe = el("section", "eroe"), testo = el("div");
    testo.appendChild(el("p", "meta", "Fondamenti di Programmazione in Python"));
    testo.appendChild(el("h1", "", "Impara Python, un pezzo alla volta."));
    testo.appendChild(el("p", "sotto", "Ascolta la lezione, guarda il codice muoversi in memoria, poi scrivi tu."));
    var prossimo = CAP.filter(function (c) { return quanti(c) < c.esercizi.length; })[0] || CAP[0];
    var a = el("a", "bottone primario grande", (ok ? "▶ Continua: " : "▶ Inizia: ") + prossimo.titolo); a.href = "#c" + prossimo.n; testo.appendChild(a);
    var l = el("a", "bottone grande", "🧪 Laboratorio"); l.href = "#lab"; testo.appendChild(l);
    var xp = leggi("xp", 0), stats = el("div", "stats");
    [["⚡", xp + " XP"], ["🏁", "Livello " + (Math.floor(xp / 100) + 1)], ["🔥", serie() + (serie() === 1 ? " giorno" : " giorni") + " di fila"]].forEach(function (s, i) {
      var d = el("span", "stat"); d.style.setProperty("--i", i); d.appendChild(el("b", "", s[0])); d.appendChild(document.createTextNode(s[1])); stats.appendChild(d);
    });
    testo.appendChild(stats);
    eroe.appendChild(testo);
    var p = tot ? ok / tot : 0, anello = el("div", "anello");
    anello.innerHTML = '<svg viewBox="0 0 120 120"><defs><linearGradient id="sfumato"><stop offset="0" stop-color="#6ff3e1"/><stop offset="1" stop-color="#c79bff"/></linearGradient></defs><circle cx="60" cy="60" r="52"/><circle class="pieno" cx="60" cy="60" r="52" style="--p:' + p + '"/></svg>';
    anello.appendChild(el("b", "", Math.round(p * 100) + "%")); anello.appendChild(el("small", "", ok + " / " + tot + " esercizi"));
    eroe.appendChild(anello);
    m.appendChild(eroe);
    var i = 0;
    [["🌱 Le basi", 3, 9], ["🗂️ Dati e strutture", 10, 15], ["🚀 Progetti", 16, 22]].forEach(function (g) {
      m.appendChild(el("h2", "", g[0]));
      var griglia = el("div", "griglia");
      CAP.filter(function (c) { return c.n >= g[1] && c.n <= g[2]; }).forEach(function (c) {
        var q = el("a", "capitolo" + (quanti(c) === c.esercizi.length ? " completo" : "")); q.href = "#c" + c.n;
        q.style.setProperty("--i", i); q.style.setProperty("--h", (170 + i * 19) % 360); i++;
        q.appendChild(el("span", "ico", c.ico));
        q.appendChild(el("small", "", "Capitolo " + c.n));
        q.appendChild(el("h3", "", c.titolo));
        q.appendChild(el("p", "", c.sommario));
        q.appendChild(barretta(quanti(c) / c.esercizi.length));
        q.appendChild(el("small", "", quanti(c) + " / " + c.esercizi.length + " esercizi"));
        griglia.appendChild(q);
      });
      m.appendChild(griglia);
    });
  }
  function barretta(p) { var b = el("div", "barretta"), i = el("i"); i.style.setProperty("--p", p); b.appendChild(i); return b; }

  function capitolo(m, c, scheda) {
    var testa = el("div", "intesta"), t = el("div");
    t.appendChild(el("p", "meta", "Capitolo " + c.n));
    t.appendChild(el("h1", "", c.ico + " " + c.titolo));
    testa.appendChild(t);
    var pr = el("div"); pr.appendChild(barretta(quanti(c) / c.esercizi.length)); pr.appendChild(el("small", "nota", quanti(c) + " / " + c.esercizi.length + " esercizi fatti"));
    testa.appendChild(pr); m.appendChild(testa);
    var schede = el("div", "schede");
    [["l", "1 · Lezione"], ["e", "2 · Esercizi (" + c.esercizi.length + ")"]].forEach(function (s) {
      var a = el("a", scheda === s[0] ? "on" : "", s[1]); a.href = "#c" + c.n + (s[0] === "e" ? "-es" : ""); schede.appendChild(a);
    });
    m.appendChild(schede);
    if (scheda === "l") {
      m.appendChild(lezione(c));
      var r = el("div", "ricorda");
      r.appendChild(el("h3", "", "Da ricordare"));
      var ul = el("ul"); c.ricorda.forEach(function (t) { ul.appendChild(ricco("li", "", t)); }); r.appendChild(ul); m.appendChild(r);
      var a = el("a", "bottone primario", "Ora tocca a te: esercizi →"); a.href = "#c" + c.n + "-es"; m.appendChild(a);
    } else {
      var lista = c.esercizi.slice().sort(function (a, b) { return ORD.indexOf(a.t) - ORD.indexOf(b.t); });
      lista.forEach(function (e) { m.appendChild(esercizio(c, e)); });
      var j = CAP.indexOf(c);
      if (CAP[j + 1]) { var n = el("a", "bottone", "Capitolo successivo: " + CAP[j + 1].titolo + " →"); n.href = "#c" + CAP[j + 1].n; m.appendChild(n); }
    }
  }

  var ESEMPI = {
    "Lista": "spesa = []\nspesa.append('pane')\nspesa.append('latte')\nspesa.insert(1, 'uova')\nspesa[0] = 'focaccia'\nspesa.remove('latte')\nprint(spesa)",
    "Dizionario": "rubrica = {}\nrubrica['Sara'] = '333'\nrubrica['Luca'] = '444'\nrubrica['Sara'] = '999'\nfor nome, numero in rubrica.items():\n    print(nome, numero)",
    "Ciclo": "totale = 0\nfor n in [3, 5, 7]:\n    totale += n\nprint(totale)",
    "Copia o stesso?": "a = [1, 2]\nb = a\nc = a[:]\nb.append(3)\nprint(a, b, c)",
    "Ricorsione": "def fattoriale(n):\n    if n <= 1:\n        return 1\n    return n * fattoriale(n - 1)\n\nprint(fattoriale(4))",
    "Oggetto": "class Auto:\n    def __init__(self, nome):\n        self.nome = nome\n        self.giri = 0\n    def giro(self):\n        self.giri += 1\n\nferrari = Auto('SF-26')\nferrari.giro()\nferrari.giro()",
    "Immagine": "N = (20, 20, 40)\nG = (255, 200, 0)\nimg = [[N] * 5 for _ in range(5)]\nfor i in range(5):\n    img[i][i] = G\n    img[i][4 - i] = G"
  };
  function lab(m) {
    m.appendChild(el("h1", "", "🧪 Laboratorio"));
    m.appendChild(el("p", "", "Scrivi qualsiasi cosa in Python e premi Visualizza: vedi nascere e cambiare ogni variabile, e la voce ti racconta cosa succede. (Ctrl+Invio per eseguire.)"));
    var ed = editor(leggi("lab", ESEMPI.Lista), 11);
    var chips = el("div", "chips");
    Object.keys(ESEMPI).forEach(function (k) { chips.appendChild(btn(k, "", function () { ed.value = ESEMPI[k]; salva("lab", ed.value); ed.dispatchEvent(new Event("input")); })); });
    ed.oninput = function () { salva("lab", ed.value); };
    var visivo = el("div", "visivo");
    var vai = btn("▶ Visualizza", "primario", function () {
      var src = ed.value; salva("lab", src);
      lancia(vai, function () { return Python.esegui(src, "", true).then(function (r) { parti(mostraTraccia(visivo, src, r), visivo); }); });
    });
    ed.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.ctrlKey) { e.preventDefault(); vai.click(); } });
    m.appendChild(chips); m.appendChild(ed);
    var az = el("div", "azioni"); az.appendChild(vai); m.appendChild(az); m.appendChild(visivo);
    m.appendChild(el("p", "nota", "Disponibili anche i file poesia.txt, rubrica.txt e la cartella Informatica. Le finestre grafiche (PyQt) non funzionano nel browser."));
  }

  function ripasso(m) {
    m.appendChild(el("h1", "", "🔁 Ripasso"));
    var lista = [];
    CAP.forEach(function (c) { c.esercizi.forEach(function (e) { if (fatti[chiave(c, e)]) lista.push([c, e]); }); });
    if (!lista.length) { m.appendChild(el("p", "", "Qui tornano gli esercizi che hai già risolto, dai più vecchi. Risolvine qualcuno e ripassa domani.")); return; }
    m.appendChild(el("p", "", "I cinque che non rivedi da più tempo. Riscrivili da zero, senza guardare."));
    lista.sort(function (a, b) { return fatti[chiave(a[0], a[1])] - fatti[chiave(b[0], b[1])]; });
    lista.slice(0, 5).forEach(function (x) {
      try { localStorage.removeItem("lib-" + chiave(x[0], x[1])); } catch (e) {}
      m.appendChild(el("p", "meta", "Capitolo " + x[0].n + " · " + x[0].titolo));
      var card = esercizio(x[0], x[1]); card.classList.remove("fatto"); m.appendChild(card);
    });
  }

  function disegna() {
    ferma(); zitto(); tasti = null;
    var h = location.hash.slice(1), m = $("#main");
    m.textContent = "";
    var mm = h.match(/^c(\d+)(-es)?$/);
    var c = mm && CAP.filter(function (x) { return x.n === +mm[1]; })[0];
    if (c) capitolo(m, c, mm[2] ? "e" : "l");
    else if (h === "lab") lab(m);
    else if (h === "ripasso") ripasso(m);
    else casa(m);
    document.querySelectorAll("nav a").forEach(function (a) { a.classList.toggle("on", a.dataset.n === (c ? "casa" : h || "casa")); });
    document.querySelectorAll("textarea.editor").forEach(veste);
    mostraXP();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", disegna);
  window.addEventListener("beforeunload", zitto);
  Python.quando(function (s) {
    var e = $("#stato"); e.className = "stato " + s;
    e.textContent = s === "pronto" ? "Python pronto" : s === "guasto" ? "Python non caricato (serve internet)" : "Python: carico…";
  });
  disegna();
})();
