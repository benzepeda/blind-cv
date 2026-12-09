import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { main, type Io } from '../src/cli/run';
import pkg from '../package.json';

function fakeIo(files: Record<string, string> = {}, stdin = '') {
  const out: string[] = [];
  const err: string[] = [];
  const written: Record<string, string> = {};
  const io: Io = {
    stdout: (t) => out.push(t),
    stderr: (t) => err.push(t),
    readStdin: async () => stdin,
    readFile: async (p) => {
      if (!(p in files)) throw new Error(`ENOENT: no such file '${p}'`);
      return files[p] as string;
    },
    writeFile: async (p, t) => {
      written[p] = t;
    },
  };
  return { io, out: () => out.join(''), err: () => err.join(''), written };
}

const CV = 'Ana Pérez\nEmail: ana@example.com\n\nExperience\nAcme (2019 – 2024)\n';

describe('cli', () => {
  it('anonymizes a text file to stdout', async () => {
    const t = fakeIo({ 'cv.txt': CV });
    expect(await main(['cv.txt'], t.io)).toBe(0);
    expect(t.out()).toBe('[NAME]\nEmail: [EMAIL]\n\nExperience\nAcme (2019 – 2024)\n');
    expect(t.err()).toMatch(/2 item\(s\) replaced/);
  });

  it('prints findings as JSON', async () => {
    const t = fakeIo({ 'cv.txt': CV });
    await main(['cv.txt', '--json'], t.io);
    const findings = JSON.parse(t.out()) as { type: string }[];
    expect(findings.map((f) => f.type)).toEqual(['name', 'email']);
    expect(t.err()).toBe('');
  });

  it('reads stdin and passes options', async () => {
    const t = fakeIo({}, CV);
    await main(
      [
        '--mode',
        'mask',
        '--types',
        'email',
        '--lang',
        'en,es',
        '--countries',
        'MX',
        '--keep',
        'Acme',
      ],
      t.io,
    );
    expect(t.out()).toBe('Ana Pérez\nEmail: ████\n\nExperience\nAcme (2019 – 2024)\n');
    const t2 = fakeIo({}, CV);
    await main(['-', '--label-lang', 'fr', '--names', 'Acme', '--mask', '#'], t2.io);
    expect(t2.out()).toContain('Email: [E-MAIL]');
    expect(t2.out()).toContain('[NOM] (2019');
  });

  it('writes to a file', async () => {
    const t = fakeIo({ 'cv.txt': CV });
    await main(['cv.txt', '-o', 'out.txt'], t.io);
    expect(t.written['out.txt']).toContain('[EMAIL]');
    expect(t.out()).toBe('');
  });

  it('detects HTML and JSON Resume by extension or content', async () => {
    const html = '<p>Ana Pérez</p><p>ana@example.com</p>';
    const json = JSON.stringify({ basics: { name: 'Ana Pérez', email: 'ana@example.com' } });
    for (const [args, files, stdin, expected] of [
      [['cv.html'], { 'cv.html': html }, '', '<p>[NAME]</p>'],
      [[], {}, html, '<p>[NAME]</p>'],
      [['cv.json'], { 'cv.json': json }, '', '"name": "[NAME]"'],
      [[], {}, json, '"email": "[EMAIL]"'],
      [['--format', 'text'], {}, html, '<p>[EMAIL]</p>'],
    ] as const) {
      const t = fakeIo({ ...files }, stdin);
      expect(await main([...args], t.io)).toBe(0);
      expect(t.out()).toContain(expected);
    }
  });

  it('shows help and version', async () => {
    const t = fakeIo();
    expect(await main(['--help'], t.io)).toBe(0);
    expect(t.out()).toMatch(/Usage: blind-cv/);
    const v = fakeIo();
    expect(await main(['-v'], v.io)).toBe(0);
    expect(v.out()).toBe(`${pkg.version}\n`);
  });

  it('reports errors with an exit code', async () => {
    const unknownFlag = fakeIo();
    expect(await main(['--nope'], unknownFlag.io)).toBe(2);
    expect(unknownFlag.err()).toMatch(/Usage/);
    for (const args of [
      ['missing.txt'],
      ['--format', 'pdf'],
      ['--types', 'shoe-size'],
      ['--countries', 'ZZ'],
    ]) {
      const t = fakeIo({}, CV);
      expect(await main(args, t.io), args.join(' ')).toBe(1);
      expect(t.err()).toMatch(/^blind-cv: /);
    }
  });

  it('runs against a real file with the default io', async () => {
    const file = join(__dirname, 'fixtures', 'es-pe-tabla.txt');
    const original = process.stdout.write.bind(process.stdout);
    const originalErr = process.stderr.write.bind(process.stderr);
    let captured = '';
    process.stdout.write = ((chunk: string) => {
      captured += chunk;
      return true;
    }) as typeof process.stdout.write;
    process.stderr.write = (() => true) as typeof process.stderr.write;
    try {
      expect(await main([file])).toBe(0);
    } finally {
      process.stdout.write = original;
      process.stderr.write = originalErr;
    }
    expect(captured).toContain('Nombre\t[NOMBRE]');
  });
});
