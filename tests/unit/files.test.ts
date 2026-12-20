// M2 (Q-B): uploaded scans are typed by their bytes, and images lose their metadata.
import { describe, expect, it } from 'vitest';
import {
  MAX_FILE_BYTES,
  cleanFileName,
  prepareUpload,
  sniffFileType,
  stripJpegMetadata,
  stripPngMetadata,
} from '@/domain/files';

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...Buffer.from(p, 'latin1')] : p)));

const seg = (marker: number, payload: string) => {
  const len = payload.length + 2;
  return [0xff, marker, len >> 8, len & 0xff, ...Buffer.from(payload, 'latin1')];
};

// A minimal JPEG layout: SOI, APP0 (JFIF), APP1 (EXIF with a GPS tag), COM, DQT, SOS + data, EOI.
const jpeg = bytes(
  [0xff, 0xd8],
  seg(0xe0, 'JFIF\0\x01\x01'),
  seg(0xe1, 'Exif\0\0GPS -29.87,31.02 SERIAL123'),
  seg(0xfe, 'shot on my phone'),
  seg(0xdb, 'quant-table'),
  seg(0xda, 'scan-header'),
  'compressed-picture-data',
  [0xff, 0xd9],
);

function chunk(type: string, data: string): number[] {
  const len = data.length;
  return [
    len >>> 24,
    (len >> 16) & 0xff,
    (len >> 8) & 0xff,
    len & 0xff,
    ...Buffer.from(type + data, 'latin1'),
    0,
    0,
    0,
    0,
  ];
}
const png = bytes(
  [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  chunk('IHDR', 'header-13-byt'),
  chunk('tEXt', 'Author\0Sipho'),
  chunk('eXIf', 'GPS -29.87'),
  chunk('IDAT', 'pixels'),
  chunk('IEND', ''),
);

const text = (b: Uint8Array) => Buffer.from(b).toString('latin1');

describe('file type', () => {
  it('comes from the bytes', () => {
    expect(sniffFileType(bytes('%PDF-1.7\n'))).toBe('application/pdf');
    expect(sniffFileType(jpeg)).toBe('image/jpeg');
    expect(sniffFileType(png)).toBe('image/png');
    expect(sniffFileType(bytes('<html><script>alert(1)</script>'))).toBeNull();
    expect(sniffFileType(bytes('GIF89a'))).toBeNull();
  });
});

describe('image metadata', () => {
  it('drops EXIF and comments from a JPEG and keeps the picture', () => {
    const out = text(stripJpegMetadata(jpeg));
    expect(out).not.toContain('GPS');
    expect(out).not.toContain('SERIAL123');
    expect(out).not.toContain('shot on my phone');
    expect(out).toContain('JFIF');
    expect(out).toContain('quant-table');
    expect(out).toContain('compressed-picture-data');
    expect(out.endsWith('\xff\xd9')).toBe(true);
  });

  it('drops text and EXIF chunks from a PNG', () => {
    const out = text(stripPngMetadata(png));
    expect(out).not.toContain('Sipho');
    expect(out).not.toContain('GPS');
    expect(out).toContain('IHDR');
    expect(out).toContain('pixels');
    expect(out).toContain('IEND');
  });

  it('refuses broken images', () => {
    expect(() => stripJpegMetadata(jpeg.subarray(0, 20))).toThrow();
    expect(() => stripPngMetadata(png.subarray(0, png.length - 12))).toThrow();
  });
});

describe('prepareUpload', () => {
  it('accepts a PDF as it is', () => {
    const pdf = bytes('%PDF-1.4 licence');
    expect(prepareUpload('C:\\scans\\disc.PDF', pdf)).toEqual({
      ok: true,
      bytes: pdf,
      contentType: 'application/pdf',
      fileName: 'disc.pdf',
    });
  });

  it('cleans a JPEG and names it by its real type', () => {
    const r = prepareUpload('photo.png', jpeg);
    expect(r).toMatchObject({ ok: true, contentType: 'image/jpeg', fileName: 'photo.jpg' });
    expect(r.ok && text(r.bytes)).not.toContain('GPS');
  });

  it('rejects empty, oversize, unknown and unreadable files', () => {
    expect(prepareUpload('a.pdf', new Uint8Array())).toEqual({ ok: false, error: 'The file is empty.' });
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    big.set(bytes('%PDF-'));
    expect(prepareUpload('a.pdf', big)).toMatchObject({ ok: false, error: /10 MB/ });
    expect(prepareUpload('a.pdf', bytes('<svg onload=alert(1)>'))).toMatchObject({
      ok: false,
      error: /PDF, JPEG or PNG/,
    });
    expect(prepareUpload('a.jpg', jpeg.subarray(0, 20))).toMatchObject({
      ok: false,
      error: /couldn’t be read/,
    });
  });

  it('makes safe file names', () => {
    expect(cleanFileName('../../etc/passwd', 'application/pdf')).toBe('passwd.pdf');
    expect(cleanFileName('a"b<c>\u0007.jpeg', 'image/jpeg')).toBe('abc.jpg');
    expect(cleanFileName('', 'image/png')).toBe('document.png');
    expect(cleanFileName('x'.repeat(300), 'application/pdf')).toHaveLength(114);
  });
});
