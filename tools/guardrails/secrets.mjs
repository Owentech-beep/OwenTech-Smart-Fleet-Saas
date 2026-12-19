// Shared secret and env-file rules for the Claude hooks and the git pre-commit hook.
// Keep patterns specific: a noisy guard gets ignored.

export const SECRET_PATTERNS = [
  ['Anthropic API key', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['AWS access key ID', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['Private key block', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['Payment provider secret key (Paystack/Stripe style)', /\bsk_(?:live|test)_[0-9A-Za-z]{20,}/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['Render API key', /\brnd_[A-Za-z0-9]{20,}\b/],
  [
    'Database URL with a password for a non-local host',
    /postgres(?:ql)?:\/\/[^:\s/]+:[^@\s]{6,}@(?!localhost|127\.0\.0\.1|\[::1\]|host\.docker\.internal)[^\s'"]+/,
  ],
];

export function findSecrets(text) {
  if (!text) return [];
  return SECRET_PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);
}

const ENV_BASENAME = /^\.env(\..+)?$/;
const ENV_TEMPLATE = /\.(example|sample|template)$/;

export const isRealEnvFile = (base) => ENV_BASENAME.test(base) && !ENV_TEMPLATE.test(base);
export const isEnvTemplate = (base) => ENV_BASENAME.test(base) && ENV_TEMPLATE.test(base);

// Values allowed in .env.example: empty, obvious placeholders, or local-only defaults.
const PLACEHOLDER =
  /^(|<[^>]*>|changeme|change-me|replace-me|your[-_].*|example.*|placeholder.*|x{3,}|\*{3,}|true|false|\d{1,6}|development|test|staging|production|Africa\/Johannesburg|ZAR|en-ZA|https?:\/\/localhost(:\d+)?(\/.*)?|postgres(ql)?:\/\/[^:]+:[^@]+@(localhost|127\.0\.0\.1)(:\d+)?\/.*)$/i;

export function badTemplateLines(text) {
  const bad = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) return;
    const value = m[2].trim().replace(/^['"]|['"]$/g, '');
    if (!PLACEHOLDER.test(value)) bad.push(`line ${i + 1} (${m[1]})`);
  });
  return bad;
}
