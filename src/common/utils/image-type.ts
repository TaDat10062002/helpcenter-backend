export type ImageExtension = 'png' | 'jpg';

// Content is checked by magic bytes, not by the client-supplied MIME type.
export function detectImageExtension(buffer: Buffer): ImageExtension | null {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
  )
    return 'png';
  if (
    buffer.length >= 3 &&
    buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))
  )
    return 'jpg';
  return null;
}
