// Shared shape of what a server action returns to its form, and how errors become messages.
import { AppError } from '@/server/errors';

export interface ActionState {
  error?: string;
  /** The action needs a fresh authenticator code; the form shows a code field and resubmits. */
  stepUp?: boolean;
  notice?: string;
  /** Echoed field values, so a failed submit doesn't wipe what was typed (never passwords). */
  values?: Record<string, string>;
}

export const SESSION_ENDED = 'Your session has ended. Sign in again.';

export function failure(e: unknown, values?: Record<string, string>): ActionState {
  if (e instanceof AppError) {
    return { error: e.message, stepUp: e.code === 'step_up_required' || undefined, values };
  }
  // Unexpected: log for us, show nothing internal to the user.
  console.error(JSON.stringify({ level: 'error', msg: 'action failed', err: String(e) }));
  return { error: 'Something went wrong on our side. Try again in a moment.', values };
}

export function field(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v : '';
}
