export interface DetectedFile {
  mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
}

export function detectFileType(buf: Buffer): DetectedFile | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png' };
  }
  if (buf.subarray(0, 4).toString('ascii') === '%PDF') return { mime: 'application/pdf' };
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp' };
  }
  return null;
}
export interface DetectedMedia {
  kind: 'image' | 'video';
  mime: string;
}

// MP4 / MOV files start with a "ftyp" box naming their brand.
const VIDEO_BRANDS = ['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V ', 'qt  ', 'MSNV'];

export function detectMedia(buf: Buffer): DetectedMedia | null {
  const image = detectFileType(buf);
  if (image && image.mime !== 'application/pdf') return { kind: 'image', mime: image.mime };

  if (buf.length >= 12) {
    if (buf.subarray(4, 8).toString('ascii') === 'ftyp' && VIDEO_BRANDS.includes(buf.subarray(8, 12).toString('ascii'))) {
      return { kind: 'video', mime: 'video/mp4' };
    }
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      return { kind: 'video', mime: 'video/webm' };
    }
  }
  return null;
}