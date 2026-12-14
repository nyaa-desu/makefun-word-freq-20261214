// Fastest Top-10 Word Frequency Sprint in Node.
// Reads the only .in file in the input dir, counts lowercase a-z words,
// writes the top 10 as "<word> <count>" lines to the matching .out file.
// Order: count descending, then word lexicographically ascending.
//
// Short words (<= 10 letters) are encoded as exact base-27 integers,
// left-aligned in a 10-digit field (digits 1..26, padding 0). Numeric
// order of the code equals lexicographic order of the word, and codes
// stay below 27^10 < 2^53, so they are exact integer keys with no
// string allocation per token. They are counted in a custom
// open-addressing hash table (Float64Array keys, Int32Array counts,
// linear probing, doubling at 70% load), which benchmarked ~2x faster
// than a Map on the practice case. Longer words go in a string Map.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// POW27[i] = 27^i, used to left-align a short word's code.
const POW27 = [1];
for (let i = 1; i <= 10; i++) POW27.push(POW27[i - 1] * 27);

function decodeShort(code) {
  // Extract the 10 base-27 digits from most significant; stop at padding.
  let word = '';
  for (let place = 9; place >= 0; place--) {
    const digit = Math.floor(code / POW27[place]);
    if (digit === 0) break;
    word += String.fromCharCode(96 + digit);
    code -= digit * POW27[place];
  }
  return word;
}

function hashOf(key, mask) {
  // Mix both 32-bit halves of the code; collisions only cost probes,
  // keys are always compared in full.
  return (Math.imul(key | 0, 2654435761) ^
    Math.imul((key / 4294967296) | 0, 2246822519)) & mask;
}

function countWords(buf) {
  const n = buf.length;
  let cap = 1024;
  while (cap < n / 12) cap <<= 1;
  let keys = new Float64Array(cap); // 0 = empty slot (real codes are > 0)
  let counts = new Int32Array(cap);
  let mask = cap - 1;
  let used = 0;
  const longCounts = new Map(); // word -> count, words of > 10 letters
  let code = 0; // base-27 code of the current word's first <=10 letters
  let len = 0; // length of the current word
  let start = 0; // byte offset where the current word started

  for (let i = 0; i <= n; i++) {
    const b = i < n ? buf[i] : 32; // sentinel separator flushes last word
    if (b >= 97 && b <= 122) {
      if (len === 0) start = i;
      if (len < 10) code = code * 27 + (b - 96);
      len++;
    } else if (len > 0) {
      if (len <= 10) {
        const key = code * POW27[10 - len];
        let h = hashOf(key, mask);
        while (true) {
          const k = keys[h];
          if (k === key) { counts[h]++; break; }
          if (k === 0) {
            keys[h] = key;
            counts[h] = 1;
            if (++used * 10 > cap * 7) {
              const oldKeys = keys, oldCounts = counts;
              cap <<= 1;
              mask = cap - 1;
              keys = new Float64Array(cap);
              counts = new Int32Array(cap);
              for (let j = 0; j < oldKeys.length; j++) {
                const ok = oldKeys[j];
                if (ok === 0) continue;
                let hh = hashOf(ok, mask);
                while (keys[hh] !== 0) hh = (hh + 1) & mask;
                keys[hh] = ok;
                counts[hh] = oldCounts[j];
              }
            }
            break;
          }
          h = (h + 1) & mask;
        }
      } else {
        const word = buf.toString('latin1', start, i);
        longCounts.set(word, (longCounts.get(word) ?? 0) + 1);
      }
      code = 0;
      len = 0;
    }
  }
  return { keys, counts, longCounts };
}

// A candidate is { count, code } for a short word (code order == word
// order) or { count, word } for a long word.
function wordLess(a, b) {
  if (a.code !== undefined && b.code !== undefined) return a.code < b.code;
  const aw = a.word ?? decodeShort(a.code);
  const bw = b.word ?? decodeShort(b.code);
  return aw < bw;
}

function comesBefore(a, b) {
  return a.count !== b.count ? a.count > b.count : wordLess(a, b);
}

function topTen(keys, counts, longCounts) {
  const best = []; // kept sorted best-first, at most 10 entries
  const consider = (cand) => {
    if (best.length === 10 && !comesBefore(cand, best[9])) return;
    let pos = best.length;
    while (pos > 0 && comesBefore(cand, best[pos - 1])) pos--;
    best.splice(pos, 0, cand);
    if (best.length > 10) best.pop();
  };
  for (let i = 0; i < keys.length; i++) {
    const count = counts[i];
    if (count === 0) continue;
    if (best.length === 10) {
      // Cheap reject without allocating a candidate.
      const worst = best[9];
      if (count < worst.count) continue;
      if (count === worst.count && worst.code !== undefined && keys[i] > worst.code) continue;
    }
    consider({ count, code: keys[i] });
  }
  for (const [word, count] of longCounts) consider({ count, word });
  return best;
}

function main() {
  const inName = readdirSync(INPUT_DIR).find((name) => name.endsWith('.in'));
  const buf = readFileSync(join(INPUT_DIR, inName));
  const { keys, counts, longCounts } = countWords(buf);
  const lines = topTen(keys, counts, longCounts).map((cand) => {
    const word = cand.word ?? decodeShort(cand.code);
    return word + ' ' + cand.count;
  });
  const outName = inName.slice(0, -3) + '.out';
  writeFileSync(join(OUTPUT_DIR, outName), lines.length ? lines.join('\n') + '\n' : '');
}

main();
