/** Fold Latin accents only; preserve Hangul, kana voicing and other scripts. */
export function foldLatinSearchText(raw: string): string {
  return raw.normalize('NFKC').toLowerCase().replace(/\p{Script=Latin}\p{M}*/gu, letter =>
    letter.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd'));
}
