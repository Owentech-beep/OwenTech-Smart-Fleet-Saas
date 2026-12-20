// Shared shape of what a server action returns to its form, and how errors become messages.
import { AppError, ValidationError } from '@/server/errors';

export interface ActionState {
  error?: string;
  /** The action needs a fresh authenticator code; the form shows a code field and resubmits. */
  stepUp?: boolean;
  notice?: string;
  /** Echoed field values, so a failed submit doesn't wipe what was typed (never passwords). */
  values?: Record<string, string>;
  /** A message per field, shown next to it. */
  fieldErrors?: Record<string, string>;
  /** Saved, but worth a second look (an unusual VIN, a missing check digit). */
  warnings?: string[];
}

export const SESSION_ENDED = 'Your session has ended. Sign in again.';

export function failure(e: unknown, values?: Record<string, string>): ActionState {
  if (e instanceof AppError) {
    const fieldErrors =
      e instanceof ValidationError && Object.keys(e.fields).length ? { ...e.fields } : undefined;
    return { error: e.message, stepUp: e.code === 'step_up_required' || undefined, values, fieldErrors };
  }
  // Unexpected: log for us, show nothing internal to the user.
  console.error(JSON.stringify({ level: 'error', msg: 'action failed', err: String(e) }));
  return { error: 'Something went wrong on our side. Try again in a moment.', values };
}

export function field(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v : '';
}

/** Every string field of a form, for echoing back after a failed submit. Files and codes excluded. */
export function formValues(
  fd: FormData,
  exclude: readonly string[] = ['stepUpCode'],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== 'string' || k.startsWith('$') || exclude.includes(k)) continue;
    out[k] = k in out ? `${out[k]},${v}` : v;
  }
  return out;
}
