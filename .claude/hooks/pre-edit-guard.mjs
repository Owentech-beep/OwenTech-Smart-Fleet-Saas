// PreToolUse hook for Edit, Write and MultiEdit.
// Blocks (exit 2) writing real .env files, secrets in any file, and non-placeholder values in .env.example.
import { basename } from 'node:path';
import {
  findSecrets,
  isRealEnvFile,
  isEnvTemplate,
  badTemplateLines,
} from '../../tools/guardrails/secrets.mjs';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
let input;
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}

const ti = input.tool_input || {};
const file = ti.file_path || '';
const base = basename(file);
const text = [ti.content, ti.new_string, ...(ti.edits || []).map((e) => e.new_string)]
  .filter(Boolean)
  .join('\n');

const block = (msg) => {
  process.stderr.write(msg + '\n');
  process.exit(2);
};

if (isRealEnvFile(base)) {
  block(
    `Blocked: ${base} holds real configuration and must not be written by Claude. Add the variable with a placeholder to .env.example and set the real value in the host's secret settings or your local .env yourself.`,
  );
}

const found = findSecrets(text);
if (found.length) {
  block(
    `Blocked: the content for ${base} looks like it contains a secret (${found.join(', ')}). Read it from an environment variable instead and put a placeholder in .env.example.`,
  );
}

if (isEnvTemplate(base) && ti.content) {
  const bad = badTemplateLines(ti.content);
  if (bad.length)
    block(
      `Blocked: ${base} must contain placeholders only. Replace the values on ${bad.join(', ')} with something like <your-value> or leave them empty.`,
    );
}

process.exit(0);
