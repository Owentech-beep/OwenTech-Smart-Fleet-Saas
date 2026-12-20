// Errors the data layer raises on purpose. Pages and actions turn them into HTTP status codes
// and plain messages; anything else is an unexpected 500 and its details are never shown.

export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The caller lacks a permission. 403. */
export class ForbiddenError extends AppError {
  constructor(readonly permission: string) {
    super(`You don't have permission to do this (${permission}).`, 403, 'forbidden');
  }
}

/** Missing, or belongs to another organisation: both look the same to the caller. 404. */
export class NotFoundError extends AppError {
  constructor(what = 'record') {
    super(`That ${what} doesn't exist.`, 404, 'not_found');
  }
}

/** A sensitive action needs a fresh authenticator code. */
export class StepUpRequiredError extends AppError {
  constructor() {
    super('Confirm it’s you with your authenticator code first.', 401, 'step_up_required');
  }
}

/** The request conflicts with current state (last owner, already a member, used link). 409. */
export class ConflictError extends AppError {
  constructor(message: string, code = 'conflict') {
    super(message, 409, code);
  }
}

/** Input that fails validation, with a message fit to show the user, and one per field if known. 400. */
export class ValidationError extends AppError {
  constructor(
    message: string,
    readonly fields: Readonly<Record<string, string>> = {},
  ) {
    super(message, 400, 'invalid');
  }

  /** From field-by-field checks: the summary says how many fields need attention. */
  static fromFields(fields: Readonly<Record<string, string>>): ValidationError {
    const n = Object.keys(fields).length;
    const first = Object.values(fields)[0] ?? 'Check the form.';
    return new ValidationError(n === 1 ? first : `${n} fields need attention. ${first}`, fields);
  }
}
