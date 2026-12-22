/**
 * Source-level guards, in addition to the ESLint bans: no screen or component
 * touches browser storage, and no user text is rendered as HTML.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = join(process.cwd(), 'src');
const ADAPTER = ['repository', 'localStorageRepository.ts'].join(sep);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === 'test' ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

const files = sourceFiles(SRC).map((path) => ({
  path: relative(SRC, path),
  // Comments may mention storage; only code counts.
  text: readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, ''),
}));

describe('codebase rules @must @REQ-058 @REQ-048', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it('only the localStorage adapter references browser storage', () => {
    const offenders = files
      .filter((f) => f.path !== ADAPTER)
      .filter((f) => /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/.test(f.text))
      .map((f) => f.path);
    expect(offenders).toEqual([]);
  });

  it('never uses dangerouslySetInnerHTML, innerHTML or outerHTML', () => {
    const offenders = files
      .filter((f) => /dangerouslySetInnerHTML|\.innerHTML|\.outerHTML|insertAdjacentHTML/.test(f.text))
      .map((f) => f.path);
    expect(offenders).toEqual([]);
  });

  it('has no console calls', () => {
    const offenders = files.filter((f) => /\bconsole\./.test(f.text)).map((f) => f.path);
    expect(offenders).toEqual([]);
  });
});
