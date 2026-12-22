// Checks the production build in dist/: the CSP forbids outbound connections,
// console and debugger calls are stripped, and all routes ship in one JS bundle.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const failures = [];

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1];
if (!csp) failures.push('index.html has no Content-Security-Policy meta tag');
else if (!csp.includes("connect-src 'none'")) failures.push("CSP does not set connect-src 'none'");

const js = readdirSync(join(dist, 'assets')).filter((name) => name.endsWith('.js'));
if (js.length !== 1) failures.push(`expected one JS bundle, found ${js.length}: ${js.join(', ')}`);
for (const name of js) {
  const code = readFileSync(join(dist, 'assets', name), 'utf8');
  if (/\bconsole\.[a-z]+\(/.test(code)) failures.push(`${name} contains console calls`);
  if (/\bdebugger\b/.test(code)) failures.push(`${name} contains a debugger statement`);
}

if (failures.length > 0) {
  process.stderr.write(`Build check failed:\n- ${failures.join('\n- ')}\n`);
  process.exit(1);
}
process.stdout.write('Build check passed: CSP present, no console/debugger, one JS bundle.\n');
