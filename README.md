# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/nyaa-desu/makefun-word-freq-20261214/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/nyaa-desu/makefun-word-freq-20261214/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the make.fun bounty "Fastest Top-10 Word Frequency Sprint in
Node": read the only `.in` file in the input directory (`MAKEFUN_INPUT_DIR`,
falling back to `/input`), count lowercase a-z words, and write the top 10
as `<word> <count>` lines to the matching `.out` file in the output
directory (`MAKEFUN_OUTPUT_DIR`, falling back to `/output`), ordered by
count descending then word lexicographically ascending.

## Approach

`main.ts` (plain JavaScript, Node 22 standard library only) reads the whole
input as a `Buffer` and scans it once, byte by byte:

- Words of up to 10 letters are encoded as exact base-27 integers,
  left-aligned in a 10-digit field (digits 1-26, padding 0). Codes stay
  below 27^10 < 2^53, and numeric code order equals lexicographic word
  order, so tie-breaking needs no string work. Tokens never allocate a
  string.
- Short-word counts live in a custom open-addressing hash table
  (`Float64Array` keys, `Int32Array` counts, linear probing, doubling at
  70% load), which benchmarked about 2x faster than a `Map` on the
  practice case. Keys are always compared in full, so hash collisions
  only cost extra probes.
- Words longer than 10 letters are counted in a separate string `Map`
  (latin1 slices), so arbitrarily long words sharing long prefixes and
  names like `constructor` are handled exactly.
- The top 10 are selected in one pass over the table with a cheap
  count/code reject against the current 10th entry; only the winning
  short words are decoded back to strings.

## Files

- `main.ts` — the entry program, run as `node main.ts`.
- `LICENSE` — MIT.
- `.makefun/owner.json` — payout wallet for the bounty.
