# Security policy

## Supported versions

Security fixes go to the `main` branch of this repository.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: go to the Security tab of this repository and click 'Report a vulnerability'. Do not open a public issue for security problems.

Please include:

- a description of the problem and its impact;
- steps or a minimal input to reproduce it (use invented data only — never a real CV);
- the version of blind-cv and the runtime (Node, Deno, Bun or browser).

You will get an answer within 7 days. Once the issue is confirmed and fixed, the fix is pushed to `main` and the reporter is credited in the changelog unless they prefer otherwise.

## What counts

- Personal data that blind-cv **should** remove according to the README but leaves in the output in a systematic way (a whole category or format).
- Inputs that make blind-cv hang or use excessive memory or CPU (for example, a regular-expression denial of service).
- Problems in the CLI or in the package as installed from GitHub.

A single missed name or value in an unusual CV is a normal limitation; please open a regular issue with an invented example instead.
