/* Capitoli 3-9.  Passo lezione: d = voce, c = codice, l = righe accese, v = variabili, out = uscita, img = [[titolo,testo]], t = titolo.
   Esercizi: pred {q,code} · guid {q,passi,sol,test,prova} · comp {q,code con ___,sol[],test} · solo {q,start,sol,test,prova} */
window.CAPITOLI = [];
(function () {
var R = String.raw;
window.CAPITOLI.push(
{ n: 3, ico: "🔢", titolo: "Numeri, testi e variabili", sommario: "Calcoli, stringhe, tipi e conversioni.",
lezione: [
 { t: "Python è un esecutore", d: "Un programma è una lista di istruzioni. Python le legge **dall'alto in basso** e le esegue una alla volta.", img: [["Tu scrivi", "il codice"], ["Python legge", "una riga alla volta"], ["Succede qualcosa", "calcoli, scritte, dati salvati"]] },
 { d: "Ci sono due divisioni diverse. Una barra dà il risultato con la virgola. Due barre danno la parte intera. Il percento dà il **resto**.", c: "print(15 / 2)\nprint(15 // 2)\nprint(15 % 2)\nprint(2 ** 8)", l: [1], out: "7.5" },
 { d: "Quindici diviso due, parte intera, fa sette. E avanza uno: è il resto. Due asterischi invece fanno la potenza.", l: [2, 3, 4], out: "7.5\n7\n1\n256" },
 { d: "Una **variabile** è un'etichetta attaccata a un valore. A sinistra dell'uguale il nome, a destra il valore.", c: "raggio = 10\narea = 3.14 * raggio ** 2\nraggio = raggio * 2", l: [1], v: { raggio: 10 } },
 { d: "Python prima calcola la parte destra, poi attacca l'etichetta `area` al risultato.", l: [2], v: { raggio: 10, area: { fl: "314.0" } } },
 { d: "Ora raggio raddoppia. Attenzione: `area` **non** si aggiorna da sola, perché era stata calcolata prima.", l: [3], v: { raggio: 20, area: { fl: "314.0" } } },
 { d: "Un testo tra apici si chiama **stringa**. Con il più le unisci, con l'asterisco le ripeti.", c: "saluto = 'Buon ' + 'giorno'\nboom = 'tic ' * 3 + 'BOOM'", l: [1, 2], v: { saluto: "Buon giorno", boom: "tic tic tic BOOM" } },
 { d: "Ogni valore ha un **tipo**. Non puoi sommare un testo e un numero: devi convertire, con `str` oppure `int`.", c: "voto = '28'\nnumero = int(voto) + 2\nfrase = 'Voto: ' + str(numero)", l: [1, 2, 3], v: { voto: "28", numero: 30, frase: "Voto: 30" } }
],
ricorda: ["`/` divide, `//` parte intera, `%` resto, `**` potenza.", "`=` assegna un valore a un nome: non è l'uguale della matematica.", "`int()`, `float()`, `str()` convertono tra tipi."],
esercizi: [
 { t: "pred", q: "Che cosa stampa?", code: "print(17 // 5, 17 % 5)\nprint(10 / 4)" },
 { t: "pred", q: "Attento ai tipi.", code: "a = '3'\nprint(a * 3)\nprint(int(a) * 3)" },
 { t: "pred", q: "Che valore ha x alla fine?", code: "x = 5\ny = x\nx += 10\nprint(x, y)" },
 { t: "guid", q: "Calcola l'area di un rettangolo.", passi: [["Crea `base` che vale 8", "base = 8"], ["Crea `altezza` che vale 5", "altezza = 5"], ["Crea `area` come base per altezza", "area = base * altezza"], ["Stampa l'area", "print(area)"]], sol: "base = 8\naltezza = 5\narea = base * altezza\nprint(area)", test: "assert base == 8 and altezza == 5, 'Controlla base e altezza'\nassert area == 40, 'area deve essere base * altezza'\nassert '40' in _out, 'Stampa l area'" },
 { t: "comp", q: "Trasforma 135 minuti in ore e minuti.", code: "totale = 135\nore = totale ___ 60\nminuti = totale ___ 60\nprint(ore, minuti)", sol: ["//", "%"], test: "assert (ore, minuti) == (2, 15), 'Servono la divisione intera e il resto'" },
 { t: "comp", q: "Componi la frase unendo testo e numero.", code: "giri = 57\nfrase = 'Giri: ' + ___(giri)\nprint(frase)", sol: ["str"], test: "assert frase == 'Giri: 57'" },
 { t: "solo", q: "Hai `celsius = 25`. Crea `fahrenheit` con la formula: celsius per 9, diviso 5, più 32.", start: "celsius = 25\n", sol: "celsius = 25\nfahrenheit = celsius * 9 / 5 + 32", test: "assert fahrenheit == 77, 'Con 25 gradi deve venire 77.0'" },
 { t: "solo", q: "Scambia i valori di `a` e `b` (alla fine a vale 'treno' e b vale 'auto').", start: "a = 'auto'\nb = 'treno'\n", sol: "a = 'auto'\nb = 'treno'\na, b = b, a", test: "assert (a, b) == ('treno', 'auto')" }
]},

{ n: 4, ico: "🧩", titolo: "Funzioni e moduli", sommario: "def, return, parametri, import.",
lezione: [
 { t: "Una macchinetta", d: "Una **funzione** è come una macchinetta: le dai qualcosa, lavora, ti restituisce un risultato.", img: [["Argomenti", "quello che entra"], ["def", "le istruzioni dentro"], ["return", "quello che esce"]] },
 { d: "Con `def` la **definisci**. Il corpo è spostato a destra di quattro spazi. Per ora non viene eseguito niente.", c: "def cubo(x):\n    risultato = x ** 3\n    return risultato\n\nv = cubo(5)", l: [1, 2, 3], v: {} },
 { d: "La **chiamata** è il momento in cui parte davvero. Il numero 5 entra nel parametro `x`.", l: [5, 1], v: { x: 5 } },
 { d: "Dentro la funzione nasce `risultato`. È una variabile **locale**: fuori non esiste.", l: [2], v: { x: 5, risultato: 125 } },
 { d: "`return` consegna il valore a chi ha chiamato. Le variabili locali spariscono e resta solo `v`.", l: [3, 5], v: { v: 125 } },
 { d: "Stampare e restituire non sono la stessa cosa. Senza `return`, una funzione restituisce **None**, cioè niente.", c: "def stampa(x):\n    print(x)\n\nr = stampa(3)", l: [4], v: { r: null }, out: "3" },
 { d: "I parametri possono avere un valore **di default**, usato se non lo passi. E puoi restituire più valori insieme.", c: "def saluta(nome='amico'):\n    return 'Ciao ' + nome\n\ndef dividi(a, b):\n    return a // b, a % b\n\ns = saluta()\nq, r = dividi(7, 2)", l: [7, 8], v: { s: "Ciao amico", q: 3, r: 1 } },
 { d: "Un **modulo** è un file con funzioni già pronte. Con `import` lo carichi.", c: "import math\nx = math.sqrt(49)\ny = round(math.pi, 2)", l: [1, 2, 3], v: { x: { fl: "7.0" }, y: { fl: "3.14" } } }
],
ricorda: ["`def nome(parametri):` definisce, `nome(argomenti)` chiama.", "`return` restituisce, `print` mostra soltanto.", "Le variabili create dentro la funzione vivono solo lì."],
esercizi: [
 { t: "pred", q: "Che cosa stampa?", code: "def doppio(n):\n    return n * 2\n\nprint(doppio(doppio(3)))" },
 { t: "pred", q: "La trappola classica.", code: "def somma(a, b):\n    print(a + b)\n\nx = somma(2, 3)\nprint(x)" },
 { t: "pred", q: "Parametri di default.", code: "def f(a=1, b=10):\n    return a + b\n\nprint(f())\nprint(f(5))\nprint(f(b=1))" },
 { t: "guid", q: "Scrivi la funzione `area_cerchio(raggio)` (usa 3.14).", passi: [["Intestazione con def e due punti", "def area_cerchio(raggio):"], ["Dentro, con 4 spazi: calcola l'area", "    area = 3.14 * raggio ** 2"], ["Restituiscila", "    return area"]], sol: "def area_cerchio(raggio):\n    area = 3.14 * raggio ** 2\n    return area", prova: "print(area_cerchio(10))", test: "assert area_cerchio(10) == 314, 'area_cerchio(10) deve restituire 314.0'\nassert area_cerchio(1) == 3.14" },
 { t: "comp", q: "Completa la conversione di secondi in ore, minuti, secondi.", code: "def hms(sec):\n    ore = sec // 3600\n    sec = sec ___ 3600\n    minuti = sec // ___\n    secondi = sec % 60\n    ___ ore, minuti, secondi", sol: ["%", "60", "return"], prova: "print(hms(4000))", test: "assert hms(4000) == (1, 6, 40)\nassert hms(59) == (0, 0, 59)" },
 { t: "comp", q: "Usa il modulo math per l'ipotenusa.", code: "___ math\n\ndef ipotenusa(a, b):\n    return math.___(a**2 + b**2)", sol: ["import", "sqrt"], prova: "print(ipotenusa(3, 4))", test: "assert ipotenusa(3, 4) == 5" },
 { t: "solo", q: "Scrivi `media(a, b, c)` che restituisce la media dei tre numeri.", start: "def media(a, b, c):\n    ", sol: "def media(a, b, c):\n    return (a + b + c) / 3", prova: "print(media(24, 27, 30))", test: "assert media(24, 27, 30) == 27, 'Hai restituito il valore con return?'\nassert media(0, 0, 3) == 1" },
 { t: "solo", q: "Scrivi `volume_cilindro(raggio=1, altezza=1)` usando 3.14.", start: "", sol: "def volume_cilindro(raggio=1, altezza=1):\n    return 3.14 * raggio ** 2 * altezza", prova: "print(volume_cilindro(2, 3))", test: "assert abs(volume_cilindro() - 3.14) < 1e-9, 'Con i default deve fare 3.14'\nassert abs(volume_cilindro(2, 3) - 37.68) < 1e-9" }
]},

{ n: 5, ico: "🔀", titolo: "Booleani e condizioni", sommario: "True, False, confronti, if elif else.",
lezione: [
 { t: "Vero o falso", d: "Un **booleano** ha solo due valori: `True` o `False`. Li ottieni con i confronti.", c: "voto = 24\nsufficiente = voto >= 18\nlode = voto == 31", l: [1, 2, 3], v: { voto: 24, sufficiente: true, lode: false } },
 { d: "Un uguale assegna. **Due uguali** confrontano. È l'errore più comune.", img: [["x = 3", "metti 3 dentro x"], ["x == 3", "x vale 3? risponde True o False"]] },
 { d: "`and` è vero solo se sono veri entrambi. `or` se almeno uno è vero. `not` ribalta.", c: "pioggia = False\nnuvole = True\nbrutto = pioggia or nuvole\ntempesta = pioggia and nuvole\nsereno = not nuvole", l: [3, 4, 5], v: { pioggia: false, nuvole: true, brutto: true, tempesta: false, sereno: false } },
 { d: "Con `if` il programma sceglie la strada. Il blocco indentato parte **solo se** la condizione è vera.", c: "voto = 27\nif voto < 18:\n    esito = 'riprova'\nelif voto < 24:\n    esito = 'ok'\nelse:\n    esito = 'bene'", l: [1], v: { voto: 27 } },
 { d: "27 è minore di 18? No, salta. È minore di 24? No, salta ancora.", l: [2, 4], v: { voto: 27 } },
 { d: "Allora entra in `else`. Viene eseguito **un solo ramo**, il primo vero.", l: [6, 7], v: { voto: 27, esito: "bene" } },
 { d: "`in` controlla se qualcosa è contenuto. E ricorda: zero, stringa vuota e lista vuota valgono come falso.", c: "frase = 'Che bel tempo'\na = 'bel' in frase\nb = 'che' in frase\nc = bool('')", l: [2, 3, 4], v: { a: true, b: false, c: false } }
],
ricorda: ["`==` confronta, `=` assegna.", "In una catena `if / elif / else` parte un solo ramo.", "0, '', [] e None valgono come False. Maiuscole e minuscole sono diverse."],
esercizi: [
 { t: "pred", q: "Vero o falso?", code: "print(3 < 5 and 5 < 4)\nprint(not 10 == 11)\nprint('M' in 'mario')" },
 { t: "pred", q: "Quali rami partono?", code: "x = 10\nif x > 5:\n    print('A')\nif x > 8:\n    print('B')\nelif x > 2:\n    print('C')" },
 { t: "guid", q: "Scrivi `segno(n)`: restituisce 'positivo', 'negativo' o 'zero'.", passi: [["Definisci la funzione", "def segno(n):"], ["Se n è maggiore di 0 restituisci 'positivo'", "    if n > 0:\n        return 'positivo'"], ["Altrimenti se è minore di 0", "    elif n < 0:\n        return 'negativo'"], ["Altrimenti", "    else:\n        return 'zero'"]], sol: "def segno(n):\n    if n > 0:\n        return 'positivo'\n    elif n < 0:\n        return 'negativo'\n    else:\n        return 'zero'", prova: "print(segno(-3))", test: "assert segno(5) == 'positivo'\nassert segno(-2) == 'negativo'\nassert segno(0) == 'zero'" },
 { t: "comp", q: "Un anno è bisestile se è divisibile per 4 e non per 100, oppure se è divisibile per 400.", code: "def bisestile(a):\n    return (a % 4 == 0 ___ a % 100 ___ 0) ___ a % 400 == 0", sol: ["and", "!=", "or"], prova: "print(bisestile(2028))", test: "assert bisestile(2028) and bisestile(2000)\nassert not bisestile(1900) and not bisestile(2026)" },
 { t: "solo", q: "Scrivi `pari(n)` che restituisce True se n è pari, senza usare if.", start: "def pari(n):\n    ", sol: "def pari(n):\n    return n % 2 == 0", prova: "print(pari(4), pari(7))", test: "assert pari(4) is True and pari(7) is False and pari(0) is True\nassert 'if' not in _src.split(), 'Prova senza if: il confronto è già un booleano'" },
 { t: "solo", q: "Scrivi `massimo(a, b, c)` senza usare max.", start: "def massimo(a, b, c):\n    ", sol: "def massimo(a, b, c):\n    m = a\n    if b > m:\n        m = b\n    if c > m:\n        m = c\n    return m", prova: "print(massimo(3, 9, 2))", test: "assert 'max(' not in _src, 'Senza max'\nfor t in [(1,2,3),(3,2,1),(2,3,1),(5,5,1),(-1,-5,-3)]: assert massimo(*t) == max(t), 'Sbaglia con ' + str(t)" },
 { t: "solo", q: "Scrivi `giorni(mese)`: 'feb' ha 28 giorni, 'apr','giu','set','nov' ne hanno 30, gli altri 31.", start: "", sol: "def giorni(mese):\n    if mese == 'feb':\n        return 28\n    elif mese in ['apr', 'giu', 'set', 'nov']:\n        return 30\n    return 31", prova: "print(giorni('apr'))", test: "assert giorni('feb') == 28 and giorni('nov') == 30 and giorni('gen') == 31 and giorni('giu') == 30" }
]},

{ n: 6, ico: "🚃", titolo: "Liste, tuple, indici", sommario: "Sequenze, indici, slicing.",
lezione: [
 { t: "Un treno di vagoni", d: "Una **lista** è un treno di vagoni in fila. Ogni vagone ha un numero, l'**indice**, che parte da **zero**.", c: "colori = ['blu', 'rosso', 'verde', 'giallo']", l: [1], v: { colori: ["blu", "rosso", "verde", "giallo"] } },
 { d: "`colori[0]` è il primo. Con gli indici negativi conti dalla fine: meno uno è l'ultimo.", c: "colori = ['blu', 'rosso', 'verde', 'giallo']\nprimo = colori[0]\nultimo = colori[-1]", l: [2, 3], v: { colori: ["blu", "rosso", "verde", "giallo"], primo: "blu", ultimo: "giallo" } },
 { d: "Lo **slicing** ritaglia un pezzo. Da uno a tre vuol dire posizioni uno e due: la fine è **esclusa**.", c: "colori = ['blu', 'rosso', 'verde', 'giallo']\nmezzo = colori[1:3]\ncoda = colori[2:]", l: [2, 3], v: { colori: ["blu", "rosso", "verde", "giallo"], mezzo: ["rosso", "verde"], coda: ["verde", "giallo"] } },
 { d: "Le liste si possono **modificare**: cambi un vagone assegnando alla sua posizione.", c: "colori = ['blu', 'rosso', 'verde']\ncolori[1] = 'nero'", l: [2], v: { colori: ["blu", "nero", "verde"] } },
 { d: "La **tupla** si scrive con le tonde ed è **immutabile**: una volta creata non cambia. Anche le stringhe non si modificano.", c: "punto = (3, 7)\nx, y = punto", l: [1, 2], v: { punto: { tuple: [3, 7] }, x: 3, y: 7 } },
 { d: "L'ultima riga si chiama **spacchettamento**: i valori vanno nelle variabili, in ordine.", l: [2] },
 { d: "Ci sono funzioni comode: lunghezza, somma, minimo, massimo e ordinamento. `sorted` crea una **nuova** lista.", c: "v = [10, 1, 20]\nn = len(v)\ns = sum(v)\no = sorted(v)", l: [2, 3, 4], v: { v: [10, 1, 20], n: 3, s: 31, o: [1, 10, 20] } }
],
ricorda: ["Gli indici partono da 0; `-1` è l'ultimo.", "`seq[a:b]` va da a fino a b **escluso**.", "Liste modificabili, tuple e stringhe no."],
esercizi: [
 { t: "pred", q: "Indici.", code: "s = 'abracadabra'\nprint(s[0], s[2], s[-1])\nprint(len(s))" },
 { t: "pred", q: "Slicing.", code: "n = [2, 3, 5, 7, 11]\nprint(n[1:3])\nprint(n[:2])\nprint(n[3:])" },
 { t: "pred", q: "Somma e ripetizione di liste.", code: "a = [1, 2] + [3]\nprint(a)\nprint([0] * 4)\nprint(3 in a)" },
 { t: "guid", q: "Costruisci e modifica una griglia di partenza.", passi: [["Crea `griglia` con 'Leclerc', 'Norris', 'Verstappen'", "griglia = ['Leclerc', 'Norris', 'Verstappen']"], ["Salva il primo in `pole`", "pole = griglia[0]"], ["Sostituisci Norris (posizione 1) con 'Hamilton'", "griglia[1] = 'Hamilton'"], ["Salva in `ultimi` gli ultimi due", "ultimi = griglia[-2:]"]], sol: "griglia = ['Leclerc', 'Norris', 'Verstappen']\npole = griglia[0]\ngriglia[1] = 'Hamilton'\nultimi = griglia[-2:]", test: "assert pole == 'Leclerc'\nassert griglia == ['Leclerc', 'Hamilton', 'Verstappen']\nassert ultimi == ['Hamilton', 'Verstappen']" },
 { t: "comp", q: "Spezza un codice nei suoi campi.", code: "cf = 'ROSMRA05'\ncognome = cf[___:3]\nnome = cf[3:___]\nanno = cf[___:]", sol: ["0", "6", "-2"], test: "assert (cognome, nome, anno) == ('ROS', 'MRA', '05')" },
 { t: "comp", q: "Restituisci quoziente e resto insieme e spacchettali.", code: "def qr(a, b):\n    return a // b___ a % b\n\nq___ r = qr(17, 5)", sol: [",", ","], test: "assert (q, r) == (3, 2)" },
 { t: "solo", q: "Scrivi `estremi(lst)` che restituisce una tupla (primo, ultimo).", start: "def estremi(lst):\n    ", sol: "def estremi(lst):\n    return (lst[0], lst[-1])", prova: "print(estremi([4, 8, 15]))", test: "assert estremi([4,8,15]) == (4,15)\nassert estremi('ciao') == ('c','o')" },
 { t: "solo", q: "Scrivi `gira(lst)` che restituisce una nuova lista con il primo elemento spostato in fondo.", start: "def gira(lst):\n    ", sol: "def gira(lst):\n    return lst[1:] + lst[:1]", prova: "print(gira([1, 2, 3]))", test: "a=[1,2,3]\nassert gira(a) == [2,3,1]\nassert a == [1,2,3], 'Non modificare la lista originale'\nassert gira([]) == []" }
]},

{ n: 7, ico: "🔁", titolo: "Cicli for e while", sommario: "Ripetere, accumulare, cercare.",
lezione: [
 { t: "Fare un giro per ogni vagone", d: "Il ciclo `for` prende gli elementi **uno alla volta** e ripete il blocco per ciascuno.", c: "totale = 0\nfor n in [3, 5, 7]:\n    totale += n", l: [1], v: { totale: 0 } },
 { d: "Primo giro: `n` vale 3 e totale diventa 3.", l: [2, 3], v: { totale: 3, n: 3 } },
 { d: "Secondo giro: `n` vale 5, totale diventa 8.", l: [2, 3], v: { totale: 8, n: 5 } },
 { d: "Terzo giro: `n` vale 7, totale diventa 15. Gli elementi sono finiti, il ciclo si ferma. Questo schema si chiama **accumulatore**.", l: [3], v: { totale: 15, n: 7 } },
 { d: "Per costruire una lista parti da vuota e aggiungi a ogni giro.", c: "cubi = []\nfor v in [2, 3, 4]:\n    cubi.append(v ** 3)", l: [1, 2, 3], v: { cubi: [8, 27, 64] } },
 { d: "`range` genera numeri. `range(3)` dà zero, uno, due. `range(2, 10, 3)` parte da due e salta di tre.", c: "a = list(range(3))\nb = list(range(2, 10, 3))", l: [1, 2], v: { a: [0, 1, 2], b: [2, 5, 8] } },
 { d: "Se devi **modificare** la lista, scorri gli indici.", c: "v = [2, 3, 4]\nfor i in range(len(v)):\n    v[i] = v[i] * 10", l: [2, 3], v: { v: [20, 30, 40], i: 2 } },
 { d: "Il `while` ripete **finché** la condizione è vera. Qualcosa dentro deve cambiare, altrimenti non finisce mai.", c: "k = 2\nwhile 15 % k != 0:\n    k += 1", l: [2, 3], v: { k: 3 } },
 { d: "`break` esce subito dal ciclo. `continue` salta al giro successivo. E le **comprensioni** scrivono un ciclo in una riga.", c: "quadrati = [i ** 2 for i in range(5)]\npari = [x for x in quadrati if x % 2 == 0]", l: [1, 2], v: { quadrati: [0, 1, 4, 9, 16], pari: [0, 4, 16] } }
],
ricorda: ["`for x in seq` per scorrere, `range(len(seq))` per avere gli indici.", "Accumulatore: inizializza prima del ciclo, aggiorna dentro, usa dopo.", "Nella ricerca, il `return False` va **fuori** dal ciclo."],
esercizi: [
 { t: "pred", q: "range.", code: "for i in range(1, 8, 3):\n    print(i)" },
 { t: "pred", q: "Segui l'accumulatore.", code: "s = ''\nfor c in 'abc':\n    s = c + s\n    print(s)" },
 { t: "pred", q: "break e continue.", code: "for n in [1, 2, 3, 4, 5]:\n    if n == 2:\n        continue\n    if n == 4:\n        break\n    print(n)" },
 { t: "guid", q: "Scrivi `somma(valori)` senza usare sum.", passi: [["Definisci la funzione", "def somma(valori):"], ["Parti con un totale a zero", "    s = 0"], ["Scorri i valori", "    for v in valori:"], ["Aggiungi ogni valore", "        s += v"], ["Fuori dal ciclo restituisci", "    return s"]], sol: "def somma(valori):\n    s = 0\n    for v in valori:\n        s += v\n    return s", prova: "print(somma([1, 2, 3]))", test: "assert 'sum(' not in _src\nassert somma([1,2,3]) == 6, 'Controlla che return sia fuori dal for'\nassert somma([]) == 0" },
 { t: "comp", q: "Trova il massimo di una lista.", code: "def massimo(valori):\n    m = valori[___]\n    for v in valori:\n        if v ___ m:\n            m = ___\n    return m", sol: ["0", ">", "v"], prova: "print(massimo([10, 1, 20, 5]))", test: "assert massimo([10,1,20,5]) == 20 and massimo([-5,-2,-9]) == -2" },
 { t: "comp", q: "Il numero è primo?", code: "def primo(n):\n    k = 2\n    ___ k < n and n % k != 0:\n        k ___ 1\n    return k == n", sol: ["while", "+="], prova: "print(primo(13))", test: "assert primo(13) and primo(2) and not primo(10) and not primo(9)" },
 { t: "solo", q: "Scrivi `indice(lst, x)`: la posizione di x, oppure -1. Senza usare .index", start: "def indice(lst, x):\n    ", sol: "def indice(lst, x):\n    for i in range(len(lst)):\n        if lst[i] == x:\n            return i\n    return -1", prova: "print(indice([10, 1, 20], 20))", test: "assert '.index' not in _src\nassert indice([10,1,20],20) == 2 and indice([10,1,20],10) == 0 and indice([10,1,20],30) == -1" },
 { t: "solo", q: "Scrivi `ordinata(lst)`: True se la lista è in ordine crescente. Senza sorted.", start: "def ordinata(lst):\n    ", sol: "def ordinata(lst):\n    for i in range(len(lst) - 1):\n        if lst[i] > lst[i + 1]:\n            return False\n    return True", prova: "print(ordinata([1, 3, 2]))", test: "assert 'sort' not in _src\nassert ordinata([1,2,2,5]) and not ordinata([2,3,1]) and ordinata([]) and ordinata([1])" },
 { t: "solo", q: "Scrivi `fizzbuzz(n)`: lista da 1 a n dove i multipli di 3 diventano 'Fizz', di 5 'Buzz', di entrambi 'FizzBuzz'.", start: "def fizzbuzz(n):\n    ", sol: "def fizzbuzz(n):\n    r = []\n    for i in range(1, n + 1):\n        if i % 15 == 0:\n            r.append('FizzBuzz')\n        elif i % 3 == 0:\n            r.append('Fizz')\n        elif i % 5 == 0:\n            r.append('Buzz')\n        else:\n            r.append(i)\n    return r", prova: "print(fizzbuzz(5))", test: "r = fizzbuzz(15)\nassert r[:5] == [1,2,'Fizz',4,'Buzz'], 'I primi cinque non tornano'\nassert r[14] == 'FizzBuzz' and len(r) == 15" }
]},

{ n: 8, ico: "🪪", titolo: "Oggetti, identità e metodi", sommario: "Tutto è un oggetto. Copie e alias.",
lezione: [
 { t: "Tutto è un oggetto", d: "In Python ogni valore è un **oggetto**, con un tipo, un valore e un'**identità**, come una carta d'identità.", img: [["Tipo", "int, str, list…"], ["Valore", "il contenuto"], ["Identità", "quale oggetto è: `id(x)`"]] },
 { d: "Una variabile non **contiene** l'oggetto: lo **indica**. Qui `b` indica la stessa lista di `a`.", c: "a = [1, 2]\nb = a\nb.append(3)", l: [1, 2], v: { a: [1, 2], b: [1, 2] } },
 { d: "Aggiungo tre tramite `b`... e cambia anche `a`! Perché la lista è **una sola**, con due etichette.", l: [3], v: { a: [1, 2, 3], b: [1, 2, 3] } },
 { d: "Per avere una **copia** vera usa lo slicing completo. Ora sono due liste diverse.", c: "a = [1, 2]\nc = a[:]\nc.append(3)", l: [2, 3], v: { a: [1, 2], c: [1, 2, 3] } },
 { d: "Un **metodo** è una funzione attaccata a un oggetto, e si chiama col punto. `append` aggiunge in fondo, `insert` in una posizione.", c: "v = ['uno', 'due']\nv.append('tre')\nv.insert(0, 'zero')", l: [2, 3], v: { v: ["zero", "uno", "due", "tre"] } },
 { d: "`pop` toglie e ti restituisce l'elemento. `remove` toglie la prima occorrenza di un valore.", c: "v = [10, 20, 30, 20]\nx = v.pop()\nv.remove(20)", l: [2, 3], v: { v: [10, 30], x: 20 } },
 { d: "Anche le funzioni sono oggetti: puoi passarle ad altre funzioni. E il valore **None** significa nessun valore.", c: "def quadrato(x):\n    return x * x\n\nf = quadrato\ny = f(4)", l: [4, 5], v: { y: 16 } }
],
ricorda: ["`b = a` non copia: due nomi, un oggetto. Per copiare: `a[:]`.", "`==` confronta i valori, `is` le identità.", "`append`, `sort`, `reverse` modificano la lista e restituiscono None."],
esercizi: [
 { t: "pred", q: "Alias o copia?", code: "a = [1]\nb = a\nc = a[:]\na.append(2)\nprint(b)\nprint(c)" },
 { t: "pred", q: "La funzione modifica la lista originale?", code: "def f(lst):\n    lst.append(0)\n\ndef g(lst):\n    lst = lst + [9]\n\nv = [5]\nf(v)\ng(v)\nprint(v)" },
 { t: "pred", q: "Il metodo che inganna.", code: "v = [3, 1, 2]\nx = v.sort()\nprint(x)\nprint(v)" },
 { t: "guid", q: "Gestisci una coda ai box.", passi: [["Crea `coda` con 'A' e 'B'", "coda = ['A', 'B']"], ["Aggiungi 'C' in fondo", "coda.append('C')"], ["Inserisci 'X' all'inizio", "coda.insert(0, 'X')"], ["Togli il primo e salvalo in `servito`", "servito = coda.pop(0)"]], sol: "coda = ['A', 'B']\ncoda.append('C')\ncoda.insert(0, 'X')\nservito = coda.pop(0)", test: "assert servito == 'X'\nassert coda == ['A','B','C']" },
 { t: "comp", q: "Ruota la lista di una posizione a destra, modificandola.", code: "def ruota(lst):\n    ultimo = lst.___()\n    lst.___(0, ultimo)", sol: ["pop", "insert"], prova: "v = [1, 2, 3]\nruota(v)\nprint(v)", test: "v=[1,2,3]\nassert ruota(v) is None\nassert v == [3,1,2]" },
 { t: "solo", q: "Scrivi `senza_doppi(lst)`: nuova lista senza ripetizioni, mantenendo l'ordine. L'originale non cambia.", start: "def senza_doppi(lst):\n    ", sol: "def senza_doppi(lst):\n    r = []\n    for x in lst:\n        if x not in r:\n            r.append(x)\n    return r", prova: "print(senza_doppi([1, 2, 1, 3, 2]))", test: "a=[3,1,3,2,1]\nassert senza_doppi(a) == [3,1,2]\nassert a == [3,1,3,2,1], 'Non modificare l originale'" },
 { t: "solo", q: "Scrivi `raddoppia(lst)` che MODIFICA la lista raddoppiando ogni elemento (non restituisce niente).", start: "def raddoppia(lst):\n    ", sol: "def raddoppia(lst):\n    for i in range(len(lst)):\n        lst[i] *= 2", prova: "v = [1, 2, 3]\nraddoppia(v)\nprint(v)", test: "v=[1,2,3]\nraddoppia(v)\nassert v == [2,4,6], 'La lista originale deve cambiare: usa gli indici'" },
 { t: "solo", q: "Scrivi `applica(f, lst)`: nuova lista con f applicata a ogni elemento.", start: "def applica(f, lst):\n    ", sol: "def applica(f, lst):\n    return [f(x) for x in lst]", prova: "print(applica(str, [1, 2]))", test: "assert applica(abs, [-1,2,-3]) == [1,2,3]\nassert applica(str, [1]) == ['1']" }
]},

{ n: 9, ico: "🔤", titolo: "Metodi delle stringhe", sommario: "split, strip, replace, find, count.",
lezione: [
 { t: "Le stringhe non cambiano", d: "I metodi delle stringhe **non modificano** l'originale: ne creano una nuova. Devi salvarla.", c: "s = 'Il Numero'\nbasso = s.lower()\nalto = s.upper()", l: [2, 3], v: { s: "Il Numero", basso: "il numero", alto: "IL NUMERO" } },
 { d: "`count` conta quante volte compare un pezzo. `find` dice dove inizia, oppure meno uno se non c'è.", c: "s = 'che bello'\nn = s.count('e')\np = s.find('bello')\nq = s.find('ciao')", l: [2, 3, 4], v: { s: "che bello", n: 2, p: 4, q: -1 } },
 { d: "`split` taglia la stringa e produce una **lista**.", c: "riga = 'Marco: 5551234'\nparti = riga.split(':')", l: [2], v: { riga: "Marco: 5551234", parti: ["Marco", " 5551234"] } },
 { d: "Nota lo spazio rimasto. `strip` toglie gli spazi ai bordi.", c: "num = ' 5551234 '\npulito = num.strip()", l: [2], v: { num: " 5551234 ", pulito: "5551234" } },
 { d: "`replace` sostituisce. `join` fa il contrario di split: unisce una lista con un collante.", c: "s = 'ciao Bruno'\nt = s.replace('Bruno', 'Sara')\nu = '-'.join(['a', 'b', 'c'])", l: [2, 3], v: { t: "ciao Sara", u: "a-b-c" } },
 { d: "Per comporre frasi usa le **f-string**: metti le variabili tra graffe. Il libro usa `format`, che fa la stessa cosa.", c: "giri = 57\na = f'Mancano {giri} giri'\nb = 'Mancano {} giri'.format(giri)", l: [2, 3], v: { giri: 57, a: "Mancano 57 giri", b: "Mancano 57 giri" } },
 { d: "Ricetta tipica da esame: abbassa tutto, dividi in righe, spezza ogni riga, e riempi un **dizionario**.", img: [["testo", "'Marco: 55\\nSara: 66'"], ["splitlines()", "una stringa per riga"], ["split(':')", "nome e numero"], ["strip()", "via gli spazi"], ["dizionario", "`d[nome] = numero`"]] }
],
ricorda: ["Salva sempre il risultato: `s = s.lower()`.", "`split` stringa → lista, `join` lista → stringa.", "`find` restituisce -1 se non trova."],
esercizi: [
 { t: "pred", q: "L'originale cambia?", code: "s = 'Ciao'\ns.upper()\nprint(s)\nprint(s.upper())" },
 { t: "pred", q: "split.", code: "print('a,b,,c'.split(','))\nprint('  due   parole '.split())" },
 { t: "guid", q: "Scrivi `conta_vocali(s)`.", passi: [["Definisci la funzione", "def conta_vocali(s):"], ["Metti tutto minuscolo", "    s = s.lower()"], ["Contatore a zero", "    n = 0"], ["Per ogni vocale in 'aeiou', aggiungi quante volte compare", "    for v in 'aeiou':\n        n += s.count(v)"], ["Restituisci", "    return n"]], sol: "def conta_vocali(s):\n    s = s.lower()\n    n = 0\n    for v in 'aeiou':\n        n += s.count(v)\n    return n", prova: "print(conta_vocali('Che bello'))", test: "assert conta_vocali('AEIOU') == 5, 'E le maiuscole?'\nassert conta_vocali('che bello andare a spasso') == 9\nassert conta_vocali('xyz') == 0" },
 { t: "comp", q: "Cerca un numero in un elenco di testo.", code: "def cerca(elenco, nome):\n    for riga in elenco.___():\n        n, num = riga.___(':')\n        if n.strip() == nome:\n            return num.___()\n    return 'Non esiste'", sol: ["splitlines", "split", "strip"], prova: "print(cerca('Marco: 555\\nSara: 666', 'Sara'))", test: "e='Marco: 555\\nSara: 666'\nassert cerca(e,'Sara') == '666' and cerca(e,'Luca') == 'Non esiste'" },
 { t: "solo", q: "Scrivi `acronimo(frase)`: le iniziali in maiuscolo. 'gran premio italia' → 'GPI'.", start: "def acronimo(frase):\n    ", sol: "def acronimo(frase):\n    r = ''\n    for p in frase.split():\n        r += p[0].upper()\n    return r", prova: "print(acronimo('gran premio italia'))", test: "assert acronimo('gran premio italia') == 'GPI'\nassert acronimo('  roma  termini ') == 'RT'" },
 { t: "solo", q: "Scrivi `palindroma(s)`: ignora spazi e maiuscole.", start: "def palindroma(s):\n    ", sol: "def palindroma(s):\n    s = s.lower().replace(' ', '')\n    return s == s[::-1]", prova: "print(palindroma('I topi non avevano nipoti'))", test: "assert palindroma('I topi non avevano nipoti')\nassert palindroma('Anna') and not palindroma('treno')" },
 { t: "solo", q: "Scrivi `parole(s)`: lista delle parole in minuscolo, trattando come spazio tutto ciò che non è una lettera.", start: "def parole(s):\n    ", sol: "def parole(s):\n    for c in s:\n        if not c.isalpha():\n            s = s.replace(c, ' ')\n    return s.lower().split()", prova: "print(parole('Che bel tempo, usciamo!'))", test: "assert parole('Che bel tempo, usciamo!') == ['che','bel','tempo','usciamo']\nassert parole(\"l'alba 2026\") == ['l','alba']" },
 { t: "solo", q: "Apri 'rubrica.txt' e costruisci il dizionario `d` nome → numero.", start: "with open('rubrica.txt', encoding='utf8') as f:\n    testo = f.read()\nd = {}\n", sol: "with open('rubrica.txt', encoding='utf8') as f:\n    testo = f.read()\nd = {}\nfor riga in testo.splitlines():\n    nome, num = riga.split(':')\n    d[nome.strip()] = num.strip()", test: "assert d == {'Marco':'5551234','Luisa':'5557653','Sara':'5558723'}, 'Hai tolto gli spazi con strip?'" }
]}
);
})();
