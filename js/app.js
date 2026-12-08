/* Cap Perdu — moteur du jeu */
(function () {
  "use strict";
  var D = window.CAP_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function dec(b) { return new TextDecoder().decode(Uint8Array.from(atob(b), function (c) { return c.charCodeAt(0); })); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pre(t) { return "<pre class='mono'>" + esc(t) + "</pre>"; }

  /* ---------- état ---------- */
  var KEY = "cap-perdu-v1";
  var state = { found: [], gates: [], chapter: 0 };
  try { var raw = localStorage.getItem(KEY); if (raw) state = Object.assign(state, JSON.parse(raw)); } catch (e) { /* stockage indisponible */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }
  function has(id) { return state.found.indexOf(id) >= 0; }
  function gate(id) { return state.gates.indexOf(id) >= 0; }

  /* ---------- chapitres ---------- */
  var CH = [
    {
      title: "Le quai", tag: "OSINT",
      story: "<h2>Chapitre 1 — Le quai</h2>Brest, 06/12/2026, 07h30. L'armateur Kerlouan Shipping t'appelle en urgence : son porte-conteneurs <b>Albatros Gris</b> a dévié de sa route dans le golfe de Gascogne. Pourtant, sur la passerelle, tous les écrans affichent une route parfaitement normale. Avant de monter à bord en hélicoptère, tu fais un tour de ce qui traîne en ligne sur le navire et son équipage.",
      ch: [
        { id: "c1a", t: "Carte d'identité", p: "Tout navire de commerce émet sur l'AIS avec un identifiant unique à 9 chiffres. Quel est celui de l'Albatros Gris ? Format : <code>CAP{123456789}</code>", h: "Cherche le nom du navire dans le moteur de recherche Vigie. Les sites de suivi de navires affichent cet identifiant." },
        { id: "c1b", t: "Le selfie de trop", p: "Un membre de l'équipage a posté une photo prise sur la passerelle. Elle révèle le mot de passe du Wi-Fi de l'équipage. Format : <code>CAP{motdepasse}</code>", h: "Regarde attentivement ce qui est collé sur les consoles. Les commentaires confirment qu'il y a un problème." },
        { id: "c1c", t: "Le prestataire bavard", p: "Le navire a accès à Internet par satellite. Quel modèle de terminal a été installé à bord ? Format : <code>CAP{ModeleSansEspace}</code> (exemple : « Super Box 2 » donne <code>CAP{SuperBox2}</code>)", h: "Les techniciens aiment publier leurs chantiers sur les réseaux professionnels. Cherche du côté du fournisseur satellite de l'armateur." }
      ]
    },
    {
      title: "Le Wi-Fi de l'équipage", tag: "Web / réseau",
      story: "<h2>Chapitre 2 — Le Wi-Fi de l'équipage</h2>Te voilà à bord. Le commandant Le Goff t'accueille, les traits tirés : « Mes instruments mentent, je ne sais plus où est mon navire. » Tu sors ton portable et tu te connectes au réseau de l'équipage, avec le mot de passe trouvé sur le selfie.",
      gate: "wifi",
      ch: [
        { id: "c2a", t: "Cabine du commandant", p: "Le portail de l'équipage te connecte en tant qu'invité. Mais est-ce qu'il vérifie vraiment à quel profil tu as le droit d'accéder ? Les notes du commandant contiennent un drapeau.", h: "Regarde la barre d'adresse du portail. Qu'est-ce qui se passe si tu changes le numéro ?" },
        { id: "c2b", t: "Mot de passe d'usine", p: "L'interface d'administration du terminal satellite est accessible depuis le Wi-Fi de l'équipage. Connecte-toi.", h: "Le technicien a écrit qu'il avait laissé la configuration d'usine. Un fabricant publie toujours un guide d'installation…" },
        { id: "c2c", t: "Le partage oublié", p: "Un partage réseau est ouvert en accès invité. Il contient une sauvegarde de configuration qui révèle le mot de passe de la carte électronique (ECDIS). Format : <code>CAP{motdepasse}</code>", h: "Le mot de passe n'est pas stocké en clair, mais en base64. Ce n'est pas du chiffrement !" }
      ]
    },
    {
      title: "La passerelle", tag: "Forensic / NMEA",
      story: "<h2>Chapitre 3 — La passerelle</h2>Il est 9h. Tu t'installes devant la console de l'ECDIS NaviChart 7000, le système de cartes électroniques du navire. C'est lui qui donne sa position à l'officier et au pilote automatique. Si quelqu'un l'a trompé, il reste forcément des traces.",
      gate: "ecdis",
      ch: [
        { id: "c3a", t: "La fausse mise à jour", p: "Une clé USB de « mise à jour de cartes » a été branchée cette nuit. Analyse son script : vers quel domaine le malware communique-t-il ? Format : <code>CAP{domaine.tld}</code>", h: "<code>-Enc</code> veut dire que la commande PowerShell est en base64… mais encodée en UTF-16LE. CyberChef : From Base64 puis Decode text (UTF-16LE)." },
        { id: "c3b", t: "Checksum", p: "Chaque trame NMEA 0183 se termine par <code>*XX</code> : c'est le XOR de tous les caractères entre <code>$</code> et <code>*</code>, en hexadécimal. Une seule trame $GPRMC du journal a un checksum invalide. Donne son heure (hhmmss). Format : <code>CAP{hhmmss}</code>", h: "Écris un petit script : pour chaque ligne, fais le XOR des codes ASCII entre $ et *, puis compare avec les deux caractères après *." },
        { id: "c3c", t: "Une trame qui n'existe pas", p: "Une trame propriétaire s'est glissée entre les trames GPS. Elle contient un message caché. Format : <code>CAP{MESSAGE_AVEC_DES_UNDERSCORES}</code>", h: "Les trames qui commencent par $P sont propriétaires (fabricant). La charge utile ressemble à de l'hexadécimal." },
        { id: "c3d", t: "Qui a branché la clé ?", p: "D'après le journal d'événements de l'ECDIS, quel compte était connecté quand la clé USB a été branchée ? Format : <code>CAP{compte}</code>", h: "Cherche l'événement USB. Remarque aussi que l'écran était verrouillé juste avant… L'officier était-il vraiment devant la console ?" }
      ]
    },
    {
      title: "Le fantôme AIS", tag: "Protocoles / radio",
      story: "<h2>Chapitre 4 — Le fantôme AIS</h2>Le récepteur AIS de la passerelle a tout enregistré : les messages des navires alentour, encodés en ASCII 6 bits. D'après SeaTrack, l'Albatros Gris a cessé d'émettre à 02:40. Pourtant, quelques minutes plus tard, un « Albatros Gris » réapparaît…",
      ch: [
        { id: "c4a", t: "Un MMSI impossible", p: "Décode les messages <code>!AIVDM</code>. Un navire utilise un MMSI dont les 3 premiers chiffres (MID, le code pays) n'existent pas : les MID valides vont de 201 à 775. Format : <code>CAP{MMSI}</code>", h: "Les décodeurs AIS en ligne fonctionnent très bien, tout comme la bibliothèque Python pyais. Les messages de type 1 contiennent le MMSI et la position." },
        { id: "c4b", t: "Destination", p: "Le navire fantôme a aussi émis un message de type 5 (données statiques) en deux fragments. Que contient son champ « destination » ? Format : remplace les espaces par des underscores, <code>CAP{...}</code>", h: "Un message de type 5 est découpé en deux trames : il faut les assembler (fragment 1/2 puis 2/2) avant de décoder." },
        { id: "c4c", t: "Indicatif d'appel", p: "Quel indicatif radio (call sign) le clone utilise-t-il ? Format : <code>CAP{INDICATIF}</code>", h: "C'est aussi dans le message de type 5. Compare-le avec le vrai indicatif de l'Albatros Gris, visible sur SeaTrack." }
      ]
    },
    {
      title: "La cale", tag: "EDI / crypto",
      story: "<h2>Chapitre 5 — La cale</h2>La destination du fantôme désigne un conteneur. Le second capitaine Quéré ouvre le manifeste de chargement, un fichier EDIFACT au format BAPLIE, et t'emmène dans la cale avec une lampe torche.",
      ch: [
        { id: "c5a", t: "Le conteneur clandestin", p: "Ce conteneur figure dans le plan de chargement BAPLIE mais pas dans la déclaration en douane. À quelle position (bay-row-tier) est-il chargé ? Format : <code>CAP{7 chiffres}</code>", h: "Dans BAPLIE, le segment <code>LOC+147+</code> donne la position de chargement ; le segment <code>EQD+CN+</code> qui le suit donne le conteneur placé à cet endroit." },
        { id: "c5b", t: "Le scellé d'origine", p: "Le scellé a été remplacé. Retrouve le numéro du scellé posé au départ, à partir de son SHA-256. Format : <code>CAP{KS-881XXX}</code>", h: "Il n'y a que 1000 possibilités. Une boucle de 1000 tours avec hashlib.sha256 suffit." },
        { id: "c5c", t: "Le boîtier", p: "Dans le conteneur, un simulateur GNSS est relié à une antenne cachée sous une bâche. Sa configuration contient une note chiffrée en XOR. Déchiffre-la.", h: "La clé est indiquée dans la configuration elle-même : c'est l'indicatif du clone AIS (chapitre 4). Hex → octets, puis XOR avec la clé répétée." }
      ]
    },
    {
      title: "Le vrai cap", tag: "Analyse / navigation",
      story: "<h2>Chapitre 6 — Le vrai cap</h2>Tu as tout ce qu'il faut. Le GPS a été usurpé : il a envoyé une fausse position, décalée vers l'est. Le pilote automatique a cru le navire hors de sa route et l'a « corrigé »… droit vers un point de rendez-vous. Le GPS ment, mais le gyrocompas et le loch, eux, ne dépendent pas du satellite.",
      ch: [
        { id: "c6a", t: "Le saut", p: "Sur la trace affichée par l'ECDIS, trouve à quelle heure l'usurpation commence : le navire semble faire un bond physiquement impossible pour un porte-conteneurs. Format : <code>CAP{hhmm}</code>", h: "Calcule la vitesse entre deux points consécutifs (10 minutes d'écart). 1' de latitude = 1 mille ; 1' de longitude = cos(latitude) mille. Ou passe la souris sur la carte." },
        { id: "c6b", t: "Le point de rendez-vous", p: "Reconstruis la vraie route à l'estime (dead reckoning) à partir du dernier point fiable et du journal gyro/loch, jusqu'à l'arrêt des machines. Arrondis les minutes à l'entier <b>inférieur</b>. Format : <code>CAP{DD-MMN_DDD-MMW}</code> (exemple : <code>CAP{47-12N_003-08W}</code>)", h: "Route 180° : la latitude diminue de (vitesse × durée) minutes. Route 270° : la longitude augmente vers l'ouest de distance ÷ cos(latitude) minutes." }
      ]
    }
  ];

  function chDone(i) { return CH[i].ch.every(function (c) { return has(c.id); }); }
  function unlocked(i) { return i === 0 || chDone(i - 1); }

  /* ---------- rendu global ---------- */
  var RANKS = ["Mousse", "Matelot", "Quartier-maître", "Lieutenant", "Second capitaine", "Commandant", "Amiral du cyber"];
  function renderHeader() {
    var n = state.found.length;
    $("#score").textContent = n;
    $("#bar-fill").style.width = (n / 18 * 100) + "%";
    $("#rank").textContent = RANKS[Math.min(RANKS.length - 1, Math.floor(n / 3))];
  }
  function renderNav() {
    var nav = $("#chapters"); nav.innerHTML = "";
    CH.forEach(function (c, i) {
      var b = document.createElement("button");
      var got = c.ch.filter(function (x) { return has(x.id); }).length;
      b.className = "chap-btn" + (i === state.chapter ? " active" : "") + (got === c.ch.length ? " done" : "");
      b.disabled = !unlocked(i);
      b.innerHTML = "<span class='n'>" + (i + 1) + ".</span>" + (unlocked(i) ? esc(c.title) : "🔒 Verrouillé") + "<span class='cnt'>" + got + "/" + c.ch.length + "</span><br><span class='small' style='margin-left:22px'>" + (unlocked(i) ? c.tag : "") + "</span>";
      b.onclick = function () { state.chapter = i; save(); render(); };
      nav.appendChild(b);
    });
  }
  function render() {
    if (!unlocked(state.chapter)) state.chapter = 0;
    renderHeader(); renderNav();
    var c = CH[state.chapter], m = $("#main");
    m.innerHTML = "<div class='story'>" + c.story + "</div><div id='docs'></div><div class='panel'><div class='panel-title'>▸ DRAPEAUX</div><div class='panel-body' id='chals'></div></div><div id='end'></div>";
    renderDocs(state.chapter, $("#docs"));
    renderChallenges(c, $("#chals"));
    if (state.found.length === 18) {
      $("#end").innerHTML = "<div class='final'><h2>⚓ CAP RETROUVÉ ⚓</h2><p>Grâce à tes coordonnées, la vedette des Affaires maritimes intercepte le semi-rigide des attaquants au point de rendez-vous. Le conteneur KRLU4471820 est saisi et l'Albatros Gris reprend sa route vers Bilbao.</p><p><b>18/18 — Amiral du cyber.</b> Bravo, moussaillon devenu loup de mer.</p></div>";
    }
  }

  function renderChallenges(c, root) {
    c.ch.forEach(function (x) {
      var d = document.createElement("div");
      d.className = "challenge" + (has(x.id) ? " solved" : "");
      d.innerHTML = "<h4>" + esc(x.t) + (has(x.id) ? "<span class='ok'>✔ validé</span>" : "") + "</h4><p>" + x.p + "</p>" +
        (has(x.id) ? "" : "<div class='row'><input type='text' placeholder='CAP{...}' spellcheck='false'><button class='btn'>Valider</button><button class='ghost'>Indice</button></div><div class='msg'></div><div class='hint' hidden>" + x.h + "</div>");
      if (!has(x.id)) {
        var inp = d.querySelector("input"), msg = d.querySelector(".msg");
        var go = async function () {
          var v = inp.value.trim();
          if (!v) return;
          var h = await window.sha256(v);
          if (h === D.flags[x.id]) {
            state.found.push(x.id); save();
            msg.className = "msg ok"; msg.textContent = "✔ Drapeau correct !";
            setTimeout(render, 700);
          } else { msg.className = "msg ko"; msg.textContent = "✘ Ce n'est pas le bon drapeau."; }
        };
        d.querySelector(".btn").onclick = go;
        inp.onkeydown = function (e) { if (e.key === "Enter") go(); };
        d.querySelector(".ghost").onclick = function () { d.querySelector(".hint").hidden = false; };
      }
      root.appendChild(d);
    });
  }

  /* ---------- composants ---------- */
  function tabbed(root, title, tabs) {
    var p = document.createElement("div"); p.className = "panel";
    p.innerHTML = "<div class='panel-title'>▸ " + esc(title) + "</div><div class='tabs'></div><div class='panel-body'></div>";
    var bar = p.querySelector(".tabs"), body = p.querySelector(".panel-body");
    tabs.forEach(function (t, i) {
      var b = document.createElement("button"); b.className = "tab"; b.textContent = t[0];
      b.onclick = function () {
        bar.querySelectorAll(".tab").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active"); body.innerHTML = ""; t[1](body);
      };
      bar.appendChild(b);
      if (i === 0) setTimeout(function () { b.click(); });
    });
    root.appendChild(p);
  }

  function gateForm(root, title, intro, fields, gateId, check) {
    var p = document.createElement("div"); p.className = "panel";
    p.innerHTML = "<div class='panel-title'>▸ " + esc(title) + "</div><div class='panel-body'><div class='gate'>" + intro +
      fields.map(function (f) { return "<div class='row' style='margin:8px 0'><input type='" + f[1] + "' placeholder='" + f[0] + "' spellcheck='false'></div>"; }).join("") +
      "<button class='btn'>Connexion</button><div class='msg'></div></div></div>";
    var inputs = p.querySelectorAll("input"), msg = p.querySelector(".msg");
    var go = async function () {
      var vals = Array.from(inputs).map(function (i) { return i.value.trim(); });
      var h = await window.sha256(check(vals));
      if (h === D.gates[gateId]) { state.gates.push(gateId); save(); render(); }
      else { msg.className = "msg ko"; msg.textContent = "✘ Authentification refusée."; }
    };
    p.querySelector(".btn").onclick = go;
    inputs.forEach(function (i) { i.onkeydown = function (e) { if (e.key === "Enter") go(); }; });
    root.appendChild(p);
  }

  function fileBrowser(body, files, header) {
    body.innerHTML = (header || "") + "<div class='files'></div><div class='view'></div>";
    var list = body.querySelector(".files"), view = body.querySelector(".view");
    Object.keys(files).forEach(function (name) {
      if (name.charAt(0) === "_") return;
      var f = document.createElement("div"); f.className = "file"; f.textContent = "📄 " + name;
      f.onclick = function () { view.innerHTML = pre(dec(files[name])); };
      list.appendChild(f);
    });
  }

  /* ---------- documents par chapitre ---------- */
  function renderDocs(i, root) {
    if (i === 0) return docBrowser(root);
    if (i === 1) {
      if (!gate("wifi")) {
        return gateForm(root, "Réseaux Wi-Fi disponibles",
          "<div class='ssid sel'>📶 Albatros-Crew <span class='small'>(WPA2)</span></div><div class='ssid'>📶 Albatros-Bridge <span class='small'>(WPA2-Enterprise, accès refusé)</span></div>",
          [["Mot de passe de Albatros-Crew", "password"]], "wifi", function (v) { return v[0]; });
      }
      return tabbed(root, "Connecté à Albatros-Crew — 192.168.50.0/24", [
        ["Portail équipage", docPortal],
        ["Terminal satellite", docVsat],
        ["Partage NAS", function (b) { fileBrowser(b, D.nas, "<p class='small' style='color:var(--muted)'>\\\\NAS-BORD\\partage\\ — connecté en invité</p>"); }]
      ]);
    }
    if (i === 2) {
      if (!gate("ecdis")) {
        return gateForm(root, "NaviChart 7000 — ECDIS — PASSERELLE-1",
          "<p style='color:var(--muted)'>Session verrouillée. Identifiant : <code>officier</code></p>",
          [["Utilisateur", "text"], ["Mot de passe", "password"]], "ecdis",
          function (v) { return v[0] === "officier" ? v[1] : "x"; });
      }
      return tabbed(root, "NaviChart 7000 — session officier", [
        ["Clé USB (E:)", function (b) { b.innerHTML = pre(dec(D.usb._listing)); var x = document.createElement("div"); b.appendChild(x); fileBrowser(x, D.usb); }],
        ["Journal NMEA (GPS)", function (b) { b.innerHTML = "<p class='small' style='color:var(--muted)'>Extrait du journal du récepteur GNSS, de 00:07 à 02:37 UTC (une trame toutes les 10 minutes).</p>" + pre(dec(D.nmea)); }],
        ["Journal d'événements", function (b) { b.innerHTML = pre(dec(D.evlog)); }]
      ]);
    }
    if (i === 3) {
      return tabbed(root, "Récepteur AIS — journal brut — canal A", [
        ["Messages reçus 02:40 → 02:58", function (b) { b.innerHTML = pre(dec(D.ais)); }],
        ["Aide-mémoire AIS", function (b) { b.innerHTML = "<div class='web'><h3>Aide-mémoire AIS</h3><p><b>!AIVDM,a,b,c,d,PAYLOAD,f*CS</b> : a = nombre de fragments, b = numéro du fragment, c = identifiant de séquence, d = canal, PAYLOAD = données armurées en ASCII 6 bits, f = bits de remplissage.</p><p><b>Type 1</b> : rapport de position (MMSI, vitesse, position, cap).<br><b>Type 5</b> : données statiques et de voyage (IMO, indicatif, nom, destination).</p><p><b>MMSI</b> = 9 chiffres. Les 3 premiers forment le MID, c'est-à-dire le pays : 227 = France, 224 = Espagne, 255 = Madère… Les MID valides vont de 201 à 775.</p><p class='small'>Outils : décodeurs AIS en ligne, bibliothèque Python <code>pyais</code>.</p></div>"; }]
      ]);
    }
    if (i === 4) {
      return tabbed(root, "Documents de cargaison", [
        ["Plan de chargement BAPLIE", function (b) { b.innerHTML = pre(dec(D.edi)); }],
        ["Déclaration en douane", function (b) { b.innerHTML = pre(dec(D.douane)); }],
        ["Registre des scellés", function (b) { b.innerHTML = pre(dec(D.scelles)); }],
        ["Boîtier — config.json", function (b) { b.innerHTML = "<p class='small' style='color:var(--muted)'>Fichier extrait de la carte SD du boîtier trouvé dans le conteneur.</p>" + pre(dec(D.device)); }]
      ]);
    }
    if (i === 5) {
      return tabbed(root, "Reconstitution de la nuit du 06/12", [
        ["Carte — trace ECDIS", docMap],
        ["Export ECDIS (texte)", function (b) { b.innerHTML = pre(dec(D.ecdis_export)); }],
        ["Journal gyro / loch", function (b) { b.innerHTML = pre(dec(D.gyro)); }]
      ]);
    }
  }

  /* ----- chapitre 1 : mini-navigateur ----- */
  function docBrowser(root) {
    var p = document.createElement("div"); p.className = "panel";
    p.innerHTML = "<div class='panel-title'>▸ Navigateur</div><div class='panel-body'><div class='browser-bar'><button class='ghost' id='home'>⌂ Vigie</button><div class='addr' id='addr'>vigie.search</div></div><div id='page'></div></div>";
    root.appendChild(p);
    var page = $("#page", p), addr = $("#addr", p);
    function home() {
      addr.textContent = "vigie.search";
      page.innerHTML = "<div class='vigie'>VIGIE</div><div class='row' style='max-width:520px;margin:0 auto'><input type='text' id='q' placeholder='Rechercher sur le web…'><button class='btn' id='go'>Chercher</button></div><div class='results' id='res' style='max-width:620px;margin:16px auto'></div>";
      var q = $("#q", page), res = $("#res", page);
      function search() {
        var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
        var hits = D.search.filter(function (s) { return words.some(function (w) { return s.k.some(function (k) { return k.indexOf(w) >= 0 || w.indexOf(k) >= 0; }); }); });
        res.innerHTML = hits.length ? "" : "<p class='small' style='color:var(--muted)'>Aucun résultat. Essaie d'autres mots-clés.</p>";
        hits.forEach(function (h) {
          var a = document.createElement("a");
          a.innerHTML = esc(h.title) + "<br><span class='u'>" + h.page + "</span>";
          a.onclick = function () { open(h.page); };
          res.appendChild(a);
        });
      }
      $("#go", page).onclick = search;
      q.onkeydown = function (e) { if (e.key === "Enter") search(); };
    }
    function open(id) {
      addr.textContent = { seatrack: "seatrack.sea/vessel/albatros-gris", social: "mouettegram.app/yann_a_la_barre", pro: "pro-reseau.net/in/thibault-rannou", manual: "orbinav-systems.fr/docs/orbilink3_guide_installation.pdf", kerlouan: "kerlouan-shipping.fr" }[id];
      page.innerHTML = dec(D.pages[id]);
    }
    $("#home", p).onclick = home;
    home();
  }

  /* ----- chapitre 2 : portail (IDOR) ----- */
  function docPortal(b) {
    b.innerHTML = "<div class='browser-bar'><div class='addr' style='display:flex;align-items:center;gap:4px'>http://portail.albatros.lan/profil?uid=<input id='uid' type='text' value='14' style='min-width:50px;max-width:70px;padding:2px 6px;flex:none'></div><button class='ghost' id='load'>↻ Charger</button></div><div id='prof'></div>";
    function load() {
      var u = parseInt($("#uid", b).value, 10);
      var c = D.crew.filter(function (x) { return x.uid === u; })[0];
      $("#prof", b).innerHTML = c ? "<div class='profile'><h3>👤 " + esc(c.name) + "</h3><p><b>Fonction :</b> " + esc(c.role) + "<br><b>Quart :</b> " + esc(c.quart) + "</p><p><b>Notes privées :</b> " + esc(dec(c.notes)) + "</p>" + (u === 14 ? "<p class='small'>Connecté en invité (Wi-Fi équipage).</p>" : "") + "</div>" : "<div class='profile'><b>404</b> — Profil introuvable.</div>";
    }
    $("#load", b).onclick = load;
    $("#uid", b).onkeydown = function (e) { if (e.key === "Enter") load(); };
    load();
  }

  /* ----- chapitre 2 : VSAT ----- */
  function docVsat(b) {
    if (gate("vsat")) {
      b.innerHTML = "<div class='vsat'><h3>🛰 OrbiLink 3 — Tableau de bord</h3><p>Signal : ▮▮▮▮▯ −71 dBm<br>Satellite : EUTELSAT-NAV 7B<br>Débit : 4,2 Mb/s ↓ / 1,1 Mb/s ↑</p><p class='warn'>⚠ Identifiants par défaut toujours actifs</p>" + pre(dec(D.vsat_flag)) + "</div>";
      return;
    }
    b.innerHTML = "<div class='vsat'><h3>🛰 OrbiLink 3</h3><p class='small'>http://192.168.100.1/login</p><div class='row' style='margin:8px 0'><input type='text' id='vu' placeholder='Utilisateur'></div><div class='row' style='margin:8px 0'><input type='password' id='vp' placeholder='Mot de passe'></div><button class='btn' id='vl'>Connexion</button><div class='msg' id='vm'></div></div>";
    var go = async function () {
      var h = await window.sha256($("#vu", b).value.trim() + ":" + $("#vp", b).value.trim());
      if (h === D.gates.vsat) { state.gates.push("vsat"); save(); docVsat(b); }
      else { $("#vm", b).className = "msg ko"; $("#vm", b).textContent = "✘ Identifiants invalides."; }
    };
    $("#vl", b).onclick = go;
    $("#vp", b).onkeydown = function (e) { if (e.key === "Enter") go(); };
  }

  /* ----- chapitre 6 : carte ----- */
  function docMap(b) {
    b.innerHTML = "<canvas id='map' width='1000' height='520'></canvas><div class='maptip' id='tip'>Passe la souris sur un point pour voir son heure et sa position.</div><p class='small' style='color:var(--muted)'>Trait vert : trace affichée par l'ECDIS (positions GPS). Pointillés : route prévue Brest → Bilbao (004°10'W).</p>";
    var cv = $("#map", b), ctx = cv.getContext("2d"), tr = D.track;
    var lats = tr.map(function (p) { return p[1]; }), lons = tr.map(function (p) { return p[2]; });
    var la0 = Math.min.apply(null, lats) - 0.08, la1 = Math.max.apply(null, lats) + 0.08;
    var k = Math.cos(45.5 * Math.PI / 180), W = cv.width, H = cv.height;
    var s = H / (la1 - la0), half = W / (k * s) / 2;
    var lo0 = -4.2 - half, lo1 = -4.2 + half, ox = 0, oy = 0;
    function X(lo) { return ox + (lo - lo0) * k * s; }
    function Y(la) { return H - oy - (la - la0) * s; }
    function fmt(v, ns) { var t = Math.round(Math.abs(v) * 600) / 10, d = Math.floor(t / 60), m = t - d * 60; return d + "°" + (m < 10 ? "0" : "") + m.toFixed(1) + "'" + ns; }
    function draw(hi) {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "#0f2a40"; ctx.lineWidth = 1; ctx.font = "11px monospace"; ctx.fillStyle = "#4d6d8c";
      for (var la = Math.ceil(la0 * 6) / 6; la < la1; la += 1 / 6) { ctx.beginPath(); ctx.moveTo(0, Y(la)); ctx.lineTo(W, Y(la)); ctx.stroke(); ctx.fillText(fmt(la, "N"), 6, Y(la) - 3); }
      for (var lo = Math.ceil(lo0 * 6) / 6, j = 0; lo < lo1; lo += 1 / 6, j++) { ctx.beginPath(); ctx.moveTo(X(lo), 0); ctx.lineTo(X(lo), H); ctx.stroke(); if (Math.round(lo * 6) % 2 === 0) ctx.fillText(fmt(lo, "W"), X(lo) + 3, H - 6); }
      ctx.setLineDash([6, 6]); ctx.strokeStyle = "#ffb54777"; ctx.beginPath(); ctx.moveTo(X(-(4 + 10 / 60)), 0); ctx.lineTo(X(-(4 + 10 / 60)), H); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = "#2fd07a"; ctx.lineWidth = 2; ctx.beginPath();
      tr.forEach(function (p, i) { if (i) ctx.lineTo(X(p[2]), Y(p[1])); else ctx.moveTo(X(p[2]), Y(p[1])); }); ctx.stroke();
      tr.forEach(function (p, i) { ctx.fillStyle = i === hi ? "#ffb547" : "#9ff0c2"; ctx.beginPath(); ctx.arc(X(p[2]), Y(p[1]), i === hi ? 6 : 3, 0, 7); ctx.fill(); });
      ctx.fillStyle = "#cfe3f5"; ctx.font = "13px sans-serif"; ctx.fillText("N ↑", W - 40, 22);
    }
    draw(-1);
    cv.onmousemove = function (e) {
      var r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
      var best = -1, bd = 1e9;
      tr.forEach(function (p, i) { var d = Math.hypot(X(p[2]) - mx, Y(p[1]) - my); if (d < bd) { bd = d; best = i; } });
      if (bd < 14) {
        var p = tr[best];
        $("#tip", b).textContent = p[0].slice(0, 2) + ":" + p[0].slice(2) + " UTC — " + fmt(p[1], "N") + " " + fmt(p[2], "W");
        draw(best);
      } else draw(-1);
    };
  }

  $("#reset").onclick = function () {
    if (confirm("Effacer toute ta progression ?")) { state = { found: [], gates: [], chapter: 0 }; save(); render(); }
  };
  render();
})();
