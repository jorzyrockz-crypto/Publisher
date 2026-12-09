/**
 * Microsoft Publisher (`.pub`) import, by way of the PDF importer.
 *
 * A `.pub` is a closed, undocumented compound-document format. Re-implementing a reader for it would be a project of
 * its own, it would still get the page furniture wrong, and it would be obsolete the moment Microsoft changed a
 * record — so this does not try. Publisher itself (and LibreOffice, given a run at it) can lay a `.pub` out and print
 * it to PDF, and PR #119 already turns a PDF into real editable pages: a rendered page picture with text boxes over
 * it, laid out on artboards the size of the original paper.
 *
 * So the job here is one conversion and one hand-off:
 *
 *     .pub  ──POST /convert/pub-to-pdf──▶  .pdf  ──importPdfFile()──▶  pages
 *
 * The conversion is deliberately *not* baked in. `VITE_PUB_CONVERTER_URL` names a service the operator runs; with no
 * variable set the feature is absent rather than broken, and the UI says so in a sentence that offers the two things
 * a person can actually do about it. The reference service lives in `services/pub-converter/`.
 *
 * Everything in this file takes its `fetch` as an argument. That is not ceremony: the one thing worth testing about
 * network code is what it does when the network misbehaves, and a module that reaches for the global `fetch` cannot be
 * asked that question without a browser.
 */

/** How long a conversion may take before it is treated as a failure. Publisher layouts are slow to render. */
export const PUB_CONVERT_TIMEOUT_MS = 120_000;

/** `.pub` by extension, case-insensitively — the MIME type is unreliable and usually absent. */
export function isPubFile(file: Pick<File, 'name'>): boolean {
  return /\.pub$/i.test(file.name ?? '');
}

/**
 * The configured converter, or `null`.
 *
 * Read per call rather than at module scope: a build with no variable set still has to be able to say *why* nothing
 * happened, and a value captured at import time cannot be overridden in a test.
 */
export function getPubConverterUrl(): string | null {
  // `import.meta.env` is Vite's; the checks load this module through Vite too, so the shape is the same in both.
  const raw = (import.meta.env as Record<string, string | undefined> | undefined)?.VITE_PUB_CONVERTER_URL;
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed.length > 0 ? trimmed : null;
}

/** The endpoint a converter URL points at, with the caller's own trailing slash tolerated. */
export const pubConvertEndpoint = (converterUrl: string): string =>
  `${converterUrl.trim().replace(/\/$/, '')}/convert/pub-to-pdf`;

/** The PDF's name for the converted file, so the page names in the document do not say `.pub`. */
export const pdfNameFor = (name: string): string => name.replace(/\.pub$/i, '.pdf') || 'converted.pdf';

/**
 * Resolves with the HTTP status and body, or rejects with a *sentence*.
 *
 * A `TypeError: Failed to fetch` in front of a teacher is a support ticket; "the converter did not answer" is
 * something they can act on. So the reason for a failure is turned into prose here, once, rather than at every call.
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
        ? `The .pub converter did not answer within ${Math.round(timeoutMs / 1000)} seconds. Check that it is running, or save the file as PDF from Publisher and import that.`
        : 'The .pub converter could not be reached. Check that it is running and that VITE_PUB_CONVERTER_URL points at it, or save the file as PDF from Publisher and import that.'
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
      } Try saving the file as PDF from Publisher and importing that instead.`
    );
  }
  if (!type.includes('application/pdf')) {
    throw new Error(
      `The .pub converter answered with ${type || 'no content type'} instead of a PDF. It is probably not a Publisher converter — check VITE_PUB_CONVERTER_URL.`
    );
  }
  return { ok: true, status: response.status, type, body: await response.blob(), text: '' };
}

/**
 * Converts one `.pub` to a `.pdf` `File`, ready for `importPdfFile()`.
 *
 * Returns a real `File` rather than an `ArrayBuffer` because the hand-off is the point: the PDF importer takes a
 * `File`, reads `file.name` for its page names and `file.type` for nothing at all, and a caller that had to rebuild
 * the object at every step would eventually get the name wrong — which shows up as layers called `newsletter.pub PDF`.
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
  if (!endpoint.startsWith('http')) {
    throw new Error(
      `VITE_PUB_CONVERTER_URL is not a URL (got “${converterUrl}”). It should look like https://converter.example.com.`
    );
  }

  const { body } = await postFile(endpoint, file, fetchImpl, timeoutMs);
  if (!body || body.size === 0) {
    throw new Error('The .pub converter returned an empty PDF. Nothing was imported.');
  }

  /*
   * The bytes are copied into a `Uint8Array` before the `File` is built.
   *
   * A `Blob` from a `fetch` response is fine in a browser and is the obvious thing to pass through — but pdfjs reads
   * the file as a byte array anyway, and going through an explicit buffer is what makes the result checkable outside a
   * browser: a check can read the bytes back and see the `%PDF-` magic number rather than trusting a type string.
   */
  const bytes = new Uint8Array(await body.arrayBuffer());
  return new File([bytes], pdfNameFor(file.name), { type: 'application/pdf', lastModified: Date.now() });
}

/**
 * The sentence shown when nobody has configured a converter.
 *
 * Exported rather than inlined in the button: it is the thing the gate holds to "fails gracefully with a clear user
 * message", and a copy of it in the check would pass while the shipped one rotted.
 */
export const PUB_CONVERTER_MISSING_MESSAGE =
  'Importing a .pub file needs a converter, and this build has none configured (VITE_PUB_CONVERTER_URL). ' +
  'Either ask whoever runs this install to set it, or open the file in Microsoft Publisher, save it as PDF, and import that PDF here.';

/**
 * What should actually be read, for a file the picker just handed over.
 *
 * The decision this encodes is small and it is the one worth testing: *is this a `.pub`, is there a converter, and if
 * so what did it give back?* Keeping it here rather than inside the button means the answer can be checked without a
 * browser, a document or a PDF renderer — and the button keeps only the part that is genuinely about being a button,
 * which is saying what is happening.
 *
 * `converterUrl` is normally omitted (the app reads its own configuration); a caller may pass one explicitly, which is
 * how a test asks "what happens when one *is* configured" on a machine where it is not.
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
