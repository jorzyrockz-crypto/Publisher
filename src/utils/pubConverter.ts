/**
 * Whether this build can read a `.pub`, answered without importing the reader.
 *
 * A `VITE_` variable is baked in at build time, so the answer is fixed for the life of a build — but it has to be asked
 * in two very different places. `importPub.ts` asks it to decide whether to convert; `importSvgPdf.ts` asks it to decide
 * whether the picker should *offer* the format at all. If the second question reaches through the first module, the whole
 * .pub reader — the fetch, the timeout, the five failure sentences — lands in the entry chunk to answer a yes/no.
 *
 * So the question lives alone here, with no imports, and everything that needs the answer asks it here — including the
 * *offer*: the accept list and the button's wording are the same fact as "can I convert", said twice. Measured on the built output: reaching the reader
 * from `importSvgPdf.ts` cost 895 bytes of gzip in the entry chunk to read one baked-in string.
 *
 * `importPub.ts` re-exports `getPubConverterUrl` from here, so nothing that already asks it has to change.
 */
export function getPubConverterUrl(): string | null {
  /*
   * Read per call rather than at module scope: a build with no variable set still has to be able to say *why* nothing
   * happened, and a value captured at import time cannot be overridden in a test.
   */
  const raw = (import.meta.env as Record<string, string | undefined> | undefined)?.VITE_PUB_CONVERTER_URL;
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed.length > 0 ? trimmed : null;
}

/*
 * The offer, derived from the capability above.
 *
 * Offering a format the build cannot accept is not a neutral kindness. A teacher picks their `.pub`, the picker promises
 * it, and the answer is a paragraph explaining that this installation has no converter and they should go save a PDF
 * somewhere else — a route the picker had already steered them away from. Worse, several browsers grey out every format
 * that is *not* in the list, so a build with no converter made the two working formats harder to reach than the broken
 * one.
 *
 * So the accept list is the capability list, and the label says what the list does. Both are read from here by the three
 * places that show them, so a build cannot advertise the format in one and hide it in another.
 */
const PUB_READY = getPubConverterUrl() !== null;

export const IMPORT_ACCEPT = PUB_READY
  ? '.svg,.pdf,.pub,image/svg+xml,application/pdf'
  : '.svg,.pdf,image/svg+xml,application/pdf';

/** What the import button calls itself. `.pub` appears only where the picker will take one. */
export const IMPORT_LABEL = PUB_READY ? 'Import SVG, PDF or .pub' : 'Import SVG or PDF';
