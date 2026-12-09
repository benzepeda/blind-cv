// Demo page for blind-cv. Uses the browser build in vendor/ (global `BlindCV`).
'use strict';

const SAMPLES = {
  en: `Daniel J. Whitmore
Senior Software Engineer
221 Maple Street, Apt 4B
Springfield, IL 62704
(555) 010-4477 | daniel.whitmore@example.com | linkedin.com/in/daniel-whitmore-dev
Age: 34 · Married with two children · SSN: 123-45-6789

SUMMARY
Backend engineer with 10+ years of experience in Python 3.11 and Go 1.22.
Whitmore led a team of 8 engineers and cut costs by $1,200,000 per year.

EXPERIENCE
Northwind Payments — Chicago, IL (2019 – 2024)
Staff Engineer
- Migrated 4,500,000 accounts to PostgreSQL 15.4 with zero downtime.`,
  es: `CURRICULUM VITAE
Ana Sofía Ramírez Torres
Desarrolladora Full Stack
Calle Los Olivos 123, Col. Del Valle, C.P. 03100, Ciudad de México
Tel: +52 55 1234 5678 | ana.ramirez@example.com | github.com/anaramirez
Fecha de nacimiento: 12/03/1994 · Edad: 30 años · Estado civil: Casada · 2 hijos
CURP: LOAA900312MDFPNN02

EXPERIENCIA LABORAL
Acme Software S.A. de C.V. — Guadalajara, Jalisco (2019 – 2023)
- Redujo costos en $1,200,000 MXN al año. Ramírez lideró la migración.`,
  pt: `João Pedro Almeida Santos
Desenvolvedor Back-end Sênior
Rua das Flores, 123, apto 45 – São Paulo – SP, CEP 01410-000
Telefone: (11) 98765-4321 | E-mail: joao.almeida@example.com.br
Data de nascimento: 15/07/1990 · Estado civil: casado · dois filhos
CPF: 123.456.789-09

EXPERIÊNCIA PROFISSIONAL
Banco Horizonte S.A. — São Paulo (2019 – 2024)
- Processou R$ 2.500.000 em transações por dia com Java 21.`,
  fr: `Thomas Lefèvre
Ingénieur DevOps

12 rue des Lilas
75011 Paris
Tél. : 06 39 98 12 34 · thomas.lefevre@example.fr
Né le 3 avril 1990 · Situation familiale : marié, 2 enfants
Nationalité : française

EXPÉRIENCE PROFESSIONNELLE
Société Lyonnaise des Logiciels — Lyon (2018 – 2024)
- Réduction des coûts cloud de 35 % (450 000 € par an).`,
};

const $ = (id) => document.getElementById(id);
const input = $('input');
const output = $('output');
const tbody = document.querySelector('#findings tbody');

function escapeHtml(text) {
  return text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
}

function options() {
  const opts = { mode: $('mode').value };
  if ($('labelLanguage').value) opts.labelLanguage = $('labelLanguage').value;
  const keep = $('keep')
    .value.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (keep.length) opts.keep = keep;
  return opts;
}

/** Output text with every replacement wrapped in <mark>, built from the findings. */
function highlighted(text, findings, remove) {
  if (remove) return escapeHtml(BlindCV.anonymize(text, options()).text);
  let html = '';
  let pos = 0;
  for (const f of findings) {
    html += escapeHtml(text.slice(pos, f.start));
    html += `<mark class="t-${f.type}" title="${escapeHtml(`${f.type}: ${f.value}`)}">${escapeHtml(f.replacement)}</mark>`;
    pos = f.end;
  }
  return html + escapeHtml(text.slice(pos));
}

function run() {
  const text = input.value;
  let result;
  try {
    result = BlindCV.anonymize(text, options());
  } catch (error) {
    output.textContent = String(error && error.message ? error.message : error);
    return;
  }
  output.innerHTML = highlighted(text, result.findings, $('mode').value === 'remove');
  $('count').textContent = `(${result.findings.length})`;
  tbody.innerHTML = result.findings
    .map(
      (f) =>
        `<tr><td>${escapeHtml(f.type)}${f.detail ? `<br><small>${escapeHtml(f.detail)}</small>` : ''}</td>` +
        `<td><code>${escapeHtml(f.value)}</code></td><td><code>${escapeHtml(f.replacement || '—')}</code></td>` +
        `<td>${f.start}–${f.end}</td></tr>`,
    )
    .join('');
}

let timer;
const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(run, 120);
};

input.addEventListener('input', schedule);
for (const id of ['mode', 'labelLanguage', 'keep']) $(id).addEventListener('input', schedule);
document.querySelectorAll('[data-sample]').forEach((button) =>
  button.addEventListener('click', () => {
    input.value = SAMPLES[button.dataset.sample];
    run();
  }),
);
$('copy').addEventListener('click', async () => {
  const text = BlindCV.anonymize(input.value, options()).text;
  try {
    await navigator.clipboard.writeText(text);
    $('copy').textContent = 'Copied';
  } catch {
    $('copy').textContent = 'Copy failed';
  }
  setTimeout(() => ($('copy').textContent = 'Copy'), 1500);
});

input.value = SAMPLES.es;
run();
