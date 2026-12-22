#!/usr/bin/env node
/**
 * Release gate. Exits non-zero (do not publish) when:
 *   - a Must requirement in e2e/requirements.json has no @REQ-nnn tagged test,
 *   - the unit/component suite fails,
 *   - any @must Playwright test fails.
 * @should Playwright tests run too, but their failures only print a warning.
 *
 * Expects a production build in dist/ (npm run build). Extra arguments are
 * passed to Playwright, e.g. `npm run release:gate -- --project=chromium`.
 * Wallet load time is gated separately by `npm run lhci`.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { releaseDecision, taggedRequirements, uncoveredMust } from './release-gate-lib.mjs';

const root = process.cwd();
const { requirements } = JSON.parse(readFileSync(join(root, 'e2e/requirements.json'), 'utf8'));

function testFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (name === 'node_modules') return [];
    if (statSync(full).isDirectory()) return testFiles(full);
    return /\.(spec|test)\.(ts|tsx|mjs)$/.test(name) ? [full] : [];
  });
}

const texts = [...testFiles(join(root, 'e2e')), ...testFiles(join(root, 'src')), ...testFiles(join(root, 'scripts'))].map((f) =>
  readFileSync(f, 'utf8'),
);
const uncovered = uncoveredMust(requirements, taggedRequirements(texts));

const run = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' }).status !== 0;
const extra = process.argv.slice(2);

console.log('\n▶ Unit and component tests');
const unitFailed = run('npx', ['vitest', 'run']);
console.log('\n▶ @must acceptance tests (blocking)');
const mustFailed = run('npx', ['playwright', 'test', '--grep', '@must', ...extra]);
console.log('\n▶ @should acceptance tests (non-blocking)');
const shouldFailed = run('npx', ['playwright', 'test', '--grep', '@should', ...extra]);

const decision = releaseDecision({ mustFailed, unitFailed, uncovered, shouldFailed });
for (const warning of decision.warnings) console.warn(`⚠ ${warning}`);
if (decision.release) {
  console.log('\n✔ Release gate passed: every Must requirement is covered and passing.');
} else {
  for (const reason of decision.reasons) console.error(`✘ ${reason}`);
  console.error('\n✘ Release gate failed: do not publish this release candidate.');
  process.exit(1);
}
