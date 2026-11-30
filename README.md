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
- Izgovarjava zahteva slovenski sistemski glas Web Speech API. Če ga ni, aplikacija ne uporablja tujega glasu in deluje slikovno. Namestitev slovenskih glasov je odvisna od platforme. Govor posameznih črk je lahko ime črke, ne izoliran fonetični glas.
- Učinki so lokalno ustvarjeni z Web Audio. Sistemski govorni servis lahko uporablja omrežje; aplikacija ne snema mikrofona in ne pošilja osebnih podatkov.
- Govor je upočasnjen na hitrost 0,75. Veliki tiskani gumbi, slikovne naloge, govorna navodila in kazalna ročica vodijo nebralce; prikaz malih črk v naprednejšem spominu ostane pravilen.
- Otroški zasloni nimajo sloganov ali razlagalnih odstavkov: glavni trikotnik začne igro, kartice prikazujejo slikovne primere miniiger, zvočnik ob vsaki kartici pa razloži pravila brez začetka kroga. Sovica ponovi navodilo trenutnega zaslona in vizualno označi mesto za dotik. Klik na govorno pomoč izrecno vklopi zvok, če je bil izklopljen.
- Brez povezave je po nalaganju možna uporaba že naloženega zaslona; namestljiv način PWA in zagotovljen zagon brez povezave nista vključena.

## Razdelitev dela

Tri vzporedne naloge z modelom GPT-6 Luna High: oblikovanje in SVG ilustracije; miniigre; slovenska vsebina in zvok. Integrator povezuje navigacijo, seanse, shranjevanje in pregled. Ločen pregled kakovosti preveri končno integracijo.
