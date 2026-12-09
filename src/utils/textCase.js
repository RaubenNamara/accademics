/**
 * Display helpers for profile windows. They change only how text is shown, never the saved record.
 */

// Field labels in sentence case ("Date of birth"); abbreviations such as ID, NSSF and TIN stay in capitals.
export const sentenceCase = (label) => String(label || '')
  .split(' ')
  .map((w, i) => (/^[A-Z]{2,5}$/.test(w) ? w : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()))
  .join(' ');

// Values typed in capitals (AHWERA RABWON) shown in normal case (Ahwera Rabwon). Only text that is entirely
// in capitals changes; emails, IDs and anything with digits stay as typed. With keepShortCaps, words of up to
// three letters (DOS, ICT, IT) stay in capitals; pass false for people's names (Joe, Eva).
const SMALL_WORDS = new Set(['of', 'and', 'with', 'in', 'the', 'for', 'to', 'on', 'at', 'by', 'or', 'a', 'an']);
export const niceCase = (value, keepShortCaps = true) => {
  const text = String(value ?? '');
  if (!/[A-Z]/.test(text) || text !== text.toUpperCase() || text.includes('@')) return text;
  let first = true;
  return text.replace(/[A-Za-z0-9'’]+/g, (w) => {
    const lower = w.toLowerCase();
    const isFirst = first;
    first = false;
    if (/\d/.test(w)) return w;
    if (!isFirst && SMALL_WORDS.has(lower)) return lower;
    if (keepShortCaps && w.length <= 3 && !SMALL_WORDS.has(lower)) return w;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
};
