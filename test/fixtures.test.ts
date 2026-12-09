import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { anonymize, type FindingType } from '../src';

const read = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');

interface Case {
  file: string;
  /** Personal data that must not survive. */
  removed: string[];
  /** Things that matter for the evaluation and must stay exactly as they are. */
  kept: string[];
  /** Kinds of data that must be found. */
  types: FindingType[];
  /** A replacement label expected in the output (checks the label language). */
  label: string;
}

const cases: Case[] = [
  {
    file: 'en-us-software.txt',
    removed: [
      'Daniel',
      'Whitmore',
      '221 Maple Street',
      'Springfield, IL 62704',
      '(555) 010-4477',
      'daniel.whitmore@example.com',
      'linkedin.com/in/daniel-whitmore-dev',
      'github.com/dwhitmore',
      '34',
      'Married',
      'two children',
      '123-45-6789',
    ],
    kept: [
      'Senior Software Engineer',
      '10+ years of experience',
      'Python 3.11 and Go 1.22',
      '$1,200,000 per year',
      'Northwind Payments — Chicago, IL (2019 – 2024)',
      'Globex Corporation — Austin, TX (2014 – 2019)',
      '4,500,000 accounts to PostgreSQL 15.4',
      '850 ms to 120 ms',
      '2010 – 2014',
      'GitHub Actions',
    ],
    types: [
      'name',
      'address',
      'phone',
      'email',
      'social',
      'age',
      'marital-status',
      'children',
      'id',
    ],
    label: '[NAME]',
  },
  {
    file: 'en-uk-nurse.txt',
    removed: [
      'Olivia',
      'Hargreaves',
      '14 Linden Road',
      'BS6 7XY',
      '+44 7700 900123',
      'olivia.h@example.co.uk',
      '2 March 1987',
      'British',
      'Christian',
      'AB 12 34 56 C',
    ],
    kept: [
      'Riverside General Hospital, Bristol — Ward Sister (2016 – present)',
      '28-bed surgical ward',
      'version 2.3 across 6 wards',
      'Kingsmead Community Trust, Bath',
      '12 years in acute and community care',
    ],
    types: ['name', 'address', 'phone', 'email', 'birthdate', 'nationality', 'religion', 'id'],
    label: '[DATE OF BIRTH]',
  },
  {
    file: 'en-ca-analyst.txt',
    removed: [
      'Priya',
      'Ramanathan',
      '@priya_codes',
      '+1 416 555 0142',
      'priya.r@example.ca',
      'Female',
      'she/her',
      '123-456-782',
    ],
    kept: [
      'Data Analyst | Toronto, ON',
      '6 years of experience',
      'Maple Leaf Analytics, Toronto — Senior Data Analyst, 03/2020 – 05/2024',
      '40+ dashboards',
      '300 hours per year',
      'pandas 2.2',
      'Fluent in English and French',
    ],
    types: ['name', 'social', 'phone', 'email', 'gender', 'id'],
    label: '[GENDER]',
  },
  {
    file: 'es-mx-dev.txt',
    removed: [
      'Ana Sofía',
      'Ramírez',
      'Torres',
      'Calle Los Olivos 123',
      'Col. Del Valle',
      '03100',
      '+52 55 1234 5678',
      'ana.ramirez@example.com',
      'linkedin.com/in/ana-ramirez-dev',
      '12/03/1994',
      '30 años',
      'Casada',
      '2 hijos',
      'Mexicana',
      'LOAA900312MDFPNN02',
      'LOAA900312ABA',
    ],
    kept: [
      'Desarrolladora Full Stack',
      '8 años de experiencia en Node.js 18 y React 18.2',
      'Acme Software S.A. de C.V. — Guadalajara, Jalisco (2019 – 2023)',
      '$1,200,000 MXN al año',
      '150,000 usuarios activos',
      'Servicios Norte S.C. — Monterrey, Nuevo León (2015 – 2019)',
      'Universidad Central — 2010 – 2015',
      'Español (nativo), Inglés (C1)',
    ],
    types: [
      'name',
      'address',
      'phone',
      'email',
      'social',
      'birthdate',
      'age',
      'marital-status',
      'children',
      'nationality',
      'id',
    ],
    label: '[NOMBRE]',
  },
  {
    file: 'es-sv-contadora.txt',
    removed: [
      'María José',
      'Hernández',
      'Residencial Las Flores',
      'Calle El Mirador #24',
      '+503 7123-4567',
      'mjsalvador@example.com',
      '01234567-8',
      '29 años',
      'soltera',
      'Roberto Campos',
      '7000-0000',
    ],
    kept: [
      // "Salvador" is also the candidate's surname: the country and city must stay.
      'Banco Volcán Azul — San Salvador, El Salvador (2018 – 2024)',
      'Distribuidora La Paz — Santa Tecla (2016 – 2018)',
      '7 años de experiencia',
      '$3.500.000 mensuales',
      'auditoría externa 2022',
      'Licenciatura en Contaduría Pública, 2011 – 2016',
    ],
    types: ['name', 'address', 'phone', 'email', 'id', 'age', 'marital-status'],
    label: '[DOCUMENTO]',
  },
  {
    file: 'es-gt-ingeniero.txt',
    removed: [
      'Carlos Enrique',
      'Pérez Morales',
      '6a. Avenida 12-34',
      'Zona 10',
      '+502 5512 3456',
      'carlos.perez@example.org',
      '1234 56789 0101',
      'Quetzaltenango',
      'Masculino',
    ],
    kept: [
      'Constructora Maya S.A. — Ciudad de Guatemala (2017 – 2024)',
      'Q 45,000,000',
      '120 trabajadores',
      'Municipalidad de Antigua Guatemala (2014 – 2017)',
      'AutoCAD 2024, Civil 3D',
      '3 edificios de 12 niveles',
    ],
    types: ['name', 'address', 'phone', 'email', 'id', 'nationality', 'gender'],
    label: '[GÉNERO]',
  },
  {
    file: 'es-hn-docente.txt',
    removed: [
      'Lucía',
      'Mejía',
      'Castro',
      '0801-1990-01234',
      'Barrio La Granja',
      '9988-7766',
      '3344-5566',
      'lucia.mejia@example.net',
      'Evangélica',
      'Unión libre',
    ],
    kept: [
      'Instituto Morazán Norte — Tegucigalpa (2015 – 2024)',
      '9 años de experiencia',
      '200 estudiantes',
      'Profesorado en Matemáticas, 2010 – 2014',
    ],
    types: ['name', 'id', 'address', 'phone', 'email', 'religion', 'marital-status'],
    label: '[RELIGIÓN]',
  },
  {
    file: 'es-ar-disenadora.txt',
    removed: [
      'Valentina',
      'Sosa',
      'valen.sosa@example.com',
      '+54 9 11 2345-6789',
      'instagram.com/valen.disena',
      'behance.net/valensosa',
      '5 de mayo de 1991',
      '30.123.456',
      '20-30123456-3',
    ],
    kept: [
      'Diseñadora UX/UI · Buenos Aires',
      'más de 10 años',
      'Estudio Pampa — Buenos Aires (2019 – actualidad)',
      '2 millones de personas',
      '23 % en 6 meses',
      'Facebook Ads, WhatsApp Business',
    ],
    types: ['name', 'email', 'phone', 'social', 'birthdate', 'id'],
    label: '[PERFIL]',
  },
  {
    file: 'es-es-marketing.txt',
    removed: [
      'Javier',
      'Ortega Navarro',
      'C/ Mayor 15',
      '28013 Madrid',
      '612 345 678',
      'javier.ortega@example.es',
      '14/02/1988',
      'española',
      '12345678Z',
    ],
    kept: [
      'Responsable de Marketing Digital',
      '2.000.000 €',
      'Viajes Ibéricos S.L. — Madrid (2018 – 2024)',
      '140 % entre 2019 y 2022',
      'Tiendas Levante — Valencia (2013 – 2018)',
      'Español (nativo), Inglés (C1), Francés (B2)',
    ],
    types: ['name', 'address', 'phone', 'email', 'birthdate', 'nationality', 'id'],
    label: '[NACIONALIDAD]',
  },
  {
    file: 'es-co-ingeniera.txt',
    removed: [
      'Laura Camila',
      'Restrepo Gómez',
      'Cra. 7 # 72-41',
      '300 123 4567',
      'laura.restrepo@example.co',
      '79.123.456',
      '27 años',
    ],
    kept: [
      'Ingeniera de Datos',
      'Spark 3.5 y Airflow 2.8',
      'Banco Andino — Bogotá D.C. (2021 – 2024)',
      '2 TB diarios',
      '99,9 %',
      'Logística del Caribe — Barranquilla',
    ],
    types: ['name', 'address', 'phone', 'email', 'id', 'age'],
    label: '[EDAD]',
  },
  {
    file: 'es-cl-logistica.txt',
    removed: [
      'Matías Ignacio',
      'Fuentes Rojas',
      'Av. Providencia 1234',
      '+56 9 8765 4321',
      'matias.fuentes@example.cl',
      '12.345.678-5',
      '21 de agosto de 1985',
    ],
    kept: [
      'Jefe de Logística',
      'Distribuidora Andes Ltda. — Santiago (2016 – 2024)',
      '45 camiones',
      'del 8 % al 2 %',
      'Transportes del Sur — Concepción (2010 – 2016)',
    ],
    types: ['name', 'address', 'phone', 'email', 'id', 'birthdate'],
    label: '[DIRECCIÓN]',
  },
  {
    file: 'es-pe-tabla.txt',
    removed: [
      'Rosa Elena',
      'Quispe Huamán',
      '45678912',
      '08/11/1992',
      'Jr. Las Begonias 456',
      '+51 987 654 321',
      'rosa.quispe@example.pe',
    ],
    kept: [
      'Clínica Los Andes Norte — Lima (2017 – 2024)',
      '14 técnicos de enfermería',
      'Licenciatura en Enfermería, 2010 – 2015',
    ],
    types: ['name', 'id', 'birthdate', 'address', 'phone', 'email'],
    label: '[FECHA DE NACIMIENTO]',
  },
  {
    file: 'es-latam-documentos.txt',
    removed: [
      '1712345675',
      '1.234.567-2',
      '001-1234567-3',
      '1-0234-0567',
      '8-123-4567',
      'V-12.345.678',
      '4567890',
      'G12345678',
      'X1234567L',
    ],
    kept: ['Datos de prueba de documentos (todos inventados)'],
    types: ['id'],
    label: '[DOCUMENTO]',
  },
  {
    file: 'pt-br-dev.txt',
    removed: [
      'João Pedro',
      'Almeida',
      'Santos',
      'Rua das Flores, 123',
      '01410-000',
      '(11) 98765-4321',
      'joao.almeida@example.com.br',
      'github.com/jpalmeida',
      '15/07/1990',
      'casado',
      'dois filhos',
      '123.456.789-09',
      '12.345.678-9',
    ],
    kept: [
      'Desenvolvedor Back-end Sênior',
      '9 anos de experiência em Java 21 e Kotlin',
      'Banco Horizonte S.A. — São Paulo (2019 – 2024)',
      'R$ 2.500.000 em transações',
      '60 %',
      'Agência Ipê — Campinas (2015 – 2019)',
    ],
    types: [
      'name',
      'address',
      'phone',
      'email',
      'social',
      'birthdate',
      'marital-status',
      'children',
      'id',
    ],
    label: '[NOME]',
  },
  {
    file: 'pt-pt-enfermeira.txt',
    removed: [
      'Inês',
      'Carvalho Ferreira',
      'Rua Augusta 100',
      '1100-053 Lisboa',
      '+351 912 345 678',
      'ines.ferreira@example.pt',
      '12345678 9 ZZ1',
      '30 de setembro de 1989',
      'Portuguesa',
    ],
    kept: [
      'Hospital Tejo Azul — Lisboa (2014 – 2024)',
      'equipa de 18 enfermeiros',
      'Licenciatura em Enfermagem, 2007 – 2011',
    ],
    types: ['name', 'address', 'phone', 'email', 'id', 'birthdate', 'nationality'],
    label: '[ENDEREÇO]',
  },
  {
    file: 'fr-fr-ingenieur.txt',
    removed: [
      'Thomas',
      'Lefèvre',
      '12 rue des Lilas',
      '75011 Paris',
      '06 39 98 12 34',
      'thomas.lefevre@example.fr',
      '3 avril 1990',
      'marié',
      '2 enfants',
      'française',
      '2 94 03 75 120 005 91',
    ],
    kept: [
      'Ingénieur DevOps',
      "8 ans d'expérience sur Kubernetes 1.29",
      'Société Lyonnaise des Logiciels — Lyon (2018 – 2024)',
      '35 % (450 000 € par an)',
      'Atelier Numérique — Nantes (2014 – 2018)',
      'Français (natif), Anglais (courant), Espagnol (intermédiaire)',
    ],
    types: [
      'name',
      'address',
      'phone',
      'email',
      'birthdate',
      'marital-status',
      'children',
      'nationality',
      'id',
    ],
    label: '[DATE DE NAISSANCE]',
  },
  {
    file: 'fr-ca-comptable.txt',
    removed: [
      'Geneviève',
      'Tremblay',
      '4500 boulevard Saint-Laurent',
      'H2T 1R2',
      '514 555 0199',
      'g.tremblay@example.ca',
      '41 ans',
      '123 456 782',
      'AB123456',
    ],
    kept: [
      'Cabinet Laurentide — Montréal (2012 – 2024)',
      "25 mandats d'audit",
      'Groupe Boréal — Québec (2006 – 2012)',
      '2002 – 2005',
    ],
    types: ['name', 'address', 'phone', 'email', 'age', 'id'],
    label: '[ÂGE]',
  },
];

describe('fixture CVs', () => {
  for (const c of cases) {
    describe(c.file, () => {
      const input = read(c.file);
      const result = anonymize(input);

      it('removes personal data', () => {
        for (const value of c.removed) expect(result.text, value).not.toContain(value);
      });

      it('keeps what matters for the evaluation', () => {
        for (const value of c.kept) expect(result.text, value).toContain(value);
      });

      it('reports each kind of data', () => {
        const found = new Set(result.findings.map((f) => f.type));
        for (const t of c.types) expect(found.has(t), t).toBe(true);
      });

      it('uses labels in the language of the CV', () => {
        expect(result.text).toContain(c.label);
      });

      it('reports exact, ordered, non-overlapping positions', () => {
        let last = -1;
        for (const f of result.findings) {
          expect(input.slice(f.start, f.end)).toBe(f.value);
          expect(f.start).toBeGreaterThanOrEqual(last);
          last = f.end;
        }
      });

      it('changes nothing on a second pass', () => {
        expect(anonymize(result.text).text).toBe(result.text);
      });
    });
  }
});
