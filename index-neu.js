/* Termivox Startseite (Testkopie index-neu.html).
   Übersetzung der Component-Klasse aus dem Entwurf Main-neu.dc.html in normales JavaScript,
   plus der Abschnitt "Ihr Assistent in 60 Sekunden" aus Commit c97f853 (Webhook mit festen Antworten als Rückfall). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function el(tag, cls, text) { var d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; }
  function chipBtn(label, go, cls) { var b = el('button', 'chip' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.addEventListener('click', go); return b; }
  function assign(a, b) { for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k)) a[k] = b[k]; return a; }

  /* ---------- Hero: Beispiel-Chat mit festen Antworten ---------- */
  var GRUSS = 'Guten Tag! Wie kann ich Ihnen helfen?';
  var hs = { typing: false, booked: false, step: 0, used: {}, count: 0, msgs: [{ w: 'b', text: GRUSS }] };
  var heroTimer, heroAnim = false;
  function heroSet(p) { assign(hs, p); heroRender(); }
  function ask(id, frage, antwort, after) {
    if (hs.typing) return;
    var used = assign({}, hs.used); used[id] = true;
    heroAnim = true;
    heroSet({ used: used, typing: true, msgs: hs.msgs.concat([{ w: 'k', text: frage }]).slice(-5) });
    heroTimer = setTimeout(function () {
      heroAnim = true;
      heroSet(assign({ typing: false, count: hs.count + 1, msgs: hs.msgs.concat([{ w: 'b', text: antwort }]).slice(-5) }, after || {}));
    }, 1200);
  }
  function heroRender() {
    var box = $('hero-msgs'); if (!box) return;
    box.textContent = '';
    hs.msgs.forEach(function (m, i) {
      var neu = heroAnim && i === hs.msgs.length - 1;
      box.appendChild(el('div', 'bub ' + (m.w === 'k' ? 'bub-k' : 'bub-b') + (neu ? ' in' : ''), m.text));
    });
    if (hs.typing) {
      var t = el('div', 'bub-typing in'); t.setAttribute('aria-label', 'Termivox schreibt');
      for (var j = 0; j < 3; j++) t.appendChild(el('span', 'dot'));
      box.appendChild(t);
    }
    heroAnim = false;
    var c = [];
    if (hs.step === 1 && !hs.booked) c.push(['Ja, bitte buchen', function () { ask('ja', 'Ja, bitte buchen.', 'Erledigt. Mittwoch, 14:30 Uhr bei Sarah ist gebucht.', { booked: true, step: 2 }); }]);
    if (!hs.used.frei) c.push(['Haben Sie Mittwoch etwas frei?', function () { ask('frei', 'Haben Sie am Mittwoch noch etwas frei?', 'Gerne. Am Mittwoch ist um 14:30 Uhr bei Sarah noch ein Termin frei. Soll ich ihn buchen?', { step: 1 }); }]);
    if (!hs.used.preis) c.push(['Was kostet ein Haarschnitt?', function () { ask('preis', 'Was kostet ein Haarschnitt?', 'Ein Haarschnitt kostet 45 € und dauert 30 Minuten.'); }]);
    if (!hs.used.zeit) c.push(['Wann haben Sie geöffnet?', function () { ask('zeit', 'Wann haben Sie geöffnet?', 'Montag bis Freitag von 09:00 bis 18:00 Uhr, Samstag von 09:00 bis 14:00 Uhr.'); }]);
    if (!c.length) c.push(['Noch einmal von vorn', function () { clearTimeout(heroTimer); heroSet({ used: {}, booked: false, step: 0, count: 0, typing: false, msgs: [{ w: 'b', text: GRUSS }] }); }]);
    var row = $('hero-chips'); row.textContent = '';
    c.forEach(function (x) { row.appendChild(chipBtn(x[0], x[1])); });
    var slot = $('hero-slot');
    slot.textContent = hs.booked ? '14:30 · Haarschnitt' : '14:30 · frei';
    slot.classList.toggle('booked', hs.booked);
    $('hero-count').textContent = String(hs.count);
  }

  /* 3D-Handy folgt der Maus (nicht bei reduzierter Bewegung) */
  function tiltInit() {
    var area = $('hero-in'), phone = $('phone');
    if (!area || !phone || reduce) return;
    var set = function (rx, ry) { phone.style.transform = 'rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)'; };
    area.addEventListener('mousemove', function (e) {
      var r = area.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      set(8 - y * 16, -20 + x * 24);
    });
    area.addEventListener('mouseleave', function () { set(8, -20); });
  }

  /* ---------- Ein Tag mit Termivox ---------- */
  var TAG = [
    { zeit: '22:47', sie: 'Sie haben Feierabend.', tvx: 'Eine Kundin bucht. Der Termin steht im Kalender.', sky: 'linear-gradient(180deg, #050816, #10204A)', l: '12%', t: '12%', c: '#DDE7FF', g: 'rgba(221,231,255,.35)' },
    { zeit: '08:00', sie: 'Sie schließen auf.', tvx: 'Alle neuen Termine stehen schon im Kalender.', sky: 'linear-gradient(180deg, #1B2F5E, #C97A4E)', l: '28%', t: '46%', c: '#FFD27A', g: 'rgba(255,190,110,.6)' },
    { zeit: '11:15', sie: 'Sie sind mitten in der Arbeit.', tvx: 'Jemand verschiebt. Die Warteliste rückt nach.', sky: 'linear-gradient(180deg, #1F5BB0, #4C97E6)', l: '46%', t: '8%', c: '#FFE29A', g: 'rgba(255,226,154,.6)' },
    { zeit: '13:00', sie: 'Sie machen Pause.', tvx: 'Fragen zu Preisen und Öffnungszeiten sind beantwortet.', sky: 'linear-gradient(180deg, #2466C0, #5AA5EE)', l: '60%', t: '6%', c: '#FFE29A', g: 'rgba(255,226,154,.6)' },
    { zeit: '17:00', sie: 'Sie machen die Kasse.', tvx: 'Kein Rückruf ist offen. Alles ist eingetragen.', sky: 'linear-gradient(180deg, #23336E, #C2664A)', l: '80%', t: '40%', c: '#FFB27A', g: 'rgba(255,150,100,.6)' }
  ];
  var tagIdx = 0, tagAuto = false, tagTimer = null, tagBtns = [];
  function tagSet(i) { tagIdx = i; tagRender(); }
  function tagRender() {
    var T = TAG[tagIdx];
    $('day').style.background = T.sky;
    var sun = $('sun');
    sun.style.left = T.l; sun.style.top = T.t; sun.style.background = T.c; sun.style.boxShadow = '0 0 80px 20px ' + T.g;
    $('day-zeit').textContent = T.zeit; $('day-sie').textContent = T.sie; $('day-tvx').textContent = T.tvx;
    tagBtns.forEach(function (b, i) { b.classList.toggle('on', i === tagIdx); b.setAttribute('aria-pressed', i === tagIdx ? 'true' : 'false'); });
    $('tg').value = String(tagIdx);
    $('day-play').textContent = tagAuto ? 'Anhalten' : 'Tag abspielen';
  }
  function tagInit() {
    if (!$('day')) return;
    var box = $('day-btns'), play = $('day-play');
    TAG.forEach(function (t, i) {
      var b = chipBtn(t.zeit, function () { tagSet(i); });
      tagBtns.push(b); box.insertBefore(b, play);
    });
    play.addEventListener('click', function () {
      clearInterval(tagTimer);
      if (tagAuto) { tagAuto = false; tagRender(); return; }
      tagAuto = true; tagRender();
      tagTimer = setInterval(function () { tagSet((tagIdx + 1) % TAG.length); }, 2600);
    });
    $('tg').addEventListener('input', function (e) { tagSet(Number(e.target.value)); });
    tagRender();
  }

  /* ---------- Dashboard-Vorschau (nur Beispiel mit erfundenen Daten) ---------- */
  var RR = [{ name: 'Petra S. · 0171 5550123', anliegen: 'Frage zu einer Dauerwelle' }, { name: 'Tom R. · 0160 5550456', anliegen: 'Möchte einen Gutschein kaufen' }];
  var rrDone = {};
  function rrRender() {
    var list = $('rr-list'); if (!list) return;
    list.textContent = '';
    RR.forEach(function (r, i) {
      var d = !!rrDone[i];
      var row = el('div', 'row rr' + (d ? ' done' : ''));
      var info = el('div'); info.style.cssText = 'flex:1 1 160px;min-width:0';
      var n = el('div', null, r.name); n.style.cssText = 'color:#EAF0FF;font-weight:600';
      var a = el('div', null, r.anliegen); a.style.cssText = 'color:#9FB0D0;font-size:14px';
      info.appendChild(n); info.appendChild(a); row.appendChild(info);
      var b = chipBtn(d ? 'Erledigt' : 'Als erledigt markieren', function () { rrDone[i] = !rrDone[i]; rrRender(); });
      b.setAttribute('aria-pressed', d ? 'true' : 'false');
      row.appendChild(b); list.appendChild(row);
    });
    var offen = RR.filter(function (r, i) { return !rrDone[i]; }).length;
    $('rr-offen').textContent = String(offen);
    $('rr-kpi').classList.toggle('ok', !offen);
  }

  /* ---------- Ihr Assistent in 60 Sekunden (Logik aus Commit c97f853) ---------- */
  function assistentInit() {
    if (!$('ta-form')) return;
    // TEST-Workflow "TEST Assistent in 60 Sekunden (Startseite)". Antwortet erst, wenn Till ihn in n8n aktiviert.
    // Kein Schlüssel im Frontend. Bei Fehler, Timeout oder Nicht-OK: feste Antworten.
    var URL_ASSISTENT = 'https://n8n.termivox.com/webhook/test-assistent-60s-b';
    var TIMEOUT_MS = 8000, MAX_NACHRICHTEN = 15;
    var chat = $('ta-chat'), msgs = $('ta-msgs'), inp = $('ta-in');
    var cfg = null, sitzung = '', anzahl = 0, offline = false, hinweis = false, busy = false;

    function neueSitzung() {
      var a = new Uint8Array(12);
      (window.crypto || window.msCrypto).getRandomValues(a);
      return 'v' + Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }
    function feld(id, max) { return String($(id).value || '').replace(/\s+/g, ' ').trim().slice(0, max); }
    function minuten(id, d) { var n = parseInt($(id).value, 10); return isFinite(n) ? Math.min(480, Math.max(5, n)) : d; }
    function blase(text, cls) {
      var d = document.createElement('div');
      d.className = 'm ' + cls; d.textContent = text;
      msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
    }
    function tippt(an) {
      var t = msgs.querySelector('.typing');
      if (an && !t) { t = document.createElement('div'); t.className = 'typing'; t.setAttribute('aria-label', 'Termivox schreibt'); t.innerHTML = '<i></i><i></i><i></i>'; msgs.appendChild(t); msgs.scrollTop = msgs.scrollHeight; }
      if (!an && t) t.remove();
    }
    var PILOT = ' Mit Ihren echten Leistungen und Zeiten: Jetzt bestellen, der erste Monat ist kostenlos.';

    // Feste Antworten (Rückfall, wenn der Live-Assistent nicht erreichbar ist)
    function fest(text) {
      var t = text.toLowerCase(), l1 = cfg.leistung1, l2 = cfg.leistung2;
      var zeit = t.match(/(\d{1,2})(?::(\d{2}))?\s*uhr/);
      var leistung = t.indexOf(l2.toLowerCase()) > -1 ? l2 : l1;
      if (/verschieb|anderen termin|umlegen/.test(t)) return 'Kein Problem. Ihren Termin morgen um 10:00 Uhr kann ich verschieben. Passt Ihnen übermorgen um 13:00 Uhr?';
      if (/absag|stornier|nicht kommen/.test(t)) return 'Ihr Termin morgen um 10:00 Uhr ist abgesagt. (Vorschau: Es wurde nichts wirklich eingetragen.)';
      if (/öffnungszeit|oeffnungszeit|geöffnet|geoeffnet|offen|preis|kost|euro|€/.test(t)) return 'Das trägt ' + cfg.betrieb + ' bei der Einrichtung ein, danach beantworte ich das hier automatisch.';
      if (zeit) { var h = ('0' + zeit[1]).slice(-2) + ':' + (zeit[2] || '00'); return 'Perfekt, ' + leistung + ' ' + (/übermorgen|uebermorgen/.test(t) ? 'übermorgen' : 'morgen') + ' um ' + h + ' Uhr ist bestätigt. (Vorschau: Es wurde nichts wirklich eingetragen.)'; }
      if (/termin|buch|frei|möchte|hätte|gern/.test(t)) return 'Gern! Für ' + leistung + ' (' + (leistung === l1 ? cfg.minuten1 : cfg.minuten2) + ' Min.) hätte ich morgen um 11:30 oder 14:00 Uhr etwas frei. Welche Uhrzeit passt Ihnen?';
      if (/^(ja|ok|okay|passt|gut)\b/.test(t)) return 'Prima, dann ist der Termin bestätigt. (Vorschau: Es wurde nichts wirklich eingetragen.)';
      return 'Ich helfe Ihnen gern bei Terminen bei ' + cfg.betrieb + ': buchen, verschieben oder absagen. Was darf es sein?';
    }

    function live(text) {
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);
      var body = { betrieb: cfg.betrieb, branche: cfg.branche, leistung1: cfg.leistung1, minuten1: cfg.minuten1, leistung2: cfg.leistung2, minuten2: cfg.minuten2, nachricht: text, sitzung: sitzung };
      return fetch(URL_ASSISTENT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined, credentials: 'omit', cache: 'no-store' })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { if (!r.ok && !(d && d.bremse)) throw new Error('status'); return d; }); })
        .then(function (d) { if (!d || typeof d.antwort !== 'string' || !d.antwort.trim()) throw new Error('leer'); return d; })
        .finally(function () { clearTimeout(timer); });
    }

    // Test-Sätze aus Server-Antworten entfernen, der Rest bleibt unverändert
    var TESTSATZ = /30 Tage kostenlos testen|Jetzt bestellen, der erste Monat ist kostenlos/i;
    function ohneTest(antwort) {
      if (!TESTSATZ.test(antwort)) return antwort;
      var teile = antwort.split(/([.!?]+\s+|\n+)/), rest = '';
      for (var i = 0; i < teile.length; i += 2) if (!TESTSATZ.test(teile[i])) rest += teile[i] + (teile[i + 1] || '');
      return rest.trim();
    }

    function senden(text) {
      text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (!cfg || !text || busy) return;
      if (anzahl >= MAX_NACHRICHTEN) { blase('Diese Vorschau ist auf 15 Nachrichten begrenzt. Danke fürs Ausprobieren!' + PILOT, 'm-b'); return; }
      anzahl++; busy = true; blase(text, 'm-u'); inp.value = ''; tippt(true);
      var fertig = function (antwort, ok) { tippt(false); if (antwort) blase(antwort, ok ? 'm-ok' : 'm-b'); busy = false; if (anzahl >= MAX_NACHRICHTEN) chat.setAttribute('aria-disabled', 'true'); };
      var rueckfall = function () { var h = hinweis ? '' : PILOT; hinweis = true; offline = true; fertig(fest(text) + h, false); };
      if (offline) { setTimeout(rueckfall, 700); return; }
      live(text).then(function (d) {
        if (d.bremse) {
          // Bremse: Antwort des Servers zeigen, auf den Test verweisen, danach feste Antworten
          offline = true; hinweis = true;
          fertig(TESTSATZ.test(d.antwort) ? ohneTest(d.antwort) : d.antwort + PILOT, false);
          return;
        }
        fertig(ohneTest(d.antwort), /nichts wirklich eingetragen/.test(d.antwort));
      }).catch(rueckfall);
    }

    // Branchen mit Beispielen (Platzhalter) wie im Entwurf
    var TB = [
      { name: 'Friseur', ph: 'Salon Müller', a: ['Haarschnitt', '30'], b: ['Färben', '90'] },
      { name: 'Kosmetik', ph: 'Studio Glanz', a: ['Maniküre', '45'], b: ['Gesichtsbehandlung', '60'] },
      { name: 'Massage', ph: 'Praxis Balance', a: ['Rückenmassage', '30'], b: ['Ganzkörpermassage', '60'] },
      { name: 'Handwerk', ph: 'Schmidt Haustechnik', a: ['Heizungswartung', '90'], b: ['Kostenvoranschlag', '30'] },
      { name: 'Praxis', ph: 'Praxis Dr. Beispiel', a: ['Kontrolltermin', '20'], b: ['Impfung', '15'] },
      { name: 'Fitnessstudio', ph: 'Studio Fit', a: ['Probetraining', '60'], b: ['Beratung', '30'] },
      { name: 'Autowerkstatt', ph: 'Werkstatt Becker', a: ['Reifenwechsel', '45'], b: ['Inspektion', '120'] }
    ];
    var br = 0;
    function setBranche(i) {
      br = i; var B = TB[i];
      Array.prototype.forEach.call(document.querySelectorAll('#ta-brs .chip'), function (b) {
        b.setAttribute('aria-pressed', String(+b.getAttribute('data-br') === i));
      });
      $('ta-betrieb').placeholder = B.ph;
      $('ta-l1').placeholder = B.a[0]; $('ta-m1').placeholder = B.a[1];
      $('ta-l2').placeholder = B.b[0]; $('ta-m2').placeholder = B.b[1];
    }
    Array.prototype.forEach.call(document.querySelectorAll('#ta-brs .chip'), function (b) {
      b.addEventListener('click', function () { setBranche(+b.getAttribute('data-br')); });
    });
    setBranche(0);

    $('ta-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var B = TB[br];
      cfg = {
        betrieb: feld('ta-betrieb', 60) || B.ph, branche: B.name,
        leistung1: feld('ta-l1', 60) || B.a[0], minuten1: minuten('ta-m1', +B.a[1]),
        leistung2: feld('ta-l2', 60) || B.b[0], minuten2: minuten('ta-m2', +B.b[1])
      };
      sitzung = neueSitzung(); anzahl = 0; busy = false; offline = false; hinweis = false;
      msgs.textContent = '';
      $('ta-name').textContent = cfg.betrieb;
      $('ta-av').textContent = cfg.betrieb.charAt(0).toUpperCase() || 'T';
      $('ta-sub').textContent = 'Termivox ist online'; $('ta-sub').className = 'chat-sub chat-sub-on';
      chat.setAttribute('aria-disabled', 'false');
      blase('Hallo! Ich bin der Termin-Assistent von ' + cfg.betrieb + '. Möchten Sie ' + cfg.leistung1 + ' oder ' + cfg.leistung2 + ' buchen? Sie können einen Termin auch verschieben oder absagen.', 'm-b');
      inp.focus();
    });
    $('ta-send').addEventListener('submit', function (e) { e.preventDefault(); senden(inp.value); });
    Array.prototype.forEach.call(document.querySelectorAll('.ta-chip'), function (b) {
      b.addEventListener('click', function () { senden(b.getAttribute('data-t')); });
    });
  }

  function start() { heroRender(); tiltInit(); tagInit(); rrRender(); assistentInit(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
