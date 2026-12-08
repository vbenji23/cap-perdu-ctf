
 site est en ligne sur https://vbenji23.github.io/cap-perdu-ctf/
# ⚓ Cap Perdu — CTF de cybersécurité maritime

> Le porte-conteneurs **MV Albatros Gris** a dévié de sa route dans le golfe de Gascogne… alors que tous ses écrans affichent un cap parfaitement normal.
> Monte à bord, remonte la piste des attaquants et retrouve le vrai cap.

**Cap Perdu** est un CTF jouable directement dans le navigateur. Il porte sur la cybersécurité des navires : OSINT, Wi-Fi d'équipage, terminal satellite, carte électronique (ECDIS), trames GPS NMEA 0183, messages AIS, plan de chargement EDIFACT BAPLIE et usurpation GNSS (*GPS spoofing*).

## 🎮 Jouer

- En ligne : via GitHub Pages (Settings → Pages → branche `main`, dossier `/`)
- En local : ouvre `index.html` dans un navigateur, sans installation ni serveur.

La progression est sauvegardée dans le navigateur.

## 🧭 Les 6 chapitres (18 drapeaux)

| # | Chapitre | Thème |
|---|----------|-------|
| 1 | Le quai | OSINT : suivi de navires, réseaux sociaux, prestataire |
| 2 | Le Wi-Fi de l'équipage | IDOR, identifiants par défaut, partage réseau |
| 3 | La passerelle | Forensic ECDIS, PowerShell encodé, checksums NMEA |
| 4 | Le fantôme AIS | Décodage AIS 6 bits, MMSI usurpé, message de type 5 |
| 5 | La cale | EDIFACT BAPLIE, SHA-256 par force brute, XOR |
| 6 | Le vrai cap | Détection du spoofing, navigation à l'estime |

Format des drapeaux : `CAP{...}`

## 🛠 Outils utiles

CyberChef, Python (`hashlib`, `pyais`), un décodeur AIS, une calculatrice… et un peu de sens marin.

## ⚖️ Avertissement

Scénario **entièrement fictif** à but pédagogique. Le navire, l'armateur, l'équipage, les entreprises et les domaines sont inventés. Les drapeaux sont stockés sous forme de hachés SHA-256. Merci de ne pas publier de solutions.

---
Projet réalisé dans le cadre de ma formation en cybersécurité à Guardia Cyber School.
