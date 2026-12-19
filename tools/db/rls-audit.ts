// Checks that back the tenant-isolation meta-test (Review 02 §1.3, test 13).
// Takes any query function so it can run inside a test transaction or against a live database.

export type Query = (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;

/** The tenant predicate exactly as Postgres prints it back from a stored policy. */
const TENANT_PREDICATE = 'organisation_id = app.current_org_id()';

/** Tenant tables keyed on something other than organisation_id, with their predicate. */
export const TENANT_ROOTS: Readonly<Record<string, string>> = {
  'public.organisations': 'id = app.current_org_id()',
};

/**
 * The only permissive policies on tenant tables allowed without the tenant predicate (ADR 0005).
 * Each is read-only and must match this exact expression, as Postgres prints it.
 */
export const ALLOWED_SELF_POLICIES: readonly { table: string; policy: string; using: string }[] = [
  { table: 'public.memberships', policy: 'own_memberships', using: '(user_id = app.current_user_id())' },
  {
    table: 'public.organisations',
    policy: 'member_orgs',
    using:
      "(EXISTS ( SELECT 1\n   FROM memberships m\n  WHERE ((m.organisation_id = organisations.id) AND (m.user_id = app.current_user_id()) AND (m.status = 'active'::text))))",
  },
];

function stripOuterParens(expr: string): string {
  let e = expr.trim();
  while (e.startsWith('(') && e.endsWith(')') && closingParen(e, 0) === e.length - 1)
    e = e.slice(1, -1).trim();
  return e;
}

/** Index of the parenthesis closing the one at `open`, skipping quoted strings and identifiers. */
function closingParen(e: string, open: number): number {
  let depth = 0;
  for (let i = open; i < e.length; i++) {
    const ch = e[i];
    if (ch === "'" || ch === '"') {
      i = e.indexOf(ch, i + 1);
      if (i < 0) return -1;
    } else if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) return i;
  }
  return -1;
}

/** Split on AND at the top level only (not inside parentheses or quotes). */
function topLevelConjuncts(expr: string): string[] {
  const e = stripOuterParens(expr);
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < e.length; i++) {
    const ch = e[i];
    if (ch === "'" || ch === '"') {
      const end = e.indexOf(ch, i + 1);
      if (end < 0) return [e];
      i = end;
    } else if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (depth === 0 && e.startsWith(' AND ', i)) {
      parts.push(e.slice(start, i));
      start = i + 5;
      i += 4;
    }
  }
  parts.push(e.slice(start));
  return parts.map(stripOuterParens);
}

/**
 * True only when the expression is the tenant predicate, or an AND of it with other conditions.
 * Containing it is not enough: `... OR true` or a CASE around it would let other tenants in.
 */
export function enforcesTenant(expr: string | null, predicate = TENANT_PREDICATE): boolean {
  return expr !== null && topLevelConjuncts(expr).includes(predicate);
}

export interface RlsProblem {
  table: string;
  problem: string;
}

/**
 * Every table with an `organisation_id` column must have row-level security enabled and forced,
 * at least one policy, and every permissive policy must compare `organisation_id` with the tenant
 * context in both USING and WITH CHECK (see enforcesTenant). A permissive policy without it would be
 * OR-ed with the others and open the table to other tenants.
 */
export async function auditRls(query: Query): Promise<RlsProblem[]> {
  const { rows } = await query(`
    select n.nspname as schema, c.relname as table, c.relrowsecurity as enabled,
           c.relforcerowsecurity as forced,
           coalesce(json_agg(json_build_object(
             'name', p.polname,
             'permissive', p.polpermissive,
             'cmd', p.polcmd,
             'using', pg_get_expr(p.polqual, p.polrelid),
             'check', pg_get_expr(p.polwithcheck, p.polrelid)
           )) filter (where p.oid is not null), '[]') as policies
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    left join pg_policy p on p.polrelid = c.oid
    where c.relkind in ('r', 'p')
      and n.nspname not in ('pg_catalog', 'information_schema')
      and n.nspname not like 'pg\\_toast%'
      and (
        exists (
          select 1 from pg_attribute a
          where a.attrelid = c.oid and a.attname = 'organisation_id' and a.attnum > 0 and not a.attisdropped
        )
        or (n.nspname || '.' || c.relname) = any (array[${Object.keys(TENANT_ROOTS)
          .map((t) => `'${t}'`)
          .join(', ')}]::text[])
      )
    group by n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
    order by 1, 2`);

  const problems: RlsProblem[] = [];
  for (const r of rows) {
    const table = `${String(r.schema)}.${String(r.table)}`;
    const policies = r.policies as {
      name: string;
      permissive: boolean;
      cmd: string;
      using: string | null;
      check: string | null;
    }[];
    if (!r.enabled) problems.push({ table, problem: 'row level security is not enabled' });
    if (!r.forced) problems.push({ table, problem: 'row level security is not forced' });
    if (policies.length === 0) problems.push({ table, problem: 'has no policy' });
    const predicate = TENANT_ROOTS[table] ?? TENANT_PREDICATE;
    for (const p of policies) {
      if (!p.permissive) continue;
      const allowed = ALLOWED_SELF_POLICIES.find((a) => a.table === table && a.policy === p.name);
      if (allowed) {
        if (p.cmd !== 'r' || p.using !== allowed.using || p.check !== null) {
          problems.push({
            table,
            problem: `policy "${p.name}" differs from its allowed read-only form: ${p.using}`,
          });
        }
        continue;
      }
      // Postgres stores USING and WITH CHECK separately. A command that writes rows needs both;
      // for ALL, UPDATE and INSERT an absent WITH CHECK means USING is reused for it.
      if (p.cmd !== 'a' && !enforcesTenant(p.using, predicate)) {
        problems.push({ table, problem: `policy "${p.name}" USING does not check organisation_id` });
      }
      if (p.check !== null && !enforcesTenant(p.check, predicate)) {
        problems.push({ table, problem: `policy "${p.name}" WITH CHECK does not check organisation_id` });
      }
      if (p.cmd === 'a' && p.check === null) {
        problems.push({ table, problem: `policy "${p.name}" has no WITH CHECK` });
      }
    }
  }
  return problems;
}

export interface RoleProblem {
  role: string;
  problem: string;
}

/** The app roles must never bypass RLS: no superuser, no BYPASSRLS, no owned tables, no DDL. */
export async function auditAppRoles(query: Query, roles: readonly string[]): Promise<RoleProblem[]> {
  const list = roles.map((r) => `'${r.replace(/'/g, "''")}'`).join(', ');
  const { rows } = await query(`
    select r.rolname as role, r.rolsuper as superuser, r.rolbypassrls as bypassrls,
           r.rolcreaterole as createrole, r.rolcreatedb as createdb,
           (select count(*) from pg_class c where c.relowner = r.oid
              and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S'))::int as owned,
           has_schema_privilege(r.oid, 'public', 'CREATE') as create_public,
           has_database_privilege(r.oid, current_database(), 'CREATE') as create_schema,
           (select count(*) from pg_auth_members m join pg_roles g on g.oid = m.roleid
              where m.member = r.oid and (g.rolsuper or g.rolbypassrls))::int as risky_memberships
    from pg_roles r where r.rolname in (${list})`);

  const problems: RoleProblem[] = [];
  const found = new Set(rows.map((r) => String(r.role)));
  for (const role of roles) if (!found.has(role)) problems.push({ role, problem: 'does not exist' });
  for (const r of rows) {
    const role = String(r.role);
    if (r.superuser) problems.push({ role, problem: 'is a superuser' });
    if (r.bypassrls) problems.push({ role, problem: 'has BYPASSRLS' });
    if (r.createrole) problems.push({ role, problem: 'can create roles' });
    if (r.createdb) problems.push({ role, problem: 'can create databases' });
    if (Number(r.owned) > 0) problems.push({ role, problem: `owns ${String(r.owned)} relations` });
    if (r.create_public) problems.push({ role, problem: 'can create objects in schema public' });
    if (r.create_schema) problems.push({ role, problem: 'can create schemas' });
    if (Number(r.risky_memberships) > 0) problems.push({ role, problem: 'is a member of a privileged role' });
  }
  return problems;
}
