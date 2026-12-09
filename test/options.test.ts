import { describe, expect, it } from 'vitest';
import {
  anonymize,
  COUNTRIES,
  detect,
  FINDING_TYPES,
  LANGUAGE_PACKS,
  SUPPORTED_COUNTRIES,
  SUPPORTED_LANGUAGES,
} from '../src';

const CV = `Ana Pérez
Email: ana@example.com | Tel: +52 55 1234 5678
Edad: 29 años · Estado civil: casada
CURP: LOAA900312MDFPNN02

Experiencia
Acme Labs — Monterrey (2019 – 2024). Ana lideró el equipo.`;

describe('modes', () => {
  it('redacts with labels by default', () => {
    expect(anonymize(CV).text).toBe(`[NOMBRE]
Email: [CORREO] | Tel: [TELÉFONO]
Edad: [EDAD] · Estado civil: [ESTADO CIVIL]
CURP: [DOCUMENTO]

Experiencia
Acme Labs — Monterrey (2019 – 2024). [NOMBRE] lideró el equipo.`);
  });

  it('masks', () => {
    const r = anonymize(CV, { mode: 'mask' });
    expect(r.text.split('\n')[1]).toBe('Email: ████ | Tel: ████');
    expect(r.findings.every((f) => f.replacement === '████')).toBe(true);
    expect(anonymize('Email: a@example.com', { mode: 'mask', mask: '***' }).text).toBe(
      'Email: ***',
    );
  });

  it('removes values with their labels and tidies the lines', () => {
    const r = anonymize(CV, { mode: 'remove' });
    expect(r.text).toBe(`
Experiencia
Acme Labs — Monterrey (2019 – 2024). lideró el equipo.`);
    const email = r.findings.find((f) => f.type === 'email');
    expect(email?.value).toBe('Email: ana@example.com');
    expect(CV.slice(email?.start, email?.end)).toBe('Email: ana@example.com');
  });

  it('keeps the parts of a line that are not personal in remove mode', () => {
    expect(anonymize('Ana Pérez | Analista | ana@example.com', { mode: 'remove' }).text).toBe(
      'Analista',
    );
    expect(anonymize('  Analyst (ana@example.com)', { mode: 'remove' }).text).toBe('  Analyst');
  });

  it('does not leave a double gap where a whole block was removed', () => {
    expect(
      anonymize('Analyst\n\nEmail: ana@example.com\nTel: +1 555 010 0100\n\nSkills', {
        mode: 'remove',
      }).text,
    ).toBe('Analyst\n\nSkills');
  });

  it('rejects an unknown mode', () => {
    // @ts-expect-error testing a bad value
    expect(() => anonymize(CV, { mode: 'blur' })).toThrow(/unknown mode/);
  });
});

describe('labels', () => {
  it('can be forced to a language', () => {
    expect(anonymize('Email: ana@example.com', { labelLanguage: 'fr' }).text).toBe(
      'Email: [E-MAIL]',
    );
    expect(
      anonymize('Email: ana@example.com', { labelLanguage: 'pt', types: ['email'] }).text,
    ).toBe('Email: [E-MAIL]');
  });

  it('every language has a label for every type', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      for (const t of FINDING_TYPES) expect(LANGUAGE_PACKS[lang].labels[t]).toBeTruthy();
    }
  });
});

describe('types', () => {
  it('only finds the requested kinds', () => {
    const r = anonymize(CV, { types: ['email', 'phone'] });
    expect(new Set(r.findings.map((f) => f.type))).toEqual(new Set(['email', 'phone']));
    expect(r.text).toContain('Ana Pérez');
  });
});

describe('keep', () => {
  it('never changes kept terms, given as strings or RegExps', () => {
    const text = 'Victoria Méndez\n\nExperience\nVictoria Méndez Labs — sales lead. Méndez rocks.';
    expect(anonymize(text, { keep: ['victoria mendez labs'] }).text).toBe(
      '[NAME]\n\nExperience\nVictoria Méndez Labs — sales lead. [NAME] rocks.',
    );
    expect(anonymize('Email: ana@example.com', { keep: [/\S+@example\.com/] }).findings).toEqual(
      [],
    );
    expect(anonymize('Email: ana@example.com', { keep: [/\S+@example\.com/g, '  '] }).text).toBe(
      'Email: ana@example.com',
    );
  });

  it('keeps the rest of a value around a kept term', () => {
    const r = anonymize('Dirección: Calle Acme 5, Lima', { keep: ['Acme'], labelLanguage: 'es' });
    expect(r.text).toBe('Dirección: [DIRECCIÓN] Acme [DIRECCIÓN]');
  });
});

describe('languages and countries', () => {
  it('limits labels to the chosen languages', () => {
    expect(detect('Correo: ana-at-example', { languages: ['en'] })).toEqual([]);
    expect(detect('Correo: ana-at-example', { languages: ['es'] })[0]?.type).toBe('email');
  });

  it('limits documents to the chosen countries', () => {
    expect(detect('Experience\n123.456.789-09', { countries: ['MX'] })).toEqual([]);
    expect(detect('Experience\n123.456.789-09', { countries: ['br'] as never })[0]?.detail).toBe(
      'CPF (BR)',
    );
  });

  it('rejects unknown countries', () => {
    expect(() => detect('x', { countries: ['XX' as never] })).toThrow(/unsupported country/);
  });

  it('falls back to all languages when none is valid', () => {
    expect(detect('Correo: a@example.com', { languages: ['xx' as never] })).toHaveLength(1);
  });

  it('exposes the supported lists', () => {
    expect(SUPPORTED_COUNTRIES).toHaveLength(21);
    expect(Object.keys(COUNTRIES).sort()).toEqual([...SUPPORTED_COUNTRIES].sort());
    expect(SUPPORTED_LANGUAGES).toEqual(['en', 'es', 'pt', 'fr']);
  });
});

describe('input', () => {
  it('rejects non-strings', () => {
    // @ts-expect-error testing a bad value
    expect(() => anonymize(null)).toThrow(/expected a string, got null/);
    // @ts-expect-error testing a bad value
    expect(() => detect(42)).toThrow(/got number/);
  });

  it('handles empty text and Windows line endings', () => {
    expect(anonymize('')).toEqual({ text: '', findings: [] });
    const r = anonymize('Ana Pérez\r\nEmail: ana@example.com\r\n');
    expect(r.text).toBe('[NAME]\r\nEmail: [EMAIL]\r\n');
  });

  it('treats a long text without headings as having a short header', () => {
    const lines = Array.from({ length: 20 }, (_, i) => `Line ${i + 1} of the work history`);
    const text = `Ana Pérez\n${lines.join('\n')}\nSoltera`;
    expect(detect(text).map((f) => f.type)).toEqual(['name']);
  });
});
