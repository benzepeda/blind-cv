# blind-cv

[![CI](https://github.com/benzepeda/blind-cv/actions/workflows/ci.yml/badge.svg)](https://github.com/benzepeda/blind-cv/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Anonymize CVs and resumes for blind hiring.** blind-cv removes the personal data that can bias a hiring decision (name, photo, age, gender, marital status, nationality, religion, contact details, ID numbers) and leaves what matters for the evaluation untouched: experience, education, skills, languages and achievements.

_[Leer en español](README.es.md) · [Try it in your browser](https://benzepeda.github.io/blind-cv/)_

## Why

Studies of hiring repeatedly find that identical CVs get different responses depending on the name, age or origin they suggest. Hiding those details during screening is a simple way to make the first read about the candidate's work.

## Features

- Plain text, **HTML** (removes the photo and social links) and **[JSON Resume](https://jsonresume.org)**.
- English, Spanish, Portuguese and French: field labels, dates, ages and replacement labels.
- Identity documents of 21 countries, with check-digit validation where the document has one.
- Every finding comes with its type, original value, position and replacement, so you can review it.
- TypeScript, ESM + CommonJS, zero runtime dependencies. Node 18+, Deno, Bun and browsers.
- A command-line tool.

## Install

```sh
npm install github:benzepeda/blind-cv
```

blind-cv is installed straight from this GitHub repository (it is not published on the npm registry). npm builds it during the install. With Bun: `bun add github:benzepeda/blind-cv`.

## Usage

```js
import { anonymize, detect } from 'blind-cv';

const { text, findings } = anonymize(cvText);
console.log(text); // the CV with personal data replaced

// Only find, without changing anything:
const found = detect(cvText); // [{ type: 'email', value: '...', start: 120, end: 140, replacement: '[EMAIL]' }, ...]
```

CommonJS: `const { anonymize } = require('blind-cv')`. Deno: install it with npm as above in a project with a `package.json`, then `import { anonymize } from 'blind-cv'`.

### Before and after

```text
Laura Martínez
Data Analyst · +34 612 345 678 · laura.martinez@example.com
linkedin.com/in/laura-martinez · Calle Mayor 15, 28013 Madrid
Date of birth: 14/02/1990 · Married · Nationality: Spanish

EXPERIENCE
Northwind Retail — Madrid (2019 – 2024)
Senior Data Analyst. Cut reporting time by 40 % with Python 3.12 and dbt.
Martínez led a team of 5 analysts.
```

```text
[NAME]
Data Analyst · [PHONE] · [EMAIL]
[PROFILE] · [ADDRESS]
Date of birth: [DATE OF BIRTH] · [MARITAL STATUS] · Nationality: [NATIONALITY]

EXPERIENCE
Northwind Retail — Madrid (2019 – 2024)
Senior Data Analyst. Cut reporting time by 40 % with Python 3.12 and dbt.
[NAME] led a team of 5 analysts.
```

The company, the city of the job, the dates, the percentage and the version numbers stay as they are.

Each finding looks like this:

```json
{ "type": "phone", "value": "+34 612 345 678", "start": 30, "end": 45, "replacement": "[PHONE]" }
```

## What it finds

| Type                                                              | Examples                                                                                                                                                                                                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`                                                            | The header line, `Name:` / `Nombre:` / `Nome:` / `Nom :` labels, and every later mention (also `Surname, First`, initials, any case or accents). Referees' names.                                                                    |
| `email`                                                           | `ana@example.com`, `ana [at] example [dot] com`                                                                                                                                                                                      |
| `phone`                                                           | International and local formats with spaces, dashes, dots or parentheses. Year ranges, dates, amounts, decimals and IPs are left alone.                                                                                              |
| `url` / `social`                                                  | Personal websites; LinkedIn, GitHub, GitLab, Facebook, Instagram, X/Twitter, TikTok, Threads, Bluesky, YouTube, Behance, Dribbble, Medium and more; `@handles` in the header. "GitHub Actions" or "Facebook Ads" as skills are kept. |
| `address`                                                         | Labelled addresses and street patterns (`Calle`, `Av.`, `Colonia`, `Rua`, `rue`, `Street`…), postal codes. Cities in the work history are kept.                                                                                      |
| `id`                                                              | Identity documents (see the table below) and labelled passports.                                                                                                                                                                     |
| `birthdate`, `age`                                                | `Date of birth: …`, `born 1998`, `Nacida el 5 de mayo de 1991`, `25 years old`, `29 años`, `Âge : 41 ans`. "10 years of experience" is kept.                                                                                         |
| `gender`, `marital-status`, `nationality`, `religion`, `children` | Labelled fields in four languages, and short values in the header (`Married, 2 children`).                                                                                                                                           |
| `photo`                                                           | `<img>` portraits in HTML, `basics.image` in JSON Resume.                                                                                                                                                                            |

## Options

```ts
anonymize(text, {
  languages: ['en', 'es', 'pt', 'fr'], // keywords to use (default: all)
  countries: ['MX', 'BR'], // identity documents to look for (default: all)
  types: ['name', 'email', 'phone'], // kinds of data to remove (default: all)
  mode: 'redact', // 'redact' → [NAME] | 'mask' → ████ | 'remove'
  labelLanguage: 'es', // [NOMBRE] instead of [NAME] (default: guessed from the text)
  mask: '████', // text used in mask mode
  keep: ['Victoria Labs', /ACME-\d+/], // never change these (strings: case- and accent-insensitive)
  names: ['Ana Pérez'], // names you already know, e.g. from your ATS
});
```

In `remove` mode the field label goes too (`Email: ana@example.com` disappears entirely) and empty separators and lines are cleaned up.

### HTML

```js
import { anonymizeHtml } from 'blind-cv';

const { html, findings } = anonymizeHtml(page, { images: 'photo', keepLinks: false });
```

Removes `<img>` elements that look like a portrait (`photo`, `avatar`, `profile`… in `src`, `alt`, `class` or `id`; `images: 'all'` removes every image), removes links to social profiles, turns other links into plain text, removes comments and JSON-LD, clears attributes that repeat personal data, and anonymizes the visible text. Positions in the findings refer to the input HTML.

### JSON Resume

```js
import { anonymizeJsonResume } from 'blind-cv';

const { resume, findings } = anonymizeJsonResume(json);
```

Clears `basics.name`, `image`, `email`, `phone`, `url`, `location` and `profiles`, and the names in `references`; anonymizes summaries, highlights and other free text; keeps companies, positions, dates, education and skills. The input object is not modified. Each finding has a `path` such as `basics.email` or `work[0].summary`.

## CLI

After installing blind-cv from GitHub (see [Install](#install)), the `blind-cv` command is available through `npx` in that project. Install it with `npm install -g github:benzepeda/blind-cv` to use `blind-cv` anywhere.

```sh
npx blind-cv cv.txt > cv-blind.txt      # anonymized text
npx blind-cv cv.txt --json              # findings as JSON
npx blind-cv cv.html -o cv-blind.html   # HTML (format from the extension)
cat resume.json | npx blind-cv --mode mask --label-lang es
```

| Option                | Description                                                              |
| --------------------- | ------------------------------------------------------------------------ |
| `-o, --output <file>` | Write to a file instead of stdout                                        |
| `--json`              | Print the findings instead of the text                                   |
| `--mode <mode>`       | `redact` (default), `mask` or `remove`                                   |
| `--lang <list>`       | Detection languages, e.g. `en,es`                                        |
| `--label-lang <lang>` | Language of the `[LABELS]`                                               |
| `--countries <list>`  | Identity documents to look for, e.g. `MX,BR,ES`                          |
| `--types <list>`      | Kinds of data to remove                                                  |
| `--keep <list>`       | Terms that must never change                                             |
| `--names <list>`      | Known names of the candidate                                             |
| `--format <format>`   | `text`, `html` or `json-resume` (default: from the extension or content) |

## Supported identity documents

| Country               | Documents                 | Check digit  | Found without a label |
| --------------------- | ------------------------- | :----------: | :-------------------: |
| 🇦🇷 Argentina          | DNI, CUIL/CUIT            |  CUIL/CUIT   |       CUIL/CUIT       |
| 🇧🇴 Bolivia            | CI                        |      —       |           —           |
| 🇧🇷 Brazil             | CPF, RG                   |     CPF      |          CPF          |
| 🇨🇦 Canada             | SIN / NAS                 |      ✓       |     `123-456-782`     |
| 🇨🇱 Chile              | RUT / RUN                 |      ✓       |           ✓           |
| 🇨🇴 Colombia           | Cédula de ciudadanía (CC) |      —       |           —           |
| 🇨🇷 Costa Rica         | Cédula                    |      —       |     `1-0234-0567`     |
| 🇩🇴 Dominican Republic | Cédula                    |      ✓       |           ✓           |
| 🇪🇨 Ecuador            | Cédula (CI)               |      ✓       |           ✓           |
| 🇸🇻 El Salvador        | DUI                       |      ✓       |           ✓           |
| 🇫🇷 France             | NIR (social security)     |      ✓       |           ✓           |
| 🇬🇹 Guatemala          | DPI / CUI                 |      ✓       |           ✓           |
| 🇭🇳 Honduras           | DNI                       |      —       |   `0801-1990-01234`   |
| 🇲🇽 Mexico             | CURP, RFC                 |      ✓       |           ✓           |
| 🇵🇦 Panama             | Cédula                    |      —       |   `PE-`, `E-`, `N-`   |
| 🇵🇪 Peru               | DNI                       |      —       |           —           |
| 🇪🇸 Spain              | DNI / NIF, NIE            |      ✓       |           ✓           |
| 🇬🇧 United Kingdom     | National Insurance number | prefix rules |           ✓           |
| 🇺🇸 United States      | SSN                       | range rules  |     `123-45-6789`     |
| 🇺🇾 Uruguay            | Cédula (CI)               |      ✓       |           ✓           |
| 🇻🇪 Venezuela          | Cédula (V-/E-)            |      —       |           ✓           |
| 🌍 Any country        | Passport (with a label)   |      —       |           —           |

Numbers with a label (`DNI: …`, `CPF: …`, `Cédula: …`) are always removed, even when the check digit is wrong. Without a label, a number is only removed when its format is distinctive and its check digit is valid. Generic labels such as `ID:`, `Documento:`, `Identity card:` or `Carte d'identité :` work for any country.

## Limitations

Please read this before relying on blind-cv:

- **It is not perfect.** It works with patterns and word lists, not with a language model. It will miss some personal data (a name written only in an unusual place, a nationality mentioned in a sentence, a photo embedded in a PDF) and will sometimes remove something harmless. **Always review the result** — the findings list is there for that.
- **It does not replace human review** or a fair hiring process. Removing the name does not remove every signal (a school, a club, a gap in the dates can still say something about a person).
- It reads text. To process PDF or Word files, extract the text first (for example with `pdftotext` or `mammoth`).
- Names are found from the header, from labels and from the `names` option. A CV with no recognisable header and no labels may keep the name.
- **This is not legal advice.** Using blind-cv does not by itself make a process compliant with GDPR, LGPD, CCPA or any other data-protection law.

## Contributing

Contributions are welcome — especially new countries and languages. See [CONTRIBUTING.md](CONTRIBUTING.md).

- **A country** is one file in [`src/countries/`](src/countries) with its documents: labels, format, check-digit function and, if the format is distinctive, a pattern for unlabelled numbers. Add it to `src/countries/index.ts` and to the `CountryCode` type, with tests.
- **A language** is one file in [`src/i18n/`](src/i18n) with its field labels, values, month names, section headings and replacement labels. Add it to `src/i18n/index.ts` and to the `Language` type, with a fixture CV.

Please use invented data only: `example.com` emails, fictional phone ranges, sequential ID numbers with a computed check digit.

## License

[MIT](LICENSE) © Ben Zepeda
