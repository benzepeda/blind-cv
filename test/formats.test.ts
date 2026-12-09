import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { anonymizeHtml, anonymizeJsonResume, type JsonResume } from '../src';

const read = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');

describe('anonymizeHtml', () => {
  const html = read('en-html-designer.html');
  const r = anonymizeHtml(html);

  it('removes the photo, social links and personal data', () => {
    for (const gone of [
      'emma-photo.jpg',
      'Emma',
      'Lindqvist',
      'emma.l@example.com',
      'mailto:',
      'tel:',
      '+1 555 010 0123',
      'linkedin.com',
      'dribbble.com',
      '14 June 1993',
      'Female',
      'exported from a CV builder',
    ]) {
      expect(r.html, gone).not.toContain(gone);
    }
  });

  it('keeps the rest of the CV and the company logo', () => {
    for (const kept of [
      '<p class="title">Product Designer</p>',
      'Senior Product Designer — Initech, Seattle',
      'images/initech-logo.png',
      '2020 – 2024 · Led the design system used by 40 engineers.',
      'UX Designer — Brightwave Labs, Portland',
      '1.5M downloads',
      '<li>Accessibility (WCAG 2.2)</li>',
      '<title>CV — [NAME]</title>',
      '<h1>[NAME]<b></b></h1>',
    ]) {
      expect(r.html, kept).toContain(kept);
    }
  });

  it('reports positions in the original HTML', () => {
    expect(r.findings.map((f) => f.type)).toEqual([
      'name',
      'photo',
      'name',
      'email',
      'phone',
      'social',
      'social',
      'birthdate',
      'gender',
    ]);
    for (const f of r.findings) expect(html.slice(f.start, f.end)).toBe(f.value);
    expect(r.findings.find((f) => f.type === 'social')?.detail).toBe('LinkedIn');
  });

  it('can remove every image and keep links', () => {
    const page = '<p>Ana Pérez</p><img src="logo.png"><a href="https://acme.example">Acme</a>';
    expect(anonymizeHtml(page, { images: 'all', keepLinks: true }).html).toBe(
      '<p>[NAME]</p><a href="https://acme.example">Acme</a>',
    );
  });

  it('decodes entities and handles odd markup', () => {
    const page =
      '<div>Jos&eacute;&nbsp;P&#233;rez</div><script>var x = "a@example.com"</script>' +
      '<script type="application/ld+json">{"name":"José Pérez"}</script>' +
      '<p>&unknown; &#0; <a href="#top">top</a> <a href="https://www.facebook.com/jose">fb</a></p>' +
      '<p>Mail: <a href="mailto:jose@example.com">jose@<b>example</b>.com</a></p>';
    const out = anonymizeHtml(page, { labelLanguage: 'es' });
    expect(out.html).toBe(
      '<div>[NOMBRE]</div><script>var x = "a@example.com"</script>' +
        '<p>&unknown; &#0; <a href="#top">top</a> [PERFIL]</p>' +
        '<p>Mail: [CORREO]<b></b></p>',
    );
  });

  it('respects types and remove mode', () => {
    const page = '<img class="avatar" src="a.png"><p>Email: ana@example.com</p>';
    expect(anonymizeHtml(page, { types: ['email'] }).html).toBe(
      '<img class="avatar" src="a.png"><p>Email: [EMAIL]</p>',
    );
    expect(anonymizeHtml(page, { mode: 'remove' }).html).toBe('<p></p>');
  });

  it('rejects non-strings', () => {
    // @ts-expect-error testing a bad value
    expect(() => anonymizeHtml(undefined)).toThrow(/HTML string/);
  });
});

describe('anonymizeJsonResume', () => {
  const resume = JSON.parse(read('json-resume.json')) as JsonResume;
  const r = anonymizeJsonResume(resume);
  const out = r.resume as JsonResume & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

  it('clears the basics', () => {
    expect(out.basics).toMatchObject({
      name: '[NAME]',
      label: 'Full-stack Developer',
      email: '[EMAIL]',
      phone: '[PHONE]',
      url: '[URL]',
    });
    expect(out.basics?.image).toBeUndefined();
    expect(Object.values(out.basics?.location ?? {})).toEqual(Array(5).fill('[ADDRESS]'));
    expect(out.basics?.profiles?.[0]).toEqual({
      network: 'GitHub',
      username: '[PROFILE]',
      url: '[PROFILE]',
    });
  });

  it('anonymizes free text and references, keeps work data', () => {
    expect(out.basics?.summary).toBe(
      'Developer with 7 years of experience. [NAME] loves TypeScript 5.4 and Rust.',
    );
    expect(out.work[0]).toMatchObject({
      name: 'Initech France',
      url: 'https://initech.example',
      startDate: '2019-04-01',
      summary: 'Built the billing platform. Contact [NAME] at [EMAIL] for details.',
    });
    expect(out.references[0]).toEqual({ name: '[NAME]', reference: '[NAME] is a great engineer.' });
  });

  it('reports paths and does not modify the input', () => {
    expect(r.findings.find((f) => f.path === 'basics.profiles[1].url')?.detail).toBe('LinkedIn');
    expect(r.findings.find((f) => f.path === 'work[0].summary' && f.type === 'email')?.value).toBe(
      'lucas.moreau@example.com',
    );
    expect(resume.basics?.name).toBe('Lucas Moreau');
  });

  it('deletes fields in remove mode', () => {
    const removed = anonymizeJsonResume(resume, { mode: 'remove' }).resume as JsonResume;
    expect(removed.basics?.name).toBeUndefined();
    expect(removed.basics?.location).toBeUndefined();
    expect(removed.basics?.profiles).toBeUndefined();
    expect(removed.basics?.summary).toBe(
      'Developer with 7 years of experience. loves TypeScript 5.4 and Rust.',
    );
  });

  it('redacts profile links outside basics and personal sites', () => {
    const r2 = anonymizeJsonResume({
      basics: { name: 'Ana Pérez', location: {} },
      projects: [
        { name: 'Tool', url: 'https://github.com/anaperez/tool' },
        { name: 'Site', url: 'https://anaperez.dev' },
        { name: 'Acme', url: 'https://acme.example' },
      ],
    });
    const projects = (r2.resume as { projects: { url: string }[] }).projects;
    expect(projects.map((p) => p.url)).toEqual(['[PROFILE]', '[URL]', 'https://acme.example']);
    expect((r2.resume as JsonResume).basics?.location).toBeUndefined();
  });

  it('respects the types option', () => {
    const only = anonymizeJsonResume(resume, { types: ['email'] }).resume as JsonResume;
    expect(only.basics?.name).toBe('Lucas Moreau');
    expect(only.basics?.email).toBe('[EMAIL]');
    expect(only.basics?.profiles?.[0]?.url).toBe('https://github.com/lmoreau');
    const noSocial = anonymizeJsonResume(
      { projects: [{ url: 'https://github.com/x/y' }] },
      { types: ['email'] },
    );
    expect(noSocial.findings).toEqual([]);
  });

  it('works without basics and rejects non-objects', () => {
    expect(anonymizeJsonResume({ work: [] }).findings).toEqual([]);
    // @ts-expect-error testing a bad value
    expect(() => anonymizeJsonResume('nope')).toThrow(/JSON Resume object/);
    expect(() => anonymizeJsonResume([] as never)).toThrow();
  });
});
