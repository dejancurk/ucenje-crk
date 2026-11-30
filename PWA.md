# Namestitev na tablico Android

1. V posodobljenem **Google Chromu** odprite https://dejancurk.github.io/ucenje-crk/.
2. Izberite **⋮ → Dodaj na začetni zaslon → Namesti**. Če Chrome že ponudi **Namesti aplikacijo**, izberite to možnost.
3. Igro odprite z novo **ikono sovice na začetnem zaslonu**. Običajen zavihek Chrome ostane spletna stran, ne celozaslonska aplikacija.

Manifest zahteva `fullscreen`, z rezervnim načinom `standalone`. Dejanski prikaz je odvisen od Androida in brskalnika. Naslovna vrstica je v nameščeni aplikaciji skrita; sistemske poteze in izhod iz aplikacije ostanejo mogoči. To ni kioskovski zaklep tablice.

## Brez povezave

Ob prvem obisku pustite igro nekaj časa odprto s povezavo. V **kotičku za odrasle (ključavnica)** preverite, da piše **»Igra in vsi slovenski posnetki so pripravljeni za uporabo brez povezave.«** Šele nato izključite povezavo.

Service worker shrani aplikacijo, slike in vseh 248 slovenskih MP3-posnetkov. Predvajanje posnetkov podpira tudi delne HTTP-zahteve (Range), ki jih uporabljajo mobilni predvajalniki. Za prvi zvok pritisnite sovico ali igralni gumb in preverite glasnost predstavnosti.

Napredek in nalepke ostanejo v `localStorage`. Brisanje podatkov spletnega mesta odstrani napredek in predpomnilnik. Android oziroma brskalnik lahko predpomnilnik odstrani ob pomanjkanju prostora; po tem je potrebna ponovna priprava s povezavo. PWA ne sinhronizira napredka med napravami.

## Posodobitve

Nova različica se prenese v ozadju, brez samodejnega prekinjanja igre. V kotičku za odrasle se pojavi **Posodobi igro**. Posodobitev ponovno odpre aplikacijo; shranjen napredek ostane, nedokončan krog pa se začne znova. Če so vsi zavihki in nameščena aplikacija zaprti, lahko brskalnik pripravljeno posodobitev aktivira ob naslednjem odpiranju.

## Razvoj in preverjanje

```sh
npm run build
npm run test:pwa
```

`scripts/build-pwa.mjs` po Viteovi gradnji pripravi različico service workerja iz dejansko zgrajenih datotek. Testi uporabljajo produkcijsko gradnjo pod `/ucenje-crk/`, preverijo namestitvene podatke, ponovni zagon brez interneta in predvajanje zvoka brez sistemskega slovenskega glasu. Razvojni strežnik service workerja ne vključi, da stari predpomnilniki ne motijo razvoja.

Ikone lahko ponovno ustvarite z `node scripts/generate-pwa-icons.mjs`.
