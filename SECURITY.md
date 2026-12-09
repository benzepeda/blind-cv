# Security policy

## Supported versions

Security fixes are released for the latest minor version of blind-cv.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report them by email to **<CORREO_BENZEPEDA>** with:

- a description of the problem and its impact;
- steps or a minimal input to reproduce it (use invented data only — never a real CV);
- the version of blind-cv and the runtime (Node, Deno, Bun or browser).

You will get an answer within 7 days. Once the issue is confirmed and fixed, a new version is published and the reporter is credited in the changelog unless they prefer otherwise.

## What counts

- Personal data that blind-cv **should** remove according to the README but leaves in the output in a systematic way (a whole category or format).
- Inputs that make blind-cv hang or use excessive memory or CPU (for example, a regular-expression denial of service).
- Problems in the CLI or the published package.

A single missed name or value in an unusual CV is a normal limitation; please open a regular issue with an invented example instead.
