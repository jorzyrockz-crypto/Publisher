/**
 * Microsoft Publisher (`.pub`) import, by way of the PDF importer.
 *
 * A `.pub` is closed and undocumented, so this does not read one: Publisher (or LibreOffice) prints it to PDF, and PR
 * #119 already turns a PDF into editable pages. So: `.pub` ──▶ `/convert/pub-to-pdf` ──▶ `importPdfFile()` ──▶ pages.
 *
 * With no `VITE_PUB_CONVERTER_URL` the feature is absent rather than broken. `fetch` is a parameter throughout, so
 * the failure paths can be checked without a browser.
 */

import { getPubConverterUrl } from './pubConverter';

/*
 * The fallback, in one place.
 *
 * Every conversion failure ends by naming the route that always works, so the sentence is composed from this rather
 * than repeated per branch — four copies of one clause is four chances for them to drift, and four copies is bytes on
 * the wire for a phrase the reader only ever sees once.
 */
const SAVE_AS_PDF = 'open the file in LibreOffice Draw, export it as PDF, and import that.';

/** How long a conversion may take before it is treated as a failure. Publisher layouts are slow to render. */
export const PUB_CONVERT_TIMEOUT_MS = 120_000;

/** `.pub` by extension, case-insensitively — the MIME type is unreliable and usually absent. */
export function isPubFile(file: Pick<File, 'name'>): boolean {
  return /\.pub$/i.test(file.name ?? '');
}

/**
 * The configured converter, or `null` — asked here, answered in `pubConverter.ts`.
 *
 * The question moved out because two screens need it and only one of them needs the rest of this file: the importer asks
 * "can I convert?", the picker asks "should I offer the format?". Reaching through this module to answer the second put
 * the whole reader in the entry chunk — measured at 895 bytes of gzip — to read one baked-in string. Re-exported so
 * every existing caller keeps working.
 */
export { getPubConverterUrl } from './pubConverter';

/** The endpoint a converter URL points at, with the caller's own trailing slash tolerated. */
export const pubConvertEndpoint = (converterUrl: string): string =>
  `${converterUrl.trim().replace(/\/$/, '')}/convert/pub-to-pdf`;

/** The PDF's name for the converted file, so the page names in the document do not say `.pub`. */
export const pdfNameFor = (name: string): string => name.replace(/\.pub$/i, '.pdf') || 'converted.pdf';

/**
 * Resolves with the HTTP status and body, or rejects with a *sentence*.
 *
 * A `TypeError: Failed to fetch` in front of a teacher is a support ticket; "the converter did not answer" is
 * something they can act on. So the reason for a failure is turned into prose here, once.
 */
async function postFile(
  url: string,
  file: File,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; type: string; body: Blob | null; text: string }> {
  const body = new FormData();
  body.append('file', file, file.name);

  // The timeout is enforced here rather than by a `signal` alone, because a converter that accepts the connection and
  // then stalls would otherwise hang the import with a spinner and no way out. `AbortController` still fires, so the
  // request is actually cancelled rather than merely ignored.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetchImpl(url, { method: 'POST', body, signal: controller.signal });
  } catch (error) {
    const aborted = controller.signal.aborted || (error as { name?: string })?.name === 'AbortError';
    throw new Error(
      aborted
        ? `The .pub converter did not answer within ${Math.round(timeoutMs / 1000)} seconds. Check it is running, or ${SAVE_AS_PDF}`
        : `The .pub converter could not be reached. Check it is running and that VITE_PUB_CONVERTER_URL points at it, or ${SAVE_AS_PDF}`
    );
  } finally {
    clearTimeout(timer);
  }

  const type = (response.headers?.get?.('content-type') ?? '').toLowerCase();
  if (!response.ok) {
    // A converter that explains itself in the body gets to speak; one that says nothing gets the generic sentence.
    const detail = await response.text?.().catch(() => '');
    const said = (detail ?? '').trim().slice(0, 240);
    throw new Error(
      `The .pub converter could not convert “${file.name}” (HTTP ${response.status}).${
        said ? ` It said: ${said}` : ''
      } ${SAVE_AS_PDF.charAt(0).toUpperCase()}${SAVE_AS_PDF.slice(1)}`
    );
  }
  if (!type.includes('application/pdf')) {
    throw new Error(
      `The .pub converter answered with ${type || 'no content type'} instead of a PDF — check VITE_PUB_CONVERTER_URL.`
    );
  }
  return { ok: true, status: response.status, type, body: await response.blob(), text: '' };
}

/**
 * Converts one `.pub` to a `.pdf` `File`, ready for `importPdfFile()`.
 *
 * A real `File` rather than an `ArrayBuffer` because the hand-off is the point: the importer reads `file.name` for its
 * page names, and a caller that rebuilt the object at every step would eventually get the name wrong — which shows up
 * as layers called `newsletter.pub PDF`.
 */
export async function convertPubToPdfFile(
  file: File,
  converterUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = PUB_CONVERT_TIMEOUT_MS
): Promise<File> {
  if (!isPubFile(file)) {
    throw new Error(`${file.name} is not a .pub file.`);
  }
  const endpoint = pubConvertEndpoint(converterUrl);
  let validEndpoint = false;
  try {
    const parsed = new URL(endpoint);
    validEndpoint = parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    validEndpoint = false;
  }
  if (!validEndpoint) {
    throw new Error(
      `VITE_PUB_CONVERTER_URL is not a URL (got “${converterUrl}”). It should look like https://converter.example.com.`
    );
  }

  const { body } = await postFile(endpoint, file, fetchImpl, timeoutMs);
  if (!body || body.size === 0) {
    throw new Error('The .pub converter returned an empty PDF.');
  }

  /*
   * The bytes are copied into a `Uint8Array` before the `File` is built.
   *
   * A `Blob` from a `fetch` response is fine in a browser and is the obvious thing to pass through — but pdfjs reads
   * the file as a byte array anyway, and going through an explicit buffer is what makes the result checkable outside a
   * browser: a check can read the bytes back and see the `%PDF-` magic number rather than trusting a type string.
   */
  const bytes = new Uint8Array(await body.arrayBuffer());
  const isPdfHeader =
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d;   // -
  if (!isPdfHeader) {
    throw new Error(
      `The .pub converter returned data that is not a valid PDF — check VITE_PUB_CONVERTER_URL, or ${SAVE_AS_PDF}`
    );
  }
  return new File([bytes], pdfNameFor(file.name), { type: 'application/pdf', lastModified: Date.now() });
}

/**
 * Shown when nobody has configured a converter.
 *
 * Exported, not inlined in the button: it is what the gate holds to "fails gracefully", and a copy of it in the check
 * would pass while the shipped one rotted. It names the variable because whoever runs the install can fix it, and ends
 * with the route the person at the screen can take unaided.
 */
export const PUB_CONVERTER_MISSING_MESSAGE =
  `This build has no .pub converter configured (VITE_PUB_CONVERTER_URL). Ask whoever runs it to set one, or ${SAVE_AS_PDF}`;

/**
 * What should actually be read, for a file the picker just handed over: *is this a `.pub`, is there a converter, and if
 * so what did it give back?* The button keeps only the part that is genuinely about being a button, which is saying
 * what is happening.
 *
 * `converterUrl` is normally omitted (the app reads its own configuration); a caller may pass one explicitly, which is
 * how a check asks "what happens when one *is* configured" on a machine where it is not.
 */
export async function sourceForImport(
  file: File,
  options: { converterUrl?: string | null; fetchImpl?: typeof fetch; timeoutMs?: number } = {}
): Promise<{ source: File; converted: boolean }> {
  if (!isPubFile(file)) return { source: file, converted: false };

  const converterUrl = options.converterUrl === undefined ? getPubConverterUrl() : options.converterUrl;
  if (!converterUrl) throw new Error(PUB_CONVERTER_MISSING_MESSAGE);

  const source = await convertPubToPdfFile(file, converterUrl, options.fetchImpl ?? fetch, options.timeoutMs);
  return { source, converted: true };
}
