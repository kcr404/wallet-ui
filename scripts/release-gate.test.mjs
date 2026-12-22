import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { releaseDecision, taggedRequirements, uncoveredMust } from './release-gate-lib.mjs';

const ok = { mustFailed: false, unitFailed: false, uncovered: [], shouldFailed: false };

describe('release gate @must @REQ-013', () => {
  it('a candidate with a failing Must requirement is not released', () => {
    const decision = releaseDecision({ ...ok, mustFailed: true });
    expect(decision.release).toBe(false);
    expect(decision.reasons).toEqual(['at least one @must acceptance test failed']);
  });

  it('a Must requirement with no tagged test blocks release', () => {
    const decision = releaseDecision({ ...ok, uncovered: ['REQ-054'] });
    expect(decision.release).toBe(false);
    expect(decision.reasons[0]).toContain('REQ-054');
  });

  it('failing unit tests block release', () => {
    expect(releaseDecision({ ...ok, unitFailed: true }).release).toBe(false);
  });

  it('a candidate with a failing or unimplemented Should requirement may still be released', () => {
    const decision = releaseDecision({ ...ok, shouldFailed: true });
    expect(decision.release).toBe(true);
    expect(decision.warnings).toHaveLength(1);
    // Should requirements are never counted as uncovered.
    expect(uncoveredMust({ 'REQ-002': { priority: 'should' } }, new Set())).toEqual([]);
  });

  it('finds REQ tags and reports uncovered Must ids', () => {
    const tagged = taggedRequirements(["test('x @must @REQ-901 @REQ-902', ...)", 'no tags here']);
    expect([...tagged].sort()).toEqual(['REQ-901', 'REQ-902']);
    expect(
      uncoveredMust({ 'REQ-901': { priority: 'must' }, 'REQ-903': { priority: 'must' }, 'REQ-004': { priority: 'should' } }, tagged),
    ).toEqual(['REQ-903']);
  });

  it('every Must requirement in e2e/requirements.json has a tagged test in this repository', () => {
    const files = (dir) =>
      readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) return files(full);
        return /\.(spec|test)\.(ts|tsx|mjs)$/.test(name) && full !== import.meta.filename ? [full] : [];
      });
    const root = process.cwd();
    const texts = [...files(join(root, 'e2e')), ...files(join(root, 'src'))].map((f) => readFileSync(f, 'utf8'));
    const { requirements } = JSON.parse(readFileSync(join(root, 'e2e/requirements.json'), 'utf8'));
    const uncovered = uncoveredMust(requirements, taggedRequirements(texts));
    // REQ-013 is covered by this file; REQ-055 by Lighthouse CI plus a tagged budget test.
    expect(uncovered.filter((id) => id !== 'REQ-013')).toEqual([]);
  });
});
