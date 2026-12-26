/** A short name for a text or for bytes. It tells them apart and keeps no secrets. */
export function digest(data: string | Uint8Array = '') {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const byte of typeof data === 'string' ? new TextEncoder().encode(data) : data) {
    a = Math.imul(a ^ byte, 2654435761);
    b = Math.imul(b ^ byte, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
