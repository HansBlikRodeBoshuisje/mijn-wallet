# Mijn Wallet 3.0 — offline op Android

## Installeren via GitHub (eenmalig)
1. Maak via https://github.com/new een publieke repository `mijn-wallet` aan, met README zodat branch `main` bestaat.
2. Pak de ZIP uit. Upload `index.html`, `sw.js`, `manifest.webmanifest`, beide PNG-iconen, `LICENSE-QR.txt`, `build.py` en `README.md` via Add file > Upload files. Commit naar main. Upload niet de ZIP zelf.
3. Maak via Add file > Create new file het bestand `.github/workflows/deploy.yml` aan. Kopieer de inhoud uit het gelijknamige bestand in de ZIP (op Mac toont Cmd+Shift+punt verborgen mappen), of uit het apart aangeboden deploy.yml. Commit naar main. Als je Git gebruikt, kun je alle bestanden inclusief .github in één commit pushen.
4. Settings > Pages > Build and deployment > Source: kies GitHub Actions. Daarna Actions > Wallet bouwen en publiceren > Run workflow, branch main. Als de automatische build al groen is, hoeft dat niet opnieuw. Controleer dat build en deploy groen zijn.
5. Open het adres dat onder Settings > Pages staat (bijv. https://JOUW-NAAM.github.io/mijn-wallet/) in Chrome op je telefoon via wifi. Houd de Wallet open totdat **Gereed voor offline gebruik** verschijnt.
6. Chrome-menu (⋮) > Toevoegen aan startscherm > Installeren. Open via het icoon.
7. Zet vliegtuigstand aan en schakel wifi uit. Sluit de app en open opnieuw. Fotografeer een testkaart en controleer tekst, code en opslag. Probeer ook een kaart met barcode op de achterkant.

## Werking
De app bewaart foto's direct, ook als herkenning mislukt. Tesseract.js herkent Nederlandse en Engelse tekst; BarcodeDetector/ZXing leest codes. Code 128, EAN-13, EAN-8 en ASCII QR-codes worden opnieuw getekend indien geldig; andere codes blijven als foto en herkende waarde. Een OCR-nummer is geen geverifieerde barcode. Soms zijn een tweede foto of handmatige correctie nodig. NFC en dynamische codes worden niet ondersteund.

## Privacy
Publiceer uitsluitend programmacode; upload nooit je kaartfoto's of back-ups naar GitHub. Foto's worden lokaal verwerkt en bewaard in IndexedDB (localStorage als beperkte terugvaloptie). Geen extra versleuteling; gebruik geen betaalkaarten, ID-documenten of wachtwoorden. Browseropslag kan worden gewist; maak regelmatig een back-up buiten Chrome. Andere apps op hetzelfde github.io-domein delen de browser-origin; publiceer daar geen onbetrouwbare code. Bij overstappen vanaf Netlify of een andere URL moet je een back-up exporteren en importeren; import vervangt alle kaarten. Bij dezelfde URL blijft de bestaande v2-opslag normaal behouden.

## Techniek
`build.py` haalt vastgelegde npm-versies op en maakt de distributie `dist/` met alle herkenningsbestanden en een gegenereerde cachelijst. GitHub Actions publiceert uitsluitend dist. Deze ZIP bevat broncode, geen APK of reeds gebouwde distributie. Internet is nodig voor publicatie, eerste installatie en updates. De losse bron-HTML is niet zelfstandig installeerbaar. De volledige OCR/ZXing-test en test op Galaxy A17 moeten nog worden uitgevoerd. De lokale ontwikkelomgeving kon de npm-pakketten niet ophalen.

Lokaal bouwen (optioneel, Python 3 + npm + internet): `python3 build.py`, daarna `python3 -m http.server 8000 --directory dist` en open http://localhost:8000. Gebruik op de telefoon HTTPS.

Tesseract.js (Apache-2.0): https://github.com/naptha/tesseract.js; taalmodellen: https://github.com/naptha/tessdata; ZXing Browser (MIT): https://github.com/zxing-js/browser; QR-generator: LICENSE-QR.txt. De build neemt aanwezige licentiebestanden uit de npm-pakketten mee.

Lokale browserproef: de browser blokkeerde de verbinding met de lokale testserver; de offline praktijkproef is daardoor niet voltooid. JavaScript-syntaxis is gecontroleerd.
