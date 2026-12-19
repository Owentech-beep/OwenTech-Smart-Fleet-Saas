// PostToolUse hook for Edit, Write and MultiEdit.
// 1. Formats the edited file with Prettier when the project has it installed (fast, single file).
// 2. Adds a reminder to Claude's context when a sensitive area changed, so it runs the right review.
// Never blocks: it only informs.
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { spawnSync } from 'node:child_process';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
let input;
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const file = input.tool_input?.file_path;
if (!file) process.exit(0);
const rel = relative(root, file).replace(/\\/g, '/');
if (rel.startsWith('..')) process.exit(0);

// 1. Format
const prettier = join(
  root,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'prettier.cmd' : 'prettier',
);
if (existsSync(prettier) && /\.(ts|tsx|js|mjs|cjs|jsx|json|css|md|sql|ya?ml)$/.test(file)) {
  spawnSync(prettier, ['--write', '--log-level', 'silent', file], {
    cwd: root,
    timeout: 15000,
    shell: process.platform === 'win32',
  });
}

// 2. Flag sensitive areas
const AREAS = [
  [
    /(^|\/)(db\/)?migrations?\//i,
    'a database migration',
    'Check it adds organisation_id, composite FKs and forced RLS policies for any new tenant table, and that a test covers it. Only one agent writes migrations at a time.',
  ],
  [
    /(^|\/)db\/policies\/|rls|row-level/i,
    'row-level security policies',
    'Run the tenant-isolation suite and /review-tenant-security before finishing.',
  ],
  [
    /(^|\/)src\/server\/(auth|data)\/|tenant|permission|withTenant/i,
    'authentication, tenant scoping or permissions',
    'Run /review-tenant-security on this change and the isolation tests before finishing.',
  ],
  [
    /(^|\/)src\/server\/billing\/|plan[-_]?catalog|entitlement|subscription|invoice|pricing/i,
    'billing, pricing or entitlements',
    'Prices and limits must come from versioned plan data. Run /test-billing before finishing and tell Owen if any price or limit changed.',
  ],
  [
    /webhook/i,
    'a webhook handler',
    'Confirm signature verification, raw event storage, dedupe by event ID and re-fetch before acting. Run /review-integration.',
  ],
  [
    /(^|\/)src\/server\/ai\/|meter|credit[-_]?ledger|model[-_]?price/i,
    'AI metering or model routing',
    'Check against the ai-cost-routing skill and run /review-ai-costs; the Review 03 worked examples must still pass.',
  ],
];
const hits = AREAS.filter(([re]) => re.test(rel));
const notes = hits.map(([, what, todo]) => `You edited ${what} (${rel}). ${todo}`);

if (/(^|\/)(seed|seeds|fixtures|demo|sample)[^/]*\/|seed\.(ts|js|sql)$/i.test(rel) && existsSync(file)) {
  const body = readFileSync(file, 'utf8');
  if (!/is_?sample|isSample|SAMPLE/.test(body))
    notes.push(
      `${basename(file)} looks like demo or seed data but has no sample marker. Demo rows must set is_sample = true so screens show the sample banner.`,
    );
}

if (notes.length) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: 'SmartFleet guardrail: ' + notes.join(' '),
      },
    }),
  );
}
process.exit(0);
