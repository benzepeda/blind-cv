import { describe, expect, it } from 'vitest';
import { COUNTRIES, detect } from '../src';
import { isValidArDni, isValidCuil } from '../src/countries/ar';
import { isValidBoCi } from '../src/countries/bo';
import { isValidCpf, isValidRg } from '../src/countries/br';
import { isValidSin } from '../src/countries/ca';
import { allSame, luhn, plausibleDate } from '../src/countries/checksum';
import { isValidRut } from '../src/countries/cl';
import { isValidCoCedula } from '../src/countries/co';
import { isValidCrCedula } from '../src/countries/cr';
import { isValidDoCedula } from '../src/countries/do';
import { isValidEcCedula } from '../src/countries/ec';
import { isValidNie, isValidNif } from '../src/countries/es';
import { isValidNir } from '../src/countries/fr';
import { isValidNino } from '../src/countries/gb';
import { isValidCui } from '../src/countries/gt';
import { isValidHnDni } from '../src/countries/hn';
import { isValidCurp, isValidRfc } from '../src/countries/mx';
import { isValidPaCedula } from '../src/countries/pa';
import { isValidPeDni } from '../src/countries/pe';
import { isValidDui } from '../src/countries/sv';
import { isValidSsn } from '../src/countries/us';
import { isValidUyCi } from '../src/countries/uy';
import { isValidVeCedula } from '../src/countries/ve';

// All numbers are made up: sequential digits with a computed check digit.
const cases: [string, (v: string) => boolean, string[], string[]][] = [
  ['SV DUI', isValidDui, ['01234567-8', '012345678'], ['01234567-9', '000000000', '1234']],
  [
    'GT DPI',
    isValidCui,
    ['1234 56789 0101', '1234567890101'],
    ['1234 56788 0101', '1234 56789 2301', '1234 56789 0100', '123'],
  ],
  ['HN DNI', isValidHnDni, ['0801-1990-01234'], ['2001-1990-01234', '0801-1850-01234', '0801']],
  ['PE DNI', isValidPeDni, ['45678912', '45678912-K'], ['4567']],
  ['AR DNI', isValidArDni, ['30.123.456', '1234567'], ['123456']],
  ['AR CUIL', isValidCuil, ['20-30123456-3'], ['20-30123456-4', '11-30123456-3', '20301']],
  ['ES NIF', isValidNif, ['12345678Z', '12345678-z'], ['12345678A', 'X1234567L']],
  ['ES NIE', isValidNie, ['X1234567L', 'x-1234567-l'], ['X1234567A', '12345678Z']],
  [
    'MX CURP',
    isValidCurp,
    ['LOAA900312MDFPNN02', 'PEMJ880101HJCRRN09'],
    ['LOAA900312MDFPNN03', 'LOAA901312MDFPNN02', 'LOAA900312MQQPNN02', 'LOAA900312'],
  ],
  ['MX RFC', isValidRfc, ['LOAA900312ABA'], ['LOAA900312AB1', 'LOAA901312ABA', 'LOAA']],
  ['CL RUT', isValidRut, ['12.345.678-5', '12345678-5'], ['12.345.678-6', '1-9']],
  ['EC CI', isValidEcCedula, ['1712345675'], ['1712345676', '9912345675', '1792345675', '17123']],
  ['UY CI', isValidUyCi, ['1.234.567-2', '12345672'], ['1.234.567-3', '123']],
  ['BO CI', isValidBoCi, ['4567890', '4567890 LP'], ['123']],
  ['CO CC', isValidCoCedula, ['79.123.456', '1020304050'], ['12345']],
  ['CR cédula', isValidCrCedula, ['1-0234-0567'], ['0-0234-0567', '1-0234']],
  [
    'PA cédula',
    isValidPaCedula,
    ['8-123-4567', 'PE-12-345', 'E-8-123456', '8AV-12-345'],
    ['Z-1-2', '8-123'],
  ],
  ['DO cédula', isValidDoCedula, ['001-1234567-3'], ['001-1234567-4', '001-123']],
  ['VE CI', isValidVeCedula, ['V-12.345.678', 'E-1234567'], ['12.345.678', 'V-123']],
  [
    'BR CPF',
    isValidCpf,
    ['123.456.789-09', '12345678909'],
    ['123.456.789-08', '111.111.111-11', '1234'],
  ],
  ['BR RG', isValidRg, ['12.345.678-9', '12.345.678-X'], ['12345']],
  [
    'US SSN',
    isValidSsn,
    ['123-45-6789'],
    ['000-45-6789', '666-45-6789', '900-45-6789', '123-00-6789', '123-45-0000', '123'],
  ],
  [
    'CA SIN',
    isValidSin,
    ['123-456-782', '123 456 782'],
    ['123-456-783', '046 454 286', '823-456-782', '123'],
  ],
  [
    'GB NIN',
    isValidNino,
    ['AB 12 34 56 C', 'ab123456c'],
    ['QQ 12 34 56 C', 'GB 12 34 56 C', 'AB 12 34 56 E'],
  ],
  [
    'FR NIR',
    isValidNir,
    ['2 94 03 75 120 005 91', '294037512000591'],
    ['2 94 03 75 120 005 92', '3 94 03 75 120 005 91'],
  ],
];

describe('identity document validators', () => {
  for (const [name, validate, valid, invalid] of cases) {
    it(name, () => {
      for (const v of valid) expect(validate(v), v).toBe(true);
      for (const v of invalid) expect(validate(v), v).toBe(false);
    });
  }

  it('validates Corsican NIRs', () => {
    const body = '185052A010012';
    const key = 97 - (Number(body.replace('2A', '19')) % 97);
    expect(isValidNir(`${body}${String(key).padStart(2, '0')}`)).toBe(true);
  });

  it('has check helpers', () => {
    expect(luhn('79927398713')).toBe(true);
    expect(luhn('79927398710')).toBe(false);
    expect(luhn('12a')).toBe(false);
    expect(allSame('7777')).toBe(true);
    expect(plausibleDate('13', '01')).toBe(false);
  });

  it('every country has documents with names and formats', () => {
    for (const rules of Object.values(COUNTRIES)) {
      expect(rules.documents.length).toBeGreaterThan(0);
      for (const doc of rules.documents) {
        expect(doc.name).toBeTruthy();
        expect(() => new RegExp(doc.format, 'u')).not.toThrow();
        if (doc.standalone) expect(doc.validate).toBeTypeOf('function');
      }
    }
  });
});

describe('identity documents in text', () => {
  it('finds labelled numbers even with a typo in the check digit', () => {
    const [f] = detect('Experience\nCPF: 123.456.789-00');
    expect(f).toMatchObject({ type: 'id', value: '123.456.789-00', detail: 'CPF (BR)' });
  });

  it('needs a valid check digit to find a number without a label', () => {
    expect(detect('Experience\nRef 123.456.789-00 here')).toEqual([]);
    expect(detect('Experience\nRef 123.456.789-09 here')[0]?.detail).toBe('CPF (BR)');
  });

  it('accepts "No.", "Nº", "#" between label and number', () => {
    for (const text of [
      'DUI No. 01234567-8',
      'DUI Nº 01234567-8',
      'DUI #01234567-8',
      'DUI: 01234567-8',
    ]) {
      expect(detect(`Experience\n${text}`)[0]?.value, text).toBe('01234567-8');
    }
  });

  it('does not read upper-case acronyms in lower case', () => {
    expect(detect('Experience\nsin 123 456 782 dólares')).toEqual([]);
  });

  it('finds passports only with a label', () => {
    expect(detect('Experience\nPassport No. X1234567')[0]?.detail).toBe('Passport');
    expect(detect('Experience\nN° de passeport : 12AB34567')[0]?.value).toBe('12AB34567');
    expect(detect('Experience\nOrder X1234567 shipped')).toEqual([]);
  });

  it('finds a generic ID field', () => {
    expect(detect('ID: 778899001')[0]).toMatchObject({ type: 'id', value: '778899001' });
    expect(detect('Licencia de conducir: tipo B')).toEqual([]);
  });
});
