# 🦉 Sovičin črkovni vrtec

Slovenska spletna igra za otroke 5–6 let, prilagojena tablicam. Pet miniiger, vseh 25 slovenskih črk (tudi Č, Š, Ž), vodena pot, prosta izbira črk, živalske nalepke in lokalni pregled napredka za odrasle.

## Zagon

Potrebujete Node.js 20.19+ ali 22.12+ in npm.

```sh
npm install
npm run dev
```

Odprite naslov, ki ga izpiše Vite (običajno http://localhost:5173). Za tablico v istem omrežju uporabite izpisani omrežni naslov računalnika; požarni zid mora dovoljevati povezavo.

```sh
npm test
npm run test:e2e
npm run build
npm run preview
```

Mapa `dist/` je statična aplikacija za objavo. Ni zaledja, prijave, analitike ali zunanjih slik in pisav. Aplikacijo servirajte prek HTTP(S), ne z neposrednim odpiranjem `index.html`.

## GitHub Pages

Repozitorij: https://github.com/dejancurk/ucenje-crk

Predvideni naslov po uspešni objavi: https://dejancurk.github.io/ucenje-crk/

V **Settings → Pages → Build and deployment → Source** izberite **GitHub Actions**. Workflow `.github/workflows/pages.yml` ob vsakem pushu na `main` namesti odvisnosti, izvede teste in objavi mapo `dist`. Lahko ga sprožite tudi ročno v zavihku **Actions**. Skrivnosti ali API ključi niso potrebni; objava uporablja kratkotrajni GitHubov žeton.

`vite.config.js` uporablja relativne poti do zgrajenih datotek, zato igra deluje tudi pod potjo `/ucenje-crk/`. Navigacija uporablja `#`, zato osvežitev posameznega zaslona ne potrebuje strežniških preusmeritev. Napredek na novi domeni začne znova; shranjenih podatkov z lokalnega naslova aplikacija ne prenaša.

Brskalniški testi na Windows uporabljajo nameščeni Microsoft Edge; drugje pred prvim zagonom uporabite `npx playwright install chromium`. Pokrivajo celoten krog vseh petih iger, nalepko in shranjevanje, napačne odgovore, strešice pri sledenju, kotiček za odrasle in štiri širine prikaza.

## Učenje in zasebnost

- Najprej velike tiskane črke; male črke se v zbirki pridružijo po treh končanih pustolovščinah. Spomin začne s pari velikih črk, na višjih stopnjah povezuje velike in male.
- En krog ima pet nalog, brez časovnega pritiska. Trajanje je približno 3–5 minut in je odvisno od otroka.
- Napačni odgovori ne odvzemajo nagrad. Miniigre pomagajo z namigi in prilagajanjem možnosti; zahtevnost naslednjih vaj sledi prejšnjim poskusom.
- Napredek se shranjuje v `localStorage`, ključ `sovicin-vrtec-v1`. Ni sinhronizacije med napravami. Brisanje podatkov brskalnika izbriše napredek.
- Kotiček za odrasle ima preprosto računsko oviro, ne varnostnega preverjanja identitete. Pregled ni strokovna ocena otrokovega znanja.
- Igra vsebuje 248 slovenskih zvočnih datotek MP3 za besede, črke, navodila, pohvale in pomoč. Deluje tudi, ko Android nima slovenskega sistemskega glasu. Posnetki se prenašajo z istega naslova kot igra, sproti in ne vsi ob zagonu.
- Govor je sintetično ustvarjen lokalno s Piperjem in slovenskim glasom Artur, z upočasnjenim tempom. Govor črk je ime črke, ne zagotovljen izolirani fonetični glas. Izvor in licenca sta zapisana v `public/audio/sl/credits.md`, velikosti in trajanja posnetkov pa v `manifest.json` v isti mapi.
- Za prvi prenos posameznega posnetka je potrebna povezava. Prvi dotik odklene predvajanje; če brskalnik zvok blokira, ga ponovite z dotikom sovice ali zvočnika. Utišanje in prehod na drug zaslon ustavita prejšnji govor. Ob napaki prenosa sovica pokaže znak za ponovitev.
- Učinki so lokalno ustvarjeni z Web Audio. Za predvajanje MP3 ni zunanje govorne storitve, API ključa ali mikrofona; aplikacija ne snema otroka. Veliki tiskani gumbi, slikovne naloge, govorna navodila in kazalna ročica vodijo nebralce; male črke v naprednejšem spominu ostanejo pravilne.
- Otroški zasloni nimajo sloganov ali razlagalnih odstavkov: glavni trikotnik začne igro, kartice prikazujejo slikovne primere miniiger, zvočnik ob vsaki kartici pa razloži pravila brez začetka kroga. Sovica ponovi navodilo trenutnega zaslona in vizualno označi mesto za dotik. Klik na govorno pomoč izrecno vklopi zvok, če je bil izklopljen.
- Igro lahko namestite kot celozaslonsko PWA. Po končani pripravi so igra in vsi slovenski posnetki na voljo brez povezave. Navodila za Android, preverjanje pripravljenosti in posodobitve so v [PWA.md](PWA.md).

## Razdelitev dela

Tri vzporedne naloge z modelom GPT-6 Luna High: oblikovanje in SVG ilustracije; miniigre; slovenska vsebina in zvok. Integrator povezuje navigacijo, seanse, shranjevanje in pregled. Ločen pregled kakovosti preveri končno integracijo.

## Posodabljanje posnetkov

Vsa izgovorjena besedila so navedena v `src/speech-catalog.js`; testi preverijo, da ima vsako svoj MP3. Spreminjanje govornega besedila zahteva tudi ponovno pripravo pripadajočega posnetka. Skripta `scripts/generate-audio.mjs` uporablja lokalna orodja in model v začasni mapi; model in izvršne datoteke niso del spletne igre. Običajni zagon, gradnja in GitHub Actions potrebujejo samo že pripravljene posnetke, brez sintetiziranja glasu ali dodatnih računov.
