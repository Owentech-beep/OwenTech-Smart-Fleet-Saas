// Checks for uploaded document scans (M2, Q-B): the type comes from the bytes, not the browser's
// claim; images lose their metadata (EXIF location, camera serial, XMP, text chunks) before they
// are stored. Pure functions on bytes, so they run the same in tests and on the server.

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_FILE_TYPES = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPEG photo',
  'image/png': 'PNG image',
} as const;
export type AllowedFileType = keyof typeof ALLOWED_FILE_TYPES;

const startsWith = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);

/** The real type of the file, or null if it isn't a PDF, JPEG or PNG. */
export function sniffFileType(bytes: Uint8Array): AllowedFileType | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'; // %PDF-
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  return null;
}

export class UnreadableFileError extends Error {}

// JPEG segments that carry metadata rather than the picture: APP1 (EXIF, XMP), APP12, APP13
// (Photoshop IPTC), APP14 is kept (colour transform), APP2 is kept (ICC colour profile), COM.
const JPEG_DROP = new Set([0xe1, 0xec, 0xed, 0xfe]);

/** The same JPEG without its metadata segments. The compressed picture is copied unchanged. */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  if (!startsWith(bytes, [0xff, 0xd8])) throw new UnreadableFileError('Not a JPEG.');
  const out: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) throw new UnreadableFileError('Broken JPEG segment.');
    // Fill bytes: any number of 0xFF before a marker.
    let m = i + 1;
    while (bytes[m] === 0xff) m++;
    const marker = bytes[m];
    if (marker === undefined) throw new UnreadableFileError('JPEG ends early.');
    if (marker === 0xd9) {
      out.push(bytes.subarray(m - 1, m + 1));
      i = m + 1;
      break;
    }
    if (m + 2 >= bytes.length) throw new UnreadableFileError('JPEG ends early.');
    const length = (bytes[m + 1]! << 8) | bytes[m + 2]!;
    if (length < 2) throw new UnreadableFileError('Broken JPEG segment length.');
    const end = m + 1 + length;
    if (end > bytes.length) throw new UnreadableFileError('JPEG ends early.');
    if (marker === 0xda) {
      // Start of scan: the picture data follows to the end. Copy the rest as it is.
      out.push(bytes.subarray(m - 1));
      i = bytes.length;
      break;
    }
    if (!JPEG_DROP.has(marker)) out.push(bytes.subarray(m - 1, end));
    i = end;
  }
  return concat(out);
}

// PNG chunks that carry text and metadata, not the picture.
const PNG_DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

/** The same PNG without text, EXIF and time chunks. */
export function stripPngMetadata(bytes: Uint8Array): Uint8Array {
  if (sniffFileType(bytes) !== 'image/png') throw new UnreadableFileError('Not a PNG.');
  const out: Uint8Array[] = [bytes.subarray(0, 8)];
  let i = 8;
  let ended = false;
  while (i + 12 <= bytes.length) {
    const length = ((bytes[i]! << 24) | (bytes[i + 1]! << 16) | (bytes[i + 2]! << 8) | bytes[i + 3]!) >>> 0;
    const type = String.fromCharCode(bytes[i + 4]!, bytes[i + 5]!, bytes[i + 6]!, bytes[i + 7]!);
    const end = i + 12 + length;
    if (end > bytes.length) throw new UnreadableFileError('PNG ends early.');
    if (!PNG_DROP.has(type)) out.push(bytes.subarray(i, end));
    i = end;
    if (type === 'IEND') {
      ended = true;
      break;
    }
  }
  if (!ended) throw new UnreadableFileError('PNG has no end.');
  return concat(out);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** A safe display name: no folders, no control characters, at most 120 characters. */
export function cleanFileName(name: string, type: AllowedFileType): string {
  const base = (name.split(/[\\/]/).pop() ?? '')
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '')
    .trim();
  const ext = type === 'application/pdf' ? '.pdf' : type === 'image/png' ? '.png' : '.jpg';
  const stem = base.replace(/\.[A-Za-z0-9]{1,5}$/, '').slice(0, 110) || 'document';
  return `${stem}${ext}`;
}

export type PreparedFile =
  | { ok: true; bytes: Uint8Array; contentType: AllowedFileType; fileName: string }
  | { ok: false; error: string };

/** Everything a scan goes through before it is stored. */
export function prepareUpload(name: string, bytes: Uint8Array): PreparedFile {
  if (bytes.length === 0) return { ok: false, error: 'The file is empty.' };
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: 'The file is larger than 10 MB.' };
  const type = sniffFileType(bytes);
  if (!type) return { ok: false, error: 'Upload a PDF, JPEG or PNG file.' };
  try {
    const clean =
      type === 'image/jpeg'
        ? stripJpegMetadata(bytes)
        : type === 'image/png'
          ? stripPngMetadata(bytes)
          : bytes;
    return { ok: true, bytes: clean, contentType: type, fileName: cleanFileName(name, type) };
  } catch (e) {
    if (e instanceof UnreadableFileError)
      return { ok: false, error: 'This file couldn’t be read. Save it again and retry.' };
    throw e;
  }
}
