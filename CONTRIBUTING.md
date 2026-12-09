# Contributing to blind-cv

Thanks for helping make hiring a little fairer. Bug reports, new countries, new languages and better detection are all welcome.

## Ground rules

- **Use invented data only.** Never paste a real CV, name, email, phone or ID number into an issue, a test or a commit. Use `example.com` / `example.org` emails, fictional phone ranges (such as `555-01xx` in the US or `07700 900xxx` in the UK) and sequential ID numbers with a computed check digit.
- Prefer missing a rare case over breaking a common one: anything that matters for evaluating a candidate (companies, job titles, dates of employment, cities in the work history, years of experience, amounts, version numbers) must stay untouched. Add a test for it.
- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development

```sh
npm install       # also builds dist/ (prepare script)
npm test          # vitest with coverage (thresholds: 90 % lines)
npm run lint      # eslint + prettier + tsc
npm run build     # dist/ and the demo bundle in docs/vendor/
npm run format    # prettier --write
```

Node 18 or newer is required. The library itself must not import Node modules: it runs in browsers, Deno and Bun too. Only `src/cli/` may use `node:` modules.

## Project layout

```
src/
  index.ts            public API
  anonymize.ts        detect() / anonymize(): runs the detectors and renders the output
  context.ts          lines, sections, header and personal-data zones, language guess
  resolve.ts          overlap resolution and the `keep` option
  detectors/          one file per kind of data (names, contact, ids, personal, address, fields)
  countries/          one file per country with its identity documents
  i18n/               one file per language
  html.ts             anonymizeHtml()
  json-resume.ts      anonymizeJsonResume()
  cli/run.ts          the command-line tool
test/
  fixtures/           invented CVs
```

## Adding a country

1. Create `src/countries/xx.ts` (ISO 3166-1 alpha-2 code in lower case). Export a validation function per document and a `CountryRules` object:

   ```ts
   export function isValidXxId(value: string): boolean {
     const d = digitsOf(value);
     // length, ranges, check digit...
   }

   export const XX: CountryRules = {
     code: 'XX',
     name: 'Country name in English',
     documents: [
       {
         name: 'ABC', // shown in findings: "ABC (XX)"
         labels: ['ABC'], // case-sensitive acronyms
         wordLabels: ['n[uú]mero de algo'], // case-insensitive words, accents as classes
         format: '\\d{8}-?\\d', // the number after a label
         validate: isValidXxId,
         standalone: '\\d{8}-\\d', // only if the format is distinctive; requires validate
       },
     ],
   };
   ```

2. Add the code to `CountryCode` in `src/types.ts` and the object to `COUNTRIES` in `src/countries/index.ts`.
3. Add valid and invalid numbers to `test/countries.test.ts` and, ideally, a fixture CV.
4. Add a row to the table in `README.md`.

Only add `standalone` when an unlabelled number in that format is very unlikely to be something else (a phone, an amount, an order number) — a check digit helps a lot.

## Adding a language

1. Copy `src/i18n/en.ts` to `src/i18n/xx.ts` (ISO 639-1 code) and translate every list. All words are RegExp sources in _folded_ form: lower case, no accents (`telefono`, not `Teléfono`).
2. Add the code to `Language` in `src/types.ts` and the pack to `LANGUAGE_PACKS` in `src/i18n/index.ts`.
3. Add a fixture CV in that language to `test/fixtures/` and a case in `test/fixtures.test.ts`, with values that must be removed and values that must be kept.

## Pull requests

- One topic per pull request, with tests.
- `npm run lint`, `npm test` and `npm run build` must pass (CI runs them on Node 18, 20 and 22).
- Add a line under `## Unreleased` in `CHANGELOG.md`.
- Commit messages in English or Spanish, short and descriptive.
