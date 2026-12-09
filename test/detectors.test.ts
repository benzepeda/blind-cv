import { describe, expect, it } from 'vitest';
import { anonymize, detect, type FindingType } from '../src';
import { looksLikePhone, socialNetwork } from '../src/detectors/contact';
import { fold, splitLines, splitSegments } from '../src/text';

const types = (text: string) => detect(text).map((f) => f.type);
const values = (text: string, type: FindingType) =>
  detect(text)
    .filter((f) => f.type === type)
    .map((f) => f.value);

describe('text helpers', () => {
  it('folds accents without changing the length', () => {
    const s = 'Ñandú Çà Ö İstanbul 😀 ﬁ';
    expect(fold(s)).toHaveLength(s.length);
    expect(fold('José PÉREZ')).toBe('jose perez');
  });

  it('splits lines and fields with offsets', () => {
    const text = 'a | b\r\nc\td\re';
    const segs = splitSegments(splitLines(text));
    expect(segs.map((s) => s.text)).toEqual(['a', 'b', 'c', 'd', 'e']);
    for (const s of segs) expect(text.slice(s.start, s.end)).toBe(s.text);
  });
});

describe('emails', () => {
  it('finds plain and spelled-out addresses', () => {
    expect(values('Write to ana.perez+cv@example.com.', 'email')).toEqual([
      'ana.perez+cv@example.com',
    ]);
    expect(values('Contact: ana [at] example [dot] org', 'email')).toEqual([
      'ana [at] example [dot] org',
    ]);
    expect(values('correo: jose.muñoz@example.es', 'email')).toEqual(['jose.muñoz@example.es']);
  });
});

describe('phones', () => {
  it.each([
    ['+1 (555) 010-1234'],
    ['(555) 010-1234'],
    ['+44 20 7946 0958'],
    ['+33 6 39 98 12 34'],
    ['06 39 98 12 34'],
    ['+52 55 1234 5678'],
    ['+503 7123-4567'],
    ['0034 612 345 678'],
    ['612 345 678'],
  ])('finds %s', (phone) => {
    expect(values(`Experience\nCall me at ${phone} please`, 'phone')).toEqual([phone]);
  });

  it.each([
    ['2019 - 2023'],
    ['2019-2023'],
    ['03/2020 – 05/2024'],
    ['12.03.2020'],
    ['2020-03-12'],
    ['1.200.000'],
    ['1,200,000'],
    ['1 200 000'],
    ['$ 12 000 000'],
    [['192', '168', '100', '200'].join('.')],
    ['3.14159265'],
    ['15000000 users'],
    ['CP 01000'],
    ['1234567'],
  ])('ignores %s', (notPhone) => {
    expect(values(`Experience\nNumbers: ${notPhone} here`, 'phone')).toEqual([]);
  });

  it('applies the heuristics directly', () => {
    expect(looksLikePhone('+1 555 0101')).toBe(true);
    expect(looksLikePhone('12345678', '€ ')).toBe(false);
    expect(looksLikePhone('12345678', '', ' USD')).toBe(false);
    expect(looksLikePhone('1234567890123456')).toBe(false);
  });
});

describe('URLs and social profiles', () => {
  it('finds profiles with and without scheme', () => {
    const text = [
      'https://www.linkedin.com/in/ana-perez-123/',
      'github.com/anaperez',
      'anaperez.github.io',
      'facebook.com/ana.perez.77',
      'instagram.com/ana_perez',
      'x.com/anaperez',
      'twitter.com/anaperez',
      'https://www.tiktok.com/@ana.perez',
    ].join(' | ');
    const found = detect(text).filter((f) => f.type === 'social');
    expect(found.map((f) => f.detail)).toEqual([
      'LinkedIn',
      'GitHub',
      'GitHub',
      'Facebook',
      'Instagram',
      'X/Twitter',
      'X/Twitter',
      'TikTok',
    ]);
  });

  it('keeps network names used as skills', () => {
    const r = anonymize(
      'Skills\nGitHub Actions, Facebook Ads, LinkedIn Recruiter, github.com, X.com',
    );
    expect(r.findings).toEqual([]);
  });

  it('removes trailing punctuation from URLs', () => {
    expect(values('Experience\nSee https://example.com/portfolio).', 'url')).toEqual([
      'https://example.com/portfolio',
    ]);
    expect(values('Experience\n(see https://example.com/a_b) now', 'url')).toEqual([
      'https://example.com/a_b',
    ]);
  });

  it('only treats @handles as profiles in the header or after a network name', () => {
    expect(values('Ana Pérez\n@ana_dev', 'social')).toEqual(['@ana_dev']);
    expect(values('Experience\nEngineer @Acme since 2020', 'social')).toEqual([]);
    expect(values('Experience\nInstagram: @ana.fotos', 'social')).toEqual(['@ana.fotos']);
  });

  it('knows the networks', () => {
    expect(socialNetwork('https://www.linkedin.com/in/x')).toBe('LinkedIn');
    expect(socialNetwork('https://example.com')).toBeUndefined();
    expect(socialNetwork('')).toBeUndefined();
  });

  it('finds personal domains that contain the name', () => {
    expect(values('Ana Pérez\nPortfolio: anaperez.dev\n\nExperience\nacme.com', 'url')).toEqual([
      'anaperez.dev',
    ]);
  });
});

describe('age and date of birth', () => {
  it.each([
    ['Ana Pérez, 29 años', '29 años'],
    ['I am 25 years old', '25 years old'],
    ['Edad: 41', '41'],
    ['tengo 33 años', '33 años'],
    ["J'ai 31 ans", '31 ans'],
    ['Idade: 40 anos', '40 anos'],
    ['Age 52', '52'],
  ])('finds the age in %s', (text, age) => {
    expect(values(text, 'age')).toEqual([age]);
  });

  it.each([
    ['Experience\nAnalyst with 5 años de experiencia'],
    ['Experience\n12 years of experience in sales'],
    ['Experience\nTengo 10 años trabajando en ventas'],
    ['Experience\n8 ans d’expérience'],
    ['Experience\numa empresa com 30 anos no mercado'],
    ['Experience\nAverage 35 years in the field'],
  ])('ignores years of experience: %s', (text) => {
    expect(values(text, 'age')).toEqual([]);
  });

  it.each([
    ['born 1998', 'born 1998'],
    ['Born on 12 March 1990', 'Born on 12 March 1990'],
    ['born March 12, 1990', 'born March 12, 1990'],
    ['Nacida el 5 de mayo de 1991', 'Nacida el 5 de mayo de 1991'],
    ['Née le 3 avril 1990', 'Née le 3 avril 1990'],
    ['nascido em 15/07/1990', 'nascido em 15/07/1990'],
    ['DOB: 1990-07-15', '1990-07-15'],
    ['Fecha de nacimiento\n12/03/1990', '12/03/1990'],
  ])('finds the birth date in %s', (text, value) => {
    expect(values(text, 'birthdate')).toEqual([value]);
  });
});

describe('gender, marital status, religion, nationality, children', () => {
  it('reads labelled values in four languages', () => {
    const r = detect(
      'Sexo: Femenino\nGender: Male\nGenre : Femme\nGênero: Masculino\n' +
        'Estado civil: Divorciado\nMarital status: Widowed\nSituation familiale : Pacsée\n' +
        'Religión: Católica\nReligion: Muslim\nReligião: Espírita\n' +
        'Nacionalidad: Peruana\nNationality: Kenyan\nNationalité : belge\nNacionalidade: Angolana\n' +
        'Hijos: 3\nChildren: 2\nEnfants : 1\nFilhos: 2',
    );
    const count = (t: FindingType) => r.filter((f) => f.type === t).length;
    expect(count('gender')).toBe(4);
    expect(count('marital-status')).toBe(3);
    expect(count('religion')).toBe(3);
    expect(count('nationality')).toBe(4);
    expect(count('children')).toBe(4);
  });

  it('reads short values in the header without labels', () => {
    const r = anonymize(
      'Ana Pérez\nCasada, 2 hijos, católica, mexicana, mujer\n\nExperiencia\nVentas',
    );
    expect(r.text).toBe(
      '[NOMBRE]\n[ESTADO CIVIL], [HIJOS], [RELIGIÓN], [NACIONALIDAD], [GÉNERO]\n\nExperiencia\nVentas',
    );
  });

  it('reads "of French nationality", "de nacionalidad chilena"', () => {
    expect(values('Experience\nEngineer of French nationality', 'nationality')).toEqual([
      'of French nationality',
    ]);
    expect(values('Experiencia\nIngeniera de nacionalidad chilena.', 'nationality')).toEqual([
      'de nacionalidad chilena',
    ]);
  });

  it('reads children in phrases', () => {
    expect(values('Profile\nMother of three children.', 'children')).toEqual(['three children']);
    expect(values('Perfil\nPadre de dos hijas', 'children')).toEqual(['dos hijas']);
    expect(values('Perfil\nSin hijos', 'children')).toEqual(['Sin hijos']);
    expect(values('Experience\nTaught 25 children every year', 'children')).toEqual([]);
  });

  it('does not take language names in the header as nationalities', () => {
    expect(types('Ana Pérez\nEnglish, Spanish, French')).not.toContain('nationality');
  });

  it('does not read "Single sign-on" as a marital status', () => {
    expect(types('Ana Pérez\nSingle sign-on expert')).not.toContain('marital-status');
  });
});

describe('addresses', () => {
  it.each([
    ['Calle 5 #12-34, Barrio Centro', 'Calle 5 #12-34, Barrio Centro'],
    ['Av. Reforma 222, piso 3, CDMX', 'Av. Reforma 222, piso 3, CDMX'],
    ['Rua Augusta, 1500 – Consolação', 'Rua Augusta, 1500 – Consolação'],
    ['12 bis rue de la Paix', '12 bis rue de la Paix'],
    ['742 Evergreen Terrace, Springfield', '742 Evergreen Terrace, Springfield'],
    ['P.O. Box 1234', 'P.O. Box 1234'],
    ['Colonia Escalón, San Salvador', 'Colonia Escalón, San Salvador'],
  ])('finds %s', (text, value) => {
    expect(values(`Ana Pérez\n${text}`, 'address')).toEqual([value]);
  });

  it('stops before another label on the same line', () => {
    expect(values('Ana Pérez\nCalle 5 #12 Tel: +503 7123 4567', 'address')).toEqual([
      'Calle 5 #12',
    ]);
  });

  it('keeps cities and places in the work history', () => {
    const text =
      'Experiencia\nAcme S.A. — Ciudad de Guatemala, Zona Viva (2019 – 2022)\n' +
      'Gerente de la tienda Plaza Futura 2019 – 2021\n' +
      'Proyecto de remodelación de la Calle Mayor\n' +
      'Residencial Los Robles: 120 viviendas entregadas\n' +
      'Location: Madrid, Spain';
    expect(detect(text)).toEqual([]);
  });

  it('finds a postal code', () => {
    expect(values('Experiencia\nC.P. 06600', 'address')).toEqual(['C.P. 06600']);
  });
});

describe('names', () => {
  it('takes the name from a labelled field', () => {
    for (const label of ['Name:', 'Nombre:', 'Nome:', 'Nom :', 'Full name:', 'Nombre completo:']) {
      expect(values(`${label} Ana Pérez\n\nExperience\nAna led the team.`, 'name')).toEqual([
        'Ana Pérez',
        'Ana',
      ]);
    }
  });

  it('takes the name from the first line, after a document title', () => {
    expect(values('Curriculum Vitae\nAna Pérez | Analyst', 'name')).toEqual(['Ana Pérez']);
    expect(values('RESUME — JOHN A. SMITH\nAnalyst', 'name')).toEqual(['JOHN A. SMITH']);
  });

  it('does not take a job title or heading as a name', () => {
    expect(values('Senior Software Engineer\nExperience', 'name')).toEqual([]);
    expect(values('Work Experience\nAcme', 'name')).toEqual([]);
    expect(values('Curriculum Vitae\n\nGerente de Ventas', 'name')).toEqual([]);
    expect(values('ana pérez\nAnalyst', 'name')).toEqual([]);
  });

  it('finds later mentions: reversed, initials, accents and case', () => {
    const r = anonymize(
      'José Luis Peña\n\nExperience\nPEÑA, José Luis signed it. J. L. Pena again. Mr. Peña.',
      { labelLanguage: 'en' },
    );
    expect(r.text).toBe('[NAME]\n\nExperience\n[NAME] signed it. [NAME] again. Mr. [NAME].');
  });

  it('only redacts name parts that are common words next to the rest of the name', () => {
    const r = anonymize(
      'María Paz Salvador\n\nExperiencia\nVivió en La Paz y en El Salvador. Paz Salvador ganó.',
    );
    expect(r.text).toBe(
      '[NOMBRE]\n\nExperiencia\nVivió en La Paz y en El Salvador. [NOMBRE] ganó.',
    );
  });

  it('uses names given in the options', () => {
    expect(values('Experience\nWorked with Ana Pérez', 'name')).toEqual([]);
    expect(detect('Experience\nWorked with Ana Pérez', { names: ['Ana Pérez'] })[0]?.value).toBe(
      'Ana Pérez',
    );
  });

  it('redacts referees', () => {
    const r = anonymize(
      'Ana Pérez\n\nReferences\nMrs. Laura Gómez — Acme Ltd, +1 555 010 0199\nAvailable on request\n\nSkills\nSQL',
    );
    expect(r.text).toContain('Mrs. [NAME] — Acme Ltd, [PHONE]');
    expect(r.text).toContain('Available on request');
  });
});

describe('labels without value', () => {
  it('reads the value in the next cell or line', () => {
    const r = anonymize(
      'Teléfono | +503 7123 4567\nCorreo\nana@example.com\nPortfolio\nMy projects',
      {
        labelLanguage: 'es',
      },
    );
    expect(r.text).toBe('Teléfono | [TELÉFONO]\nCorreo\n[CORREO]\nPortfolio\nMy projects');
  });
});
