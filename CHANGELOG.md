# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-08

### Added

- `anonymize()` and `detect()` for plain-text CVs, with findings that include type, original value, position and replacement.
- `anonymizeHtml()`: removes portrait images and social links, unwraps other links, anonymizes the visible text.
- `anonymizeJsonResume()` for the JSON Resume format.
- Detection of names, emails, phones, URLs and social profiles, addresses, dates of birth, age, gender, marital status, nationality, religion and children, in English, Spanish, Portuguese and French.
- Identity documents of 21 countries (AR, BO, BR, CA, CL, CO, CR, DO, EC, ES, FR, GB, GT, HN, MX, PA, PE, SV, US, UY, VE) and labelled passports, with check-digit validation where available.
- Options: `languages`, `countries`, `types`, `mode` (`redact`, `mask`, `remove`), `labelLanguage`, `mask`, `keep` and `names`.
- `blind-cv` command-line tool.
- Browser demo in `docs/`.

[Unreleased]: https://github.com/benzepeda/blind-cv/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/benzepeda/blind-cv/releases/tag/v0.1.0
