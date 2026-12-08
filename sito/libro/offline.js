/* Dice quando il portale e' salvato sul dispositivo e si puo' usare in aereo. */
(function () {
  "use strict";
  var s = document.getElementById("offline"), sw = navigator.serviceWorker;
  function di(classe, testo) { s.className = "stato " + classe; s.textContent = testo; }
  if (!sw) return di("guasto", "Offline non disponibile in questo browser");
  var pronto = function () { di("pronto", "✈ Pronto per l'aereo"); };
  di("carico", "✈ Salvo per l'aereo…");
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  sw.register("sw.js", { updateViaCache: "none" }).then(function (r) {
    if (r.active) return pronto();
    var n = r.installing || r.waiting;
    var guarda = function () {
      if (n.state === "activated") pronto();
      if (n.state === "redundant") di("guasto", "✈ Non salvato: ricarica con internet");
    };
    n.addEventListener("statechange", guarda); guarda();
  }).catch(function () { if (sw.controller) pronto(); else di("guasto", "✈ Non salvato: ricarica con internet"); });
})();
