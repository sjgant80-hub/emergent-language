// bytes.mjs — the honest transport measure. We count the real UTF-8 bytes that would
// cross the channel, never glyph counts or integer sizes. A konomigami glyph is 3 UTF-8
// bytes; an English letter is 1. Measuring real bytes is the un-gameable comparison.
// Pure. No I/O.

/** UTF-8 byte length of a string (TextEncoder is deterministic and spec-pinned). */
export function utf8Bytes(s) {
  if (typeof s !== 'string') return 0;
  return new TextEncoder().encode(s).length;
}

/** Compression ratio = English bytes / code bytes. >1 means the code is smaller.
 *  Guards against division by zero: an empty code yields ratio 0 (never Infinity). */
export function ratio(englishBytes, codeBytes) {
  if (!(codeBytes > 0)) return 0;
  return englishBytes / codeBytes;
}
