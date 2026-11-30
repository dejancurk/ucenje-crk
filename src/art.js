const escapeAttribute = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')

/** A small, original storybook owl for the brand and welcome illustration. */
export function owlSvg(className = '') {
  const classAttribute = className ? ` class="${escapeAttribute(className)}"` : ''

  return `<svg${classAttribute} viewBox="0 0 360 360" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <path d="M78 128 93 55l54 40M282 128l-15-73-54 40" fill="#74536F" stroke="#432D4A" stroke-width="8" stroke-linejoin="round"/>
  <path d="m99 96 35 14-29 19M261 96l-35 14 29 19" fill="#F7B85E"/>
  <path d="M68 181c0-73 50-124 112-124s112 51 112 124v37c0 58-50 94-112 94S68 276 68 218v-37Z" fill="#8B6887" stroke="#432D4A" stroke-width="8"/>
  <path d="M86 207c0-39 28-70 62-70 22 0 36 13 43 32 7-19 21-32 43-32 34 0 62 31 62 70s-28 68-62 68c-22 0-36-12-43-30-7 18-21 30-43 30-34 0-62-29-62-68Z" fill="#FFF8E9"/>
  <ellipse cx="143" cy="198" rx="20" ry="25" fill="#fff"/>
  <ellipse cx="217" cy="198" rx="20" ry="25" fill="#fff"/>
  <circle cx="147" cy="201" r="10" fill="#432D4A"/>
  <circle cx="213" cy="201" r="10" fill="#432D4A"/>
  <circle cx="150" cy="197" r="3.5" fill="#fff"/>
  <circle cx="216" cy="197" r="3.5" fill="#fff"/>
  <path d="m170 221 10-12 10 12-10 12-10-12Z" fill="#F28B73" stroke="#432D4A" stroke-width="4" stroke-linejoin="round"/>
  <path d="M128 286c10-27 28-41 52-41s42 14 52 41c-16 9-33 14-52 14s-36-5-52-14Z" fill="#EFCB91"/>
  <path d="m150 307-8 24M210 307l8 24" stroke="#F28B73" stroke-width="8" stroke-linecap="round"/>
  <path d="M117 330h32M201 330h32" stroke="#432D4A" stroke-width="8" stroke-linecap="round"/>
  <path d="M67 189c-15 13-22 31-20 48 16-3 29-12 38-27M293 189c15 13 22 31 20 48-16-3-29-12-38-27" fill="#F0A28B" stroke="#432D4A" stroke-width="7" stroke-linejoin="round"/>
  <path d="m77 87-13-9M283 87l13-9" stroke="#F7B85E" stroke-width="8" stroke-linecap="round"/>
  <path d="m75 135-10-8M285 135l10-8" stroke="#FFF8E9" stroke-width="7" stroke-linecap="round"/>
</svg>`
}

/** A sunny garden vignette to make the welcome space feel like a little world. */
export function gardenSvg() {
  return `<svg class="garden-illustration" viewBox="0 0 620 390" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <path d="M23 306c87-31 155-29 236-4 99 30 181 31 338-17v105H23v-84Z" fill="#B8D8BD"/>
  <path d="M30 329c99-25 162-19 242 3 109 30 197 27 323-9" stroke="#8FB99A" stroke-width="5" stroke-linecap="round"/>
  <circle cx="493" cy="86" r="40" fill="#F7C56F"/>
  <path d="M493 25v-12M493 159v-12M432 86h-12M566 86h-12M450 43l-9-9M545 138l-9-9M536 43l9-9M441 138l9-9" stroke="#F7C56F" stroke-width="7" stroke-linecap="round"/>
  <path d="M0 271c71-72 129-70 192 0M437 265c52-67 114-76 183-7" stroke="#DCE8CC" stroke-width="7" stroke-linecap="round"/>
  <path d="M63 321c0-91 39-145 101-145s100 54 100 145" fill="#E9A488" stroke="#5B405A" stroke-width="7"/>
  <path d="M80 290h167M101 243h124M137 180v141M190 180v141" stroke="#F8CF9D" stroke-width="8" stroke-linecap="round"/>
  <path d="M118 178c1-35 20-59 48-59 28 0 47 24 48 59" fill="#8B6887" stroke="#5B405A" stroke-width="7"/>
  <circle cx="149" cy="155" r="3.5" fill="#FFF8E9"/><circle cx="182" cy="155" r="3.5" fill="#FFF8E9"/>
  <path d="m159 169 7-7 7 7-7 8-7-8Z" fill="#F7C56F"/>
  <path d="M341 306c0-79 25-136 66-136s66 57 66 136" fill="#A6C6A2" stroke="#5B405A" stroke-width="7"/>
  <path d="M355 272h105M367 229h81M390 173v133M425 173v133" stroke="#E6E5B8" stroke-width="7" stroke-linecap="round"/>
  <path d="M387 172c2-31 19-51 40-51s38 20 40 51" fill="#F1B66D" stroke="#5B405A" stroke-width="7"/>
  <circle cx="414" cy="151" r="3" fill="#5B405A"/><circle cx="440" cy="151" r="3" fill="#5B405A"/>
  <path d="m421 163 6-6 6 6-6 7-6-7Z" fill="#F28B73"/>
  <path d="M284 323c0-31 14-51 30-51s30 20 30 51" fill="#F7C56F" stroke="#5B405A" stroke-width="6"/>
  <path d="M299 281v-16M329 281v-16" stroke="#5B405A" stroke-width="5" stroke-linecap="round"/>
  <circle cx="306" cy="299" r="3" fill="#5B405A"/><circle cx="322" cy="299" r="3" fill="#5B405A"/>
  <path d="M276 252c-9-12-7-23 0-31 12 8 16 19 11 29M335 247c9-12 7-23 0-31-12 8-16 19-11 29" fill="#B8D8BD" stroke="#5B405A" stroke-width="5" stroke-linejoin="round"/>
  <path d="M278 332h67" stroke="#5B405A" stroke-width="7" stroke-linecap="round"/>
  <path d="M38 335c4-20 16-31 34-29-1 18-12 29-34 29ZM244 360c3-18 14-28 29-27-1 16-11 26-29 27ZM510 335c4-20 16-31 34-29-1 18-12 29-34 29Z" fill="#81AA85"/>
  <path d="M62 333v-25M269 359v-24M534 333v-25" stroke="#5B405A" stroke-width="3" stroke-linecap="round"/>
  <path d="M297 204c-11-8-11-19-2-25 7-5 14-1 16 5 2-6 9-10 16-5 9 6 9 17-2 25l-14 10-14-10Z" fill="#F28B73" stroke="#5B405A" stroke-width="4" stroke-linejoin="round"/>
  <path d="m274 146 4-10 4 10 10 4-10 4-4 10-4-10-10-4 10-4ZM549 210l3-8 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#FFF8E9"/>
</svg>`
}
