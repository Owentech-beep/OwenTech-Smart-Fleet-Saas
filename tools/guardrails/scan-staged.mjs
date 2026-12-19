// Git pre-commit check: refuses commits that stage real .env files, secrets,
// or .env.example files with real-looking values. With --all (CI) it scans every tracked file.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { findSecrets, isRealEnvFile, isEnvTemplate, badTemplateLines } from './secrets.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const all = process.argv.includes('--all');
const files = (
  all
    ? git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    : git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
)
  .split('\0')
  .filter(Boolean);

const problems = [];
for (const f of files) {
  const base = basename(f);
  if (isRealEnvFile(base)) {
    problems.push(`${f}: real env files must never be committed`);
    continue;
  }
  if (/\.(png|jpe?g|gif|webp|pdf|zip|ico|woff2?)$/i.test(f)) continue;
  let text;
  try {
    text = all ? readFileSync(f, 'utf8') : git('show', `:${f}`);
  } catch {
    continue;
  }
  const found = findSecrets(text);
  if (found.length) problems.push(`${f}: looks like it contains ${found.join(', ')}`);
  if (isEnvTemplate(base)) {
    const bad = badTemplateLines(text);
    if (bad.length) problems.push(`${f}: placeholders only, fix ${bad.join(', ')}`);
  }
}

if (problems.length) {
  console.error(
    `${all ? 'Secret scan failed' : 'Commit blocked by SmartFleet secret scan'}:\n  ` +
      problems.join('\n  ') +
      '\nMove secrets to environment variables. If this is a false positive, adjust tools/guardrails/secrets.mjs in its own reviewed commit.',
  );
  process.exit(1);
}
