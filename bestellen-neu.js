/* Termivox Bestellseite.
   Ablauf: Angaben -> Tarif -> Bestellung (PayPal-Abo) -> Danke.
   Zustand nur im Arbeitsspeicher, nichts in localStorage. Eingaben nur per textContent/value in die Seite. */
(function () {
  'use strict';

  /* ===== Konstanten =====
     ACHTUNG: LIVE-Werte (echtes PayPal, echte Abos).
     Die Client-ID ist öffentlich, hier steht kein Geheimnis. */
  var PAYPAL_CLIENT_ID = 'BAAVn7kHOhWjPfeCYvzNlZfhO4uODYGW2LCfMeZkZgO1-mq-yfIwvyb3SzGzglSBCoi03Mi-0hY0haorwA';
  var PLAN_IDS = {
    starter: 'P-1PJ42645DE559412KNLH5CBQ',
    professional: 'P-92D53723E6157090BNLH5DFI',
    business: 'P-8C243839HV1446417NLH5D2Y'
  };
  var URL_BESTELLUNG = 'https://n8n.termivox.com/webhook/bestellung';
  var URL_PAYPAL = 'https://n8n.termivox.com/webhook/bestellung-paypal';
  var PAYPAL_SDK = 'https://www.paypal.com/sdk/js?client-id=' + encodeURIComponent(PAYPAL_CLIENT_ID) + '&vault=true&intent=subscription&currency=EUR';
  var TIMEOUT_MS = 15000;

  var TARIFE = {
    starter: { name: 'Starter', preis: 49 },
    professional: { name: 'Professional', preis: 89 },
    business: { name: 'Business', preis: 149 }
  };
  // fuer = Tarife, bei denen der Zusatz dazugebucht werden kann (in den anderen ist er schon enthalten oder nicht buchbar)
  var ZUSATZ = {
    stammkunden: { name: 'Stammkunden-Gedächtnis', preis: 9, fuer: ['starter'] },
    erinnerung: { name: 'E-Mail-Erinnerung', preis: 5, fuer: ['starter'] },
    tageszusammenfassung: { name: 'Tageszusammenfassung am Morgen', preis: 4, fuer: ['starter', 'professional'] },
    kundenliste: { name: 'Kundenliste als Datei', preis: 4, fuer: ['starter', 'professional'] },
    warteliste: { name: 'Warteliste per E-Mail', preis: 8, fuer: ['starter', 'professional'] },
    bewertung: { name: 'Bewertungs-Mail nach dem Termin', preis: 4, fuer: ['starter', 'professional'] }
  };
  var ZUSATZ_REIHE = ['stammkunden', 'erinnerung', 'tageszusammenfassung', 'kundenliste', 'warteliste', 'bewertung'];
  var MELDUNG_FEHLER = 'Das hat leider nicht geklappt. Bitte versuchen Sie es erneut oder schreiben Sie uns.';
  var MELDUNG_AGB = 'Bitte bestätigen Sie die AGB.';

  var $ = function (id) { return document.getElementById(id); };

  /* Zustand (nur im Arbeitsspeicher) */
  var st = {
    schritt: 1,
    daten: null,          // getrimmte Angaben aus Schritt 1
    tarif: 'professional',
    zusaetze: [],         // gewählte Zusätze (je nach Tarif buchbar, siehe ZUSATZ)
    busy: false,
    bestellung: null,     // { schluessel, nummer } der letzten erfolgreich angelegten Bestellung
    offen: null           // { bestellnummer, aboId }, wenn PayPal genehmigt hat, die Meldung an uns aber scheiterte
  };

  var FELDER = [
    { id: 'f-betrieb', key: 'betrieb', name: 'Name des Betriebs', max: 80 },
    { id: 'f-branche', key: 'branche', name: 'Branche', max: 40 },
    { id: 'f-ort', key: 'ort', name: 'Ort', max: 60 },
    { id: 'f-person', key: 'ansprechperson', name: 'Ansprechperson', max: 80 },
    { id: 'f-email', key: 'email', name: 'E-Mail', max: 120 },
    { id: 'f-tel', key: 'telefon', name: 'Telefon', max: 40 }
  ];

  function wert(id, max) { return String($(id).value || '').replace(/\s+/g, ' ').trim().slice(0, max); }
  function emailOk(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); }

  /* ===== Schrittwechsel ===== */
  function zeige(n) {
    st.schritt = n;
    for (var i = 1; i <= 4; i++) $('schritt-' + i).hidden = i !== n;
    for (var j = 1; j <= 3; j++) {
      var li = $('pg-' + j);
      if (j === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.classList.toggle('fertig', j < n);
    }
    var h = $('schritt-' + n).querySelector('h2');
    if (h) h.focus({ preventScroll: false });
    if (n === 3) schritt3();
  }

  /* ===== Schritt 1: Angaben ===== */
  function pruefe1(e) {
    e.preventDefault();
    var fehlend = [], d = {};
    FELDER.forEach(function (f) {
      var v = wert(f.id, f.max);
      var ok = !!v && (f.key !== 'email' || emailOk(v));
      $(f.id).setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (!ok) fehlend.push(f.name);
      d[f.key] = v;
    });
    var haken = $('f-unternehmer').checked && $('f-datenschutz').checked;
    var msg = [];
    if (fehlend.length) msg.push('Bitte ergänzen Sie: ' + fehlend.join(', ') + '.');
    if (!haken) msg.push('Bitte bestätigen Sie beide Hinweise.');
    $('err-1').textContent = msg.join(' ');
    if (msg.length) {
      var erstes = fehlend.length ? $(FELDER.filter(function (f) { return fehlend.indexOf(f.name) > -1; })[0].id) : ($('f-unternehmer').checked ? $('f-datenschutz') : $('f-unternehmer'));
      erstes.focus();
      return;
    }
    st.daten = d;
    zeige(2);
  }

  /* ===== Schritt 2: Tarif ===== */
  // Gewählte Zusätze, die im aktuellen Tarif buchbar sind. Die Kundenliste braucht das Stammkunden-Gedächtnis: bei Starter wird es mitgebucht.
  function gewaehlteZusaetze() {
    var z = st.zusaetze.filter(function (k) { return ZUSATZ[k] && ZUSATZ[k].fuer.indexOf(st.tarif) > -1; });
    if (st.tarif === 'starter' && z.indexOf('kundenliste') > -1 && z.indexOf('stammkunden') < 0) z.push('stammkunden');
    return ZUSATZ_REIHE.filter(function (k) { return z.indexOf(k) > -1; });
  }
  function gesamtPreis() {
    return TARIFE[st.tarif].preis + gewaehlteZusaetze().reduce(function (s, z) { return s + ZUSATZ[z].preis; }, 0);
  }
  function aufzaehlung(l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1] : l.join(''); }
  function setTarif(t) {
    if (!TARIFE[t]) return;
    st.tarif = t;
    Array.prototype.forEach.call(document.querySelectorAll('.bs-tarif'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-tarif') === t));
    });
    var buchbar = ZUSATZ_REIHE.filter(function (k) { return ZUSATZ[k].fuer.indexOf(t) > -1; });
    $('bs-zus').hidden = !buchbar.length;
    Array.prototype.forEach.call(document.querySelectorAll('[data-zusatz-zeile]'), function (l) {
      l.hidden = buchbar.indexOf(l.getAttribute('data-zusatz-zeile')) < 0;
    });
    $('bs-zus-info').hidden = t === 'starter';
    $('bs-zus-info').textContent = t === 'business'
      ? 'In diesem Tarif sind alle Zusätze enthalten: Stammkunden-Gedächtnis, E-Mail-Erinnerung mit Terminbestätigung, Tageszusammenfassung am Morgen, Kundenliste als Datei, Warteliste per E-Mail und Bewertungs-Mail nach dem Termin.'
      : 'In diesem Tarif sind Stammkunden-Gedächtnis und E-Mail-Erinnerung mit Terminbestätigung enthalten.';
    // Kundenliste (Starter) schaltet das Stammkunden-Gedächtnis mit ein
    var stamm = $('z-stammkunden'), liste = st.tarif === 'starter' && st.zusaetze.indexOf('kundenliste') > -1;
    if (stamm) { stamm.disabled = liste; if (liste) stamm.checked = true; else stamm.checked = st.zusaetze.indexOf('stammkunden') > -1; }
    var z = gewaehlteZusaetze(), preis = gesamtPreis();
    Array.prototype.forEach.call(document.querySelectorAll('.js-preis'), function (s) { s.textContent = String(preis); });
    var text = TARIFE[t].name;
    if (z.length) text += ' plus ' + aufzaehlung(z.map(function (k) { return ZUSATZ[k].name; }));
    $('s-tarif').textContent = text + ', ' + preis + ' € im Monat';
  }
  function setZusatz(key, an) {
    var i = st.zusaetze.indexOf(key);
    if (an && i < 0) st.zusaetze.push(key);
    if (!an && i > -1) st.zusaetze.splice(i, 1);
    setTarif(st.tarif);
  }

  /* ===== Schritt 3: Prüfen und bestellen ===== */
  function schritt3() {
    var d = st.daten;
    $('s-betrieb').textContent = d.betrieb;
    $('s-ort').textContent = d.ort;
    $('s-branche').textContent = d.branche;
    $('s-person').textContent = d.ansprechperson;
    $('s-email').textContent = d.email;
    $('s-tel').textContent = d.telefon;
    setTarif(st.tarif);
    knopfStatus();
    ladePayPal().then(renderPayPal).catch(function () { paypalBereit = false; knopfStatus(); });
  }

  function fehler(text) { $('err-3').textContent = text || ''; }

  /* PayPal-Skript erst in Schritt 3 laden, nur einmal */
  var sdkPromise = null, paypalBereit = false, gerendert = false;
  function ladePayPal() {
    if (window.paypal && window.paypal.Buttons) return Promise.resolve(window.paypal);
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (ok, nein) {
      var s = document.createElement('script');
      s.src = PAYPAL_SDK;
      s.async = true;
      s.setAttribute('data-namespace', 'paypal');
      s.onload = function () { if (window.paypal && window.paypal.Buttons) ok(window.paypal); else nein(new Error('sdk')); };
      s.onerror = function () { sdkPromise = null; if (s.parentNode) s.parentNode.removeChild(s); nein(new Error('sdk')); };
      document.head.appendChild(s);
    });
    return sdkPromise;
  }

  function post(url, body) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);
    return fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined, credentials: 'omit', cache: 'no-store'
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { d = null; }
        if (!r.ok) throw new Error('status');
        return d;
      });
    }).finally(function () { clearTimeout(timer); });
  }

  function bestellDaten() {
    var d = st.daten;
    return {
      betrieb: d.betrieb, branche: d.branche, ort: d.ort, ansprechperson: d.ansprechperson,
      email: d.email, telefon: d.telefon, tarif: st.tarif, zusaetze: gewaehlteZusaetze(),
      unternehmer: true, datenschutz: true, agb: true,
      website: String($('f-website').value || '').slice(0, 200)
    };
  }

  /* Bestellung anlegen. Gleiche Angaben nach Abbruch: vorhandene Bestellnummer wiederverwenden (keine Doppelbestellung). */
  function holeBestellnummer() {
    var body = bestellDaten(), schluessel = JSON.stringify(body);
    if (st.bestellung && st.bestellung.schluessel === schluessel) return Promise.resolve(st.bestellung);
    return post(URL_BESTELLUNG, body).then(function (d) {
      if (!d || d.success !== true || d.bestellnummer == null || String(d.bestellnummer).trim() === '') throw new Error('antwort');
      var nr = String(d.bestellnummer).trim().slice(0, 64);
      st.bestellung = { schluessel: schluessel, nummer: nr, plan: d.plan && typeof d.plan === 'object' ? d.plan : null, aboId: d.abo_id ? String(d.abo_id).trim().slice(0, 64) : '' };
      return st.bestellung;
    });
  }

  function meldePayPal(bestellnummer, aboId) {
    return post(URL_PAYPAL, { bestellnummer: bestellnummer, paypal_abo_id: aboId }).then(function (d) {
      if (d && d.success === false) throw new Error('antwort');
    });
  }

  function setBusy(an) {
    st.busy = an;
    $('pp-knopf').classList.toggle('busy', an);
    $('pp-label').setAttribute('aria-busy', an ? 'true' : 'false');
    knopfStatus();
  }
  function scheitern() { setBusy(false); fehler(MELDUNG_FEHLER); }

  function danke(bestellnummer) {
    var d = st.daten;
    /* Hinweis mit Link zum Einrichtungsformular (Bestellnummer im Link) */
    if (bestellnummer) {
      var mitBewertung = st.tarif === 'business' || gewaehlteZusaetze().indexOf('bewertung') > -1;
      $('d-einrichtung-link').setAttribute('href', 'anmelden.html?bestellnummer=' + encodeURIComponent(bestellnummer) + (mitBewertung ? '&bewertung=1' : ''));
      $('d-einrichtung').hidden = false;
    }
    $('d-titel').textContent = 'Geschafft, ' + d.ansprechperson + '.';
    $('d-text').textContent = 'Ihr erster Monat läuft. Wir melden uns in Kürze bei Ihnen unter ' + d.email + ', um Ihren Assistenten für ' + d.betrieb + ' einzurichten.';
    setBusy(false);
    zeige(4);
  }

  function bestaetigen(bestellnummer, aboId) {
    st.offen = { bestellnummer: bestellnummer, aboId: aboId };
    return meldePayPal(bestellnummer, aboId).then(function () { st.offen = null; danke(bestellnummer); }).catch(scheitern);
  }

  function renderPayPal(pp) {
    if (gerendert) { paypalBereit = true; knopfStatus(); return; }
    var buttons = pp.Buttons({
      fundingSource: pp.FUNDING && pp.FUNDING.PAYPAL,
      style: { layout: 'horizontal', color: 'blue', shape: 'rect', label: 'subscribe', height: 55, tagline: false },
      onClick: function (data, actions) {
        if (!$('f-agb').checked) { fehler(MELDUNG_AGB); return actions.reject(); }
        if (st.busy) return actions.reject();
        fehler('');
        // PayPal hat das Abo schon genehmigt, nur die Meldung an uns fehlt: nur diese wiederholen, kein zweites Abo.
        if (st.offen) { setBusy(true); bestaetigen(st.offen.bestellnummer, st.offen.aboId); return actions.reject(); }
        setBusy(true);
        return actions.resolve();
      },
      createSubscription: function (data, actions) {
        return holeBestellnummer().then(function (b) {
          /* Mit Zusätzen legt der Server das Abo selbst an (PayPal erlaubt die Preisänderung nicht im Browser); hier wird es nur genehmigt. */
          if (b.aboId) return b.aboId;
          var an = { plan_id: PLAN_IDS[st.tarif], custom_id: b.nummer };
          /* Mit Zusätzen legt der Server den Preis fest; PayPal bekommt ihn als Überschreibung des Plans. */
          if (b.plan) an.plan = b.plan;
          return actions.subscription.create(an);
        });
      },
      onApprove: function (data) {
        var nr = st.bestellung && st.bestellung.nummer;
        if (!nr || !data || !data.subscriptionID) { scheitern(); return; }
        st.bestellung = null;
        return bestaetigen(nr, String(data.subscriptionID));
      },
      onCancel: function () { scheitern(); },
      onError: function () { scheitern(); }
    });
    if (buttons.isEligible && !buttons.isEligible()) { paypalBereit = false; knopfStatus(); return; }
    gerendert = true;
    buttons.render('#pp-overlay').then(function () { paypalBereit = true; knopfStatus(); })
      .catch(function () { gerendert = false; paypalBereit = false; $('pp-overlay').textContent = ''; knopfStatus(); });
  }

  /* Ist PayPal geladen, steht der PayPal-Knopf sichtbar da (ohne AGB-Haken gedimmt; sein onClick weist dann ab
     und zeigt die Meldung). Bis dahin zeigt der Ersatzknopf die Beschriftung und lädt PayPal bei Klick neu. */
  function knopfStatus() {
    var agb = $('f-agb').checked;
    $('pp-label').setAttribute('aria-disabled', agb && !st.busy ? 'false' : 'true');
    $('pp-knopf').classList.toggle('pp-live', paypalBereit);
    $('pp-knopf').classList.toggle('pp-gesperrt', paypalBereit && !(agb && !st.busy));
  }

  /* Klick auf den Ersatzknopf (nur sichtbar, solange der PayPal-Knopf nicht geladen ist) */
  function klickLabel() {
    if (!$('f-agb').checked) { fehler(MELDUNG_AGB); return; }
    if (st.busy) return;
    if (st.offen) { fehler(''); setBusy(true); bestaetigen(st.offen.bestellnummer, st.offen.aboId); return; }
    if (!paypalBereit) {
      // PayPal noch nicht geladen oder Laden fehlgeschlagen: erneut versuchen
      fehler('');
      ladePayPal().then(renderPayPal).catch(function () { fehler(MELDUNG_FEHLER); knopfStatus(); });
    }
  }

  function start() {
    $('schritt-1').addEventListener('submit', pruefe1);
    FELDER.forEach(function (f) {
      $(f.id).addEventListener('input', function () { $(f.id).removeAttribute('aria-invalid'); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.bs-tarif'), function (b) {
      b.addEventListener('click', function () { setTarif(b.getAttribute('data-tarif')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-zurueck]'), function (b) {
      b.addEventListener('click', function () { fehler(''); zeige(+b.getAttribute('data-zurueck')); });
    });
    $('weiter-3').addEventListener('click', function () { zeige(3); });
    $('f-agb').addEventListener('change', function () { if ($('f-agb').checked) fehler(''); knopfStatus(); });
    $('pp-label').addEventListener('click', klickLabel);
    Array.prototype.forEach.call(document.querySelectorAll('[data-zusatz]'), function (c) {
      c.addEventListener('change', function () { setZusatz(c.getAttribute('data-zusatz'), c.checked); });
    });
    setTarif(st.tarif);
    knopfStatus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
