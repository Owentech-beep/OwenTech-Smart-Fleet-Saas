// Registrations, VINs, driver codes and phone numbers: how they're typed, matched and shown.
// Returns plain messages for people; callers turn them into ValidationErrors.

/** Registration as matched for uniqueness and search: upper case, letters and digits only. */
export function registrationKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Registrations are kept as entered (provincial formats vary: `ND 123-456`, `CA 123456`,
 * `BC 12 DE GP`, personalised plates). Returns the tidied value, or a message.
 */
export function checkRegistration(raw: string): { value: string; key: string } | { error: string } {
  const value = raw.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!value) return { error: 'Enter the registration number.' };
  if (!/^[A-Z0-9 \-]+$/.test(value))
    return { error: 'A registration can only have letters, digits, spaces and hyphens.' };
  const key = registrationKey(value);
  if (key.length < 2 || key.length > 20) return { error: 'A registration has 2 to 20 letters and digits.' };
  return { value, key };
}

/** A VIN is 17 characters without I, O or Q. Older and imported vehicles can differ, so it only warns. */
export function vinWarning(raw: string): string | null {
  const v = raw.trim().toUpperCase();
  if (!v) return null;
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(v))
    return 'A VIN is usually 17 letters and digits, without I, O or Q. Saved as entered.';
  return null;
}

/** Driver codes: upper case letters, digits and hyphens, up to 20, starting with a letter or digit. */
export function checkDriverCode(raw: string): { value: string } | { error: string } {
  const value = raw.trim().toUpperCase();
  if (!value) return { error: 'Enter a driver code (for example D014).' };
  if (!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(value))
    return { error: 'A driver code has up to 20 letters, digits and hyphens (for example D014).' };
  return { value };
}

/**
 * Normalise a phone number to E.164. South African numbers may be typed `082 123 4567`,
 * `+27 82 123 4567` or `27821234567`; other countries need the leading `+` or `00`.
 */
export function normalisePhone(raw: string): { value: string } | { error: string } {
  const compact = raw.trim().replace(/[\s\-().]/g, '');
  const message = {
    error:
      'Enter a 10-digit South African number (0XX XXX XXXX), or an international number starting with +.',
  };
  if (!compact) return message;
  let e164: string;
  if (/^\+\d+$/.test(compact)) e164 = compact;
  else if (/^00\d+$/.test(compact)) e164 = `+${compact.slice(2)}`;
  else if (/^0\d{9}$/.test(compact)) e164 = `+27${compact.slice(1)}`;
  else if (/^27\d{9}$/.test(compact)) e164 = `+${compact}`;
  else return message;
  if (!/^\+[1-9]\d{7,14}$/.test(e164)) return message;
  if (e164.startsWith('+27') && e164.length !== 12) return message;
  if (e164.startsWith('+270')) return message;
  return { value: e164 };
}

/** `+27821234567` → `+27 82 123 4567`; other countries as stored. */
/** South African numbers as people here read them (082 123 4567); others stay international. */
export function formatPhone(e164: string): string {
  const m = /^\+27(\d{2})(\d{3})(\d{4})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}

/** Lower-cased email with a basic shape check, or a message. */
export function checkEmail(raw: string): { value: string } | { error: string } {
  const value = raw.trim().toLowerCase();
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    return { error: 'Enter an email address like name@company.co.za.' };
  return { value };
}
