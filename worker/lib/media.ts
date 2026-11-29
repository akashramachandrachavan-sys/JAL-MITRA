import { TICKET_PATTERN } from '../../shared/types';

export type ImageKind = { ext: 'jpg' | 'png' | 'webp'; mime: string };

/** Identify an upload by its magic bytes. The client-supplied MIME type is never trusted. */
export function sniffImage(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((b, i) => bytes[i] === b)) return { ext: 'png', mime: 'image/png' };
  const ascii = (from: number, text: string) => text.split('').every((ch, i) => bytes[from + i] === ch.charCodeAt(0));
  if (bytes.length >= 12 && ascii(0, 'RIFF') && ascii(8, 'WEBP')) return { ext: 'webp', mime: 'image/webp' };
  return null;
}

export const MEDIA_KEY_PATTERN = /^(reports|resolutions)\/[0-9a-f]{32}\.(jpg|png|webp)$/;
export const MEDIA_MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export function normaliseTicket(value: string): string | null {
  const ticket = value.trim().toUpperCase();
  return TICKET_PATTERN.test(ticket) ? ticket : null;
}
