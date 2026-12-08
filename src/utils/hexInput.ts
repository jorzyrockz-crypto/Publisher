/**
 * What the text in a hex field means.
 *
 * A person types a colour a key at a time, pastes one whole, or copies it from a design tool without its `#`. Three
 * questions come up, and they are different questions:
 *
 *  - {@link wholeHex}: is it a colour *yet*? Six digits, with or without the `#`, are — so the page can show the colour
 *    while it is still being typed. Three digits are not: `ec4` is shorthand for `eecc44`, but it is also the start of
 *    `ec4899`, and applying it would rewrite the field under the person's fingers.
 *  - {@link settledHex}: what does it mean once the edit is *over*? Now shorthand counts too: `ec4` is `#eecc44`.
 *  - {@link sameColour}: is it the colour already in use? `#FFF`, `#ffffff` and `ffffff` are one colour.
 *
 * Only hex digits count, and only three or six of them. `normalizeHex` (documentPalette) is not used here on purpose: it
 * checks a string's *length* and never its digits — `#nonsense` comes out as `#nonsen` — which is harmless for reading a
 * colour a document already stores and wrong for deciding what a person typed. An alpha pair (`#rrggbbaa`) is not a colour
 * this field sets: it is opaque, as it always was.
 */
const hexFrom = (text: string, shorthand: boolean): string | null => {
  const digits = text.trim().replace(/^#/, '');
  if (!/^[0-9a-f]+$/i.test(digits)) return null;
  if (digits.length === 6) return `#${digits.toLowerCase()}`;
  if (shorthand && digits.length === 3) return `#${[...digits].map((digit) => digit + digit).join('').toLowerCase()}`;
  return null;
};

/** A colour that is whole as it stands — six hex digits, `#` or not — as the lower-case `#rrggbb` a document stores. */
export const wholeHex = (text: string): string | null => hexFrom(text, false);

/** What a finished edit means: a whole colour, or three-digit shorthand expanded; null when it is neither. */
export const settledHex = (text: string): string | null => hexFrom(text, true);

/** Whether two colour texts are the one colour. Text that is not a hex colour (`transparent`, `rgb(…)`) is compared as written. */
export const sameColour = (a: string, b: string): boolean => {
  const first = settledHex(a);
  const second = settledHex(b);
  return first !== null && second !== null ? first === second : a === b;
};
