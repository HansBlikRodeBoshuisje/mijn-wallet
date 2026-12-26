# Mijn Wallet 4.4 — eigen Vibe-implementatie (ter vergelijking)

Deze branch (`vibe/wallet-4.4-eigen-implementatie`) bevat een **eigen, door Vibe geschreven implementatie** van versie 4.4, onafhankelijk vanaf de 4.2-baseline (`39e66f5`). De ChatGPT-gegenereerde 4.4 staat op `main`; met deze branch kun je beide versies vergelijken (diff, tests, gedrag op je Samsung A17). Auteur: **Hans Blik**.

Scope uit issue #4 (wensenlijst): W01 (PDF-export van één kaart), W02 (delen via Android-deeldialoog na expliciete bevestiging), W16–W20 (datumvelden geldig vanaf/t/m en evenementdatum, automatische datumherkenning alléén bij expliciete labels, archiefweergave, automatische archivering na bevestigde einddatum, "binnenkort"-markering), W21 (delen), W22 (sorteren op laatst gebruikt), W33 (scherm wakker/helder tijdens scannen, voor zover de browser dat toestaat), W34 (codes en foto's pas tonen na expliciete actie, verdwijnen bij sluiten). Optioneel W17-extra: lokale kluis (AES-256-GCM) voor de héle opslag.

Privacy-first principes: alles lokaal in IndexedDB, geen account/cloud/tracking, strikte CSP zonder unsafe-inline, versleutelde back-up optioneel, kluis versleutelt alle records met PBKDF2-SHA256 (600.000 iteraties) + AES-256-GCM met recordnaam als AAD. Biometrisch ontgrendelen is in een PWA technisch niet beschikbaar; dit staat gedocumenteerd in de app.

Nieuwe bestanden in deze implementatie: `vibe-util.js` (datums/archief/sorteren/kleur), `vibe-lock.js` (kluis), `vibe-pdf.js` (eigen PDF-schrijver, DCTDecode-pagina's), `tests/vibe.test.cjs` (regressietests voor bovenstaande). `app.js`/`index.html`/`app.css` zijn vanaf 4.2 doorontwikkeld; de bestaande testmarker (`$('add').onclick`) is behouden.

---

# Mijn Wallet 4.2 — herstelrelease

Installeer via hetzelfde GitHub Pages-adres als versie 3.0. Alle fotoherkenning, PDF-weergave en kaartopslag gebeuren lokaal. Geen account of cloudopslag voor kaartgegevens. Eenmalig internet nodig voor de app en herkenningsbestanden. Wacht bij Instellingen > Offline status en updates op bevestiging, sluit de app en open opnieuw.

## Wijzigingen
- Kaart toevoegen: camera of afbeeldingsbestand/PDF, herhaald toevoegen, bewerkbare velden, OCR, barcode, QR en conservatief uitsnijden. PDF-pagina's worden als afbeeldingen verwerkt (maximaal 40 pagina's, 35 MB per bestand); één uitgelezen code per afbeelding. Controleer naam, uitsnede en code. Foto's blijven standaard beschikbaar; expliciete optie om alleen een reproduceerbare code te bewaren. Geen automatische herkenning van alle logo's.
- CSS/JS extern, CSP zonder unsafe-inline. WASM heeft wasm-unsafe-eval nodig voor OCR. QR-module in vendor/; QR-foutcorrectie M.
- Optioneel versleutelde back-up (AES-256-GCM, PBKDF2-SHA256, 600.000 iteraties, unieke willekeurige salt/IV). Wachtwoord minimaal 12 tekens; bij verlies geen herstel. Gewone export en kaartdatabase zijn niet extra versleuteld. Versleutelde export is alleen compatibel met 4.1 en nieuwer. Export bevat kaarten, geen wachtwoord.
- Opslagindicatie is een schatting voor het hele browser-origin. Nieuwe foto's worden opgeslagen op maximaal 1600px, JPEG q0.8; herkenning gebruikt hogere resolutie. Sorteren op naam/recent gewijzigd (oude kaarten zonder datum op opslagvolgorde), categorie-filter, systeem-dark mode, inklapbare offline status in Instellingen, tijdelijke meldingen na 8 seconden (blokkerende migratiefouten blijven staan).
- Import: samenvoegen op ID (bestaande kaart wint) of vervangen; vóór wijziging lokale herstelkopie verifiëren. Import van onversleutelde back-ups 1/2/4/4.1 en oudere 3.0-export voor zover schema compatibel. Legacy export voor 1–3: meerdere afbeeldingen/codes als losse kaarten; geen volledige terugwaartse featurecompatibiliteit.
- Migratie: behoud van dezelfde IndexedDB en kaartgegevens. Maak een afzonderlijke gecontroleerde lokale snapshot per release. Na acceptatie in Instellingen oude appcaches opruimen, niet de herstelkopie. Een lokale snapshot is geen externe back-up; exporteer vóór update een bestand buiten de browser.

## Build en CI
Node 22 en Python 3. `node --test tests/*.test.cjs`. `python3 build.py` bouwt dist/ met lokale bibliotheken. npm tarballs exact gepind en vóór extractie geverifieerd via npm-sha256.json. De core-versie wordt afgeleid uit de dependency van de gekozen tesseract.js-release. Bij een ontbrekend lockbestand genereert `python3 build.py --candidate-lock` uitsluitend een kandidaat; commit na controle. CI publiceert uitsluitend bij succesvolle build en uitsluitend vanaf main. De npm-cache wordt hergebruikt; de tarballs worden ook bij cache-hit gecontroleerd.

## Herstelpunten uit acceptatietest 4.1
- Eén knop Afbeelding of PDF toevoegen opent de bronkeuze; dezelfde knop is beschikbaar voor elke volgende afbeelding.
- Elke afbeelding heeft een eigen herkenningsresultaat. De originele resolutie wordt eerst gescand, met rotatie, contrast en schaal als fallback. Bij meerdere gevonden codes moet een keuze worden gemaakt. Als herkenning niet lukt, blijft de code leeg of wordt een uit tekst gelezen nummer als zodanig gemarkeerd. Voor eerder opgeslagen tickets met meerdere afbeeldingen: scan elke afbeelding opnieuw of bevestig de code handmatig. Identieke codes geven een waarschuwing. Niet-bevestigde codes worden bij meerdere afbeeldingen niet als digitale ticketcode getoond. Ondersteunde reproduceerbare formaten blijven QR, Code 128, EAN-8 en EAN-13, max. 500 tekens. Een gevonden code garandeert geen geldigheid bij een toegangspoort.
- Camerafoto's worden automatisch uitgesneden als vier voldoende duidelijke randen worden gevonden. Bij twijfel blijft het gehele beeld behouden. De oorspronkelijke (gecomprimeerde) foto blijft na uitsnijden beschikbaar voor correctie. Scheve of slecht contrasterende kaarten kunnen nog handmatige correctie vereisen.
- Organisatienaam alleen bij bekende patronen of expliciete organisatievermelding. Onzekere OCR-tekst wordt niet als naam ingevuld.
- Automatische herstelkopie bij eerste opening van 4.2, lokaal teruggelezen en voorzien van SHA-256-controle. Het startscherm toont datum en aantal kaarten totdat de gebruiker de melding sluit. De kopie blijft in Instellingen downloadbaar. Dit is geen automatische externe download; browsergegevens wissen kan ook de lokale herstelkopie wissen.
- In kaart wijzigen staat per foto een knop om alleen de foto te verwijderen met behoud van de gecontroleerde code. Fotoafmetingen (voor nieuwe foto's) en geschatte bestandsgrootte worden getoond. Originele foto wordt daarbij ook verwijderd; back-ups van voor de wijziging kunnen haar nog bevatten.
- De technische regressietests gebruiken gesimuleerde scans om onafhankelijke codes te controleren; fysieke scanherkenning en camera-uitsnijden blijven onderdeel van de acceptatietest op Android.
