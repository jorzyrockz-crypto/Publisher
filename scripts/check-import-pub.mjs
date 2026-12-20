/**
 * The Publisher (`.pub`) import route.
 *
 * A `.pub` is not read by the app. It is posted to a converter service, which answers with a PDF, and that PDF is
 * handed to the importer from PR #119. So the promises worth holding are all about the *hand-off*, and each one is a
 * way this goes wrong that nobody would see in a diff:
 *
 *   1. **The endpoint.** A trailing slash on `VITE_PUB_CONVERTER_URL`, a variable with a space around it, a `.PUB` in
 *      capitals — three small things, three different failures, and the request path is what `fetch` actually receives.
 *   2. **The bytes.** The answer has to be a `File` named `.pdf` with `application/pdf` and *the converter's own
 *      bytes*, because a `File` with the right name and an empty buffer produces an import that fails three layers
 *      later with a message about fonts.
 *   3. **The failures.** A 500, a 200 that is HTML, a refused connection, a converter that never answers — each has to
 *      arrive as one readable sentence rather than as `InvalidPDFException` or an unhandled rejection.
 *   4. **The missing configuration.** With no `VITE_PUB_CONVERTER_URL` the import must fail *gracefully*, in a
 *      sentence that offers the alternative. This is the case almost every reader of this repository is in.
 *   5. **The hand-off, for real.** The converted `File` is passed to the actual `importPdfFile` — through a pdfjs stub,
 *      because jsdom has no canvas and no worker — and the pages arrive at the provider, which is what "respecting the
 *      editable-text toggle" and "one atomic undo step" are claims about.
 *
 * `fetch` is injected at every call site, so the misbehaving network is a two-line stub rather than a tool such as
 * nock. That is not a shortcut: the module takes a `fetchImpl` for exactly this reason.
 *
 *   npm run check:import-pub
 */
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (!condition) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
};

/* ── a real PDF, written by hand ───────────────────────────────────────────────────────────── */

/**
 * A minimal but *valid* two-page PDF: A4, one text object per page.
 *
 * Written rather than embedded as base64 so it can be read: the object table is the whole format. A fixture that is
 * a wall of base64 is one nobody can repair when a parser update stops accepting it.
 *
 * `getDocument` needs an xref table whose offsets are the real byte offsets of each `N 0 obj`, which is why the
 * objects are assembled first and the table is written from where they landed.
 */
function minimalPdf() {
  const encoder = new TextEncoder();
  /*
   * Two runs per page, because that is what the importer turns into two text boxes: pdfjs reports one item per `Tj`,
   * so a headline drawn as one string would arrive as one box and prove less than the check claims.
   */
  const pages = [
    ['MARCH NEWSLETTER', 'PTA meeting on the 14th'],
    ['MARCH NEWSLETTER', 'Bring a dish to share'],
  ];
  const width = 595;
  const height = 842;

  const content = ([headline, line]) =>
    `BT /F1 24 Tf 72 ${height - 100} Td (${headline}) Tj ET\n` +
    `BT /F1 11 Tf 72 ${height - 140} Td (${line}) Tj ET`;

  // Object numbers: 1 catalog, 2 page tree, then per page a page object and a content stream, then the font.
  const objects = [];
  const pageIds = pages.map((_, index) => 3 + index * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  pages.forEach((runs, index) => {
    const pageId = 3 + index * 2;
    const contentId = pageId + 1;
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] ` +
      `/Resources << /Font << /F1 ${3 + pages.length * 2} 0 R >> >> /Contents ${contentId} 0 R >>`;
    const stream = content(runs);
    objects[contentId] = `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`;
  });
  objects[3 + pages.length * 2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';

  let out = '%PDF-1.7\n';
  const offsets = [];
  for (let id = 1; id < objects.length; id += 1) {
    if (!objects[id]) continue;
    offsets[id] = encoder.encode(out).length;
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefAt = encoder.encode(out).length;
  const count = objects.length; // ids run 1..count-1
  out += `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let id = 1; id < count; id += 1) {
    out += `${String(offsets[id] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return encoder.encode(out);
}

/* ── a window, because the importer and the provider both want one ───────────────────────────── */

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true,
  url: 'https://example.test/',
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.DOMParser = window.DOMParser;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
for (const key of ['HTMLElement', 'Element', 'Node', 'MouseEvent', 'PointerEvent', 'KeyboardEvent', 'Event']) {
  globalThis[key] = window[key] ?? window.MouseEvent;
}
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
globalThis.sessionStorage = globalThis.localStorage;
Object.defineProperty(window, 'localStorage', { value: globalThis.localStorage, configurable: true });
Object.defineProperty(window, 'sessionStorage', { value: globalThis.localStorage, configurable: true });
globalThis.Image = class {
  constructor() {
    this.naturalWidth = 1;
    this.naturalHeight = 1;
  }
};

/* Node 20+ has `File` and `FormData`; assert them rather than hoping. */
check('the runtime provides File and FormData', typeof File === 'function' && typeof FormData === 'function');

/*
 * Two Vite servers, because the variable is read at import time by Vite's `define`.
 *
 * `configured` has `VITE_PUB_CONVERTER_URL` set — with a trailing slash and surrounding spaces, which is exactly how
 * it arrives from a shell and exactly what the trimming and the slash-stripping are for. `bare` has none, which is the
 * case the graceful-message promise is about.
 */
const CONVERTER = 'http://localhost:8080';
const serverConfigured = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
  define: { 'import.meta.env.VITE_PUB_CONVERTER_URL': JSON.stringify(`  ${CONVERTER}/  `) },
});
const serverBare = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const pub = await serverConfigured.ssrLoadModule('/src/utils/importPub.ts');
  const barePub = await serverBare.ssrLoadModule('/src/utils/importPub.ts');
  const importer = await serverConfigured.ssrLoadModule('/src/utils/importSvgPdf.ts');
  /* The same module in the converter-less server: the accept list is a function of the configuration, so it must differ. */
  const importerBare = await serverBare.ssrLoadModule('/src/utils/importSvgPdf.ts');
  const IMPORTER = readFileSync(new URL('../src/utils/importSvgPdf.ts', import.meta.url), 'utf8');

  /* ── 1. which files this is about ─────────────────────────────────────────────────────────── */

  const fileNamed = (name, type = '') => new File([new Uint8Array([1, 2, 3])], name, { type });

  check('.pub is recognised', pub.isPubFile(fileNamed('newsletter.pub')) === true);
  check('.PUB in capitals is recognised', pub.isPubFile(fileNamed('NEWSLETTER.PUB')) === true);
  check('a .pub with trailing junk after the extension is not', pub.isPubFile(fileNamed('newsletter.pub.bak')) === false);
  check('.pdf is not a .pub', pub.isPubFile(fileNamed('newsletter.pdf')) === false);
  check('.svg is not a .pub', pub.isPubFile(fileNamed('logo.svg')) === false);
  check('a Publisher file with no extension is not guessed at', pub.isPubFile(fileNamed('newsletter')) === false);
  check(
    'the picker accepts .pub, and still accepts the two it did before',
    ['.pub', '.svg', '.pdf'].every((ext) => importer.IMPORT_ACCEPT.includes(ext)),
    importer.IMPORT_ACCEPT
  );
  check(
    'the importer classifies it as its own kind, so every entry point agrees',
    importer.importKindOf({ name: 'x.pub', type: '' }) === 'pub' &&
      importer.importKindOf({ name: 'x.PUB', type: '' }) === 'pub' &&
      importer.importKindOf({ name: 'x.pdf', type: 'application/pdf' }) === 'pdf' &&
      importer.importKindOf({ name: 'x.svg', type: 'image/svg+xml' }) === 'svg'
  );

  /* ── 2. the configuration ─────────────────────────────────────────────────────────────────── */

  check(
    'the configured URL is trimmed of the spaces a shell hands out',
    pub.getPubConverterUrl() === `${CONVERTER}/` &&
      pub.getPubConverterUrl() === pub.getPubConverterUrl().trim(),
    JSON.stringify(pub.getPubConverterUrl())
  );
  check(
    '…and the endpoint it builds is still the one the service answers',
    pub.pubConvertEndpoint(pub.getPubConverterUrl()).startsWith(CONVERTER) &&
      pub.pubConvertEndpoint(pub.getPubConverterUrl()).includes('/convert/pub-to-pdf'),
    pub.pubConvertEndpoint(pub.getPubConverterUrl())
  );
  check(
    'no variable reads as null rather than an empty string',
    barePub.getPubConverterUrl() === null,
    JSON.stringify(barePub.getPubConverterUrl())
  );
  check(
    'a trailing slash on the setting does not become a double slash in the path',
    pub.pubConvertEndpoint(`${CONVERTER}/`) === `${CONVERTER}/convert/pub-to-pdf` &&
      pub.pubConvertEndpoint(CONVERTER) === `${CONVERTER}/convert/pub-to-pdf`,
    pub.pubConvertEndpoint(`${CONVERTER}/`)
  );
  check(
    'the converted file is named .pdf, not .pub',
    pub.pdfNameFor('newsletter.pub') === 'newsletter.pdf' &&
      pub.pdfNameFor('NEWSLETTER.PUB') === 'NEWSLETTER.pdf'
  );

  /* ── 3. the request, and what comes back ──────────────────────────────────────────────────── */

  const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0x00, 0xff]);
  const pdfResponse = () =>
    new Response(new Blob([PDF_BYTES], { type: 'application/pdf' }), {
      status: 200,
      headers: { 'content-type': 'application/pdf' },
    });

  let seen = null;
  const recordingFetch = async (url, init) => {
    seen = { url, init };
    return pdfResponse();
  };

  const pubFile = fileNamed('PTA Newsletter.pub', 'application/octet-stream');
  const converted = await pub.convertPubToPdfFile(pubFile, CONVERTER, recordingFetch);

  check('the request went to /convert/pub-to-pdf', seen?.url === `${CONVERTER}/convert/pub-to-pdf`, String(seen?.url));
  check('…as a POST', seen?.init?.method === 'POST', String(seen?.init?.method));
  check('…carrying FormData', seen?.init?.body instanceof FormData, String(seen?.init?.body?.constructor?.name));
  const posted = seen?.init?.body?.get('file');
  check('…with the file in the part the service reads, under its own name', posted instanceof File && posted.name === 'PTA Newsletter.pub', String(posted?.name));
  check('…and the form has no other part the service might pick up', [...seen.init.body.keys()].length === 1, [...seen.init.body.keys()].join(','));
  check(
    'a converter that stalls is abandoned rather than waited on forever',
    seen?.init?.signal instanceof AbortSignal,
    'the request must be cancellable, not merely ignored'
  );

  check('the answer is a File', converted instanceof File);
  check('…named as a PDF', converted.name === 'PTA Newsletter.pdf', converted.name);
  check('…typed as a PDF', converted.type === 'application/pdf', converted.type);
  const returnedBytes = new Uint8Array(await converted.arrayBuffer());
  check(
    '…holding the converter’s own bytes, not an empty buffer with a good name',
    returnedBytes.length === PDF_BYTES.length && returnedBytes.every((byte, index) => byte === PDF_BYTES[index]),
    `${returnedBytes.length} bytes`
  );
  check(
    '…which begin with the PDF magic number the importer will look for',
    new TextDecoder().decode(returnedBytes.slice(0, 5)) === '%PDF-'
  );

  /* ── 4. the failures, as sentences ───────────────────────────────────────────────────────── */

  const messageOf = async (promise) => {
    try {
      await promise;
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };

  const fiveHundred = async () =>
    new Response(new Blob([JSON.stringify({ error: 'libreoffice produced no PDF' })]), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  const htmlTwoHundred = async () =>
    new Response(new Blob(['<html>login</html>'], { type: 'text/html' }), {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  const emptyPdf = async () =>
    new Response(new Blob([], { type: 'application/pdf' }), {
      status: 200,
      headers: { 'content-type': 'application/pdf' },
    });
  const refused = async () => {
    throw new TypeError('fetch failed');
  };
  const hangs = (url, init) =>
    new Promise((resolve, reject) => {
      // A converter that accepts the connection and then says nothing: only the timeout can end this.
      init?.signal?.addEventListener('abort', () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      });
    });

  const fiveHundredMessage = await messageOf(pub.convertPubToPdfFile(pubFile, CONVERTER, fiveHundred));
  check(
    'a 500 names the status, the file, and what the service said',
    Boolean(fiveHundredMessage) &&
      fiveHundredMessage.includes('500') &&
      fiveHundredMessage.includes('PTA Newsletter.pub') &&
      fiveHundredMessage.includes('produced no PDF'),
    String(fiveHundredMessage)
  );
  check(
    '…and offers the route that needs no service at all',
    /LibreOffice Draw/i.test(fiveHundredMessage ?? '') && /as PDF/i.test(fiveHundredMessage ?? ''),
    String(fiveHundredMessage)
  );
  check('…without leaking the exception class', !/TypeError|undefined|\[object/.test(fiveHundredMessage ?? ''), String(fiveHundredMessage));

  const htmlMessage = await messageOf(pub.convertPubToPdfFile(pubFile, CONVERTER, htmlTwoHundred));
  check(
    'a 200 that is not a PDF is refused by content type',
    Boolean(htmlMessage) && /text\/html/.test(htmlMessage) && /instead of a PDF/i.test(htmlMessage),
    String(htmlMessage)
  );
  const emptyMessage = await messageOf(pub.convertPubToPdfFile(pubFile, CONVERTER, emptyPdf));
  check(
    'a zero-byte PDF is refused rather than imported as nothing',
    Boolean(emptyMessage) && /empty/i.test(emptyMessage),
    String(emptyMessage)
  );

  const refusedMessage = await messageOf(pub.convertPubToPdfFile(pubFile, CONVERTER, refused));
  check(
    'an unreachable converter says so in words a person can act on',
    Boolean(refusedMessage) &&
      /could not be reached/i.test(refusedMessage) &&
      !/TypeError|fetch failed/.test(refusedMessage),
    String(refusedMessage)
  );
  check(
    '…and names the two things to check plus the alternative',
    /VITE_PUB_CONVERTER_URL/.test(refusedMessage ?? '') && /export it as PDF/i.test(refusedMessage ?? ''),
    String(refusedMessage)
  );

  const hangMessage = await messageOf(pub.convertPubToPdfFile(pubFile, CONVERTER, hangs, 40));
  check(
    'a converter that never answers times out with its own sentence',
    Boolean(hangMessage) && /did not answer within/i.test(hangMessage),
    String(hangMessage)
  );

  const wrongUrlMessage = await messageOf(pub.convertPubToPdfFile(pubFile, 'not-a-url', recordingFetch));
  check(
    'a malformed VITE_PUB_CONVERTER_URL is explained, not passed to fetch',
    Boolean(wrongUrlMessage) && /VITE_PUB_CONVERTER_URL is not a URL/i.test(wrongUrlMessage),
    String(wrongUrlMessage)
  );
  const httpPrefixBogusMessage = await messageOf(pub.convertPubToPdfFile(pubFile, 'httpfoo', recordingFetch));
  check(
    'a bogus string starting with "http" is also rejected as not a URL',
    Boolean(httpPrefixBogusMessage) && /VITE_PUB_CONVERTER_URL is not a URL/i.test(httpPrefixBogusMessage),
    String(httpPrefixBogusMessage)
  );
  const fakePdfTwoHundred = async () =>
    new Response(new Blob(['not really a pdf'], { type: 'application/pdf' }), {
      status: 200,
      headers: { 'content-type': 'application/pdf' },
    });
  const fakePdfMessage = await messageOf(pub.convertPubToPdfFile(pubFile, CONVERTER, fakePdfTwoHundred));
  check(
    'non-PDF bytes disguised with application/pdf are rejected by magic header',
    Boolean(fakePdfMessage) && /not a valid PDF/i.test(fakePdfMessage),
    String(fakePdfMessage)
  );

  const notPubMessage = await messageOf(pub.convertPubToPdfFile(fileNamed('a.pdf', 'application/pdf'), CONVERTER, recordingFetch));
  check(
    'a file that is not a .pub is refused before any request is made',
    Boolean(notPubMessage) && /not a \.pub file/i.test(notPubMessage),
    String(notPubMessage)
  );

  /* ── 5. no converter configured: absent, not broken ──────────────────────────────────────── */

  const missing = await messageOf(barePub.sourceForImport(fileNamed('newsletter.pub')));
  check(
    'with no converter the import fails with a message rather than an unhandled exception',
    Boolean(missing),
    'it resolved, which means the button would have gone on to read an unconverted .pub'
  );
  check(
    '…that names the missing variable',
    /VITE_PUB_CONVERTER_URL/.test(missing ?? ''),
    String(missing)
  );
  check(
    '…and the thing a person can do instead',
    /LibreOffice Draw.*as PDF/i.test(missing ?? ''),
    String(missing)
  );
  check(
    '…without a stack trace, an exception class or the word undefined',
    !/Error:|TypeError|undefined|\[object/.test(missing ?? ''),
    String(missing)
  );
  check(
    'the message the button shows is the one this check reads',
    barePub.PUB_CONVERTER_MISSING_MESSAGE === missing,
    'the copy is exported so it cannot rot in one place while passing in another'
  );

  /* ── 6. the hand-off, through the real importer and the real provider ─────────────────────── */

  /*
   * The converted `File` is handed to the *real* `importPdfFile`, pdfjs and all — no stub. That works because pdfjs
   * can read a PDF here even though it cannot *render* one: `jsdom` has no canvas, so the render step is given a
   * canvas whose `getContext` returns a drawing API that accepts every call and draws nothing. Everything above that
   * line is the shipped code: the worker, the document parse, the page geometry, the text extraction and the whole
   * `importPdfFile` loop.
   *
   * So the gate needs a real PDF. `minimalPdf()` writes one by hand — two pages, one text object each — because a
   * fixture encoded as a base64 blob in a check is a fixture nobody can repair when it breaks.
   */
  const handoff = await (async () => {
    const { PublisherProvider, usePublisher } = await serverConfigured.ssrLoadModule('/src/context/PublisherContext.tsx');
    const pubMod = await serverConfigured.ssrLoadModule('/src/utils/importPub.ts');
    const importerMod = await serverConfigured.ssrLoadModule('/src/utils/importSvgPdf.ts');

    const drawCalls = [];
    const context2d = new Proxy(
      {
        fillStyle: '',
        fillRect: (...args) => drawCalls.push(['fillRect', ...args]),
        /**
         * pdfjs's `CanvasGraphics` reads the current transform out of the context on every `beginDrawing`, so a
         * context that answers every call with `undefined` fails there rather than in anything this check is about.
         * An identity matrix is what a fresh canvas holds anyway.
         */
        getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
        canvas: { width: 595, height: 842 },
        measureText: () => ({ width: 10 }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createPattern: () => null,
        getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      },
      { get: (target, key) => (key in target ? target[key] : () => undefined), set: (target, key, value) => ((target[key] = value), true) }
    );
    const canvasProto = Object.getPrototypeOf(window.document.createElement('canvas'));
    canvasProto.getContext = function getContext() {
      return context2d;
    };
    canvasProto.toDataURL = function toDataURL() {
      return 'data:image/png;base64,iVBORw0KGgo=';
    };
    globalThis.HTMLCanvasElement = canvasProto.constructor;

    /*
     * pdfjs resolves its worker from a URL, which in Node is a filesystem path that does not exist. It has an
     * escape hatch for exactly this: if `globalThis.pdfjsWorker` is already loaded, that module *is* the fake worker and
     * nothing is resolved. Loading the shipped worker here keeps the parse real — the same worker file the browser
     * fetches, doing the same work in-process.
     */
    /*
     * Two warnings are expected here and neither is a failure: the standard-font data is fetched from a relative URL
     * that does not resolve off the page, and glyph outlines are skipped for the same reason. Both are about *drawing*,
     * which this check does not do — it reads geometry and text. Filtered first, because the worker binds whatever
     * console it was loaded with. A warning this filter does not name still gets through.
     */
    // pdfjs prints its warnings with `console.log`, under a `Warning:` prefix of its own.
    const log = console.log;
    console.log = (...args) => {
      const line = String(args[0] ?? '');
      if (line.startsWith('Warning: ') && /getPathGenerator|pdf-standard-fonts/.test(line)) return;
      log(...args);
    };

    globalThis.pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.min.mjs');


    /* Glyph outlines arrive as Path2D, which jsdom does not have and which nothing here inspects. */
    globalThis.Path2D = class Path2D {
      addPath() {}
      closePath() {}
      moveTo() {}
      lineTo() {}
      bezierCurveTo() {}
      quadraticCurveTo() {}
      rect() {}
      arc() {}
      ellipse() {}
    };

    const React = (await import('react')).default;
    const { createRoot } = await import('react-dom/client');
    const { act } = await import('react');

    let probe = null;
    const Host = () => {
      probe = usePublisher();
      return React.createElement('div');
    };
    const root = createRoot(window.document.getElementById('root'));
    await act(async () => {
      root.render(React.createElement(PublisherProvider, null, React.createElement(Host)));
    });

    const before = { pages: probe.project.pages.length, index: probe.project.activePageIndex };
    const pdfBytes = minimalPdf();

    // The converter is the one thing stubbed here, and only its transport: it answers with a genuine PDF.
    const sendPdf = async () =>
      new Response(new Blob([pdfBytes], { type: 'application/pdf' }), {
        status: 200,
        headers: { 'content-type': 'application/pdf' },
      });

    const resolved = await pubMod.sourceForImport(fileNamed('March Newsletter.pub'), { fetchImpl: sendPdf });
    check('the hand-off converts a .pub without being asked twice', resolved.converted === true);
    check('…and reports the PDF it will read', resolved.source.name === 'March Newsletter.pdf', resolved.source.name);

    const sheets = await importerMod.readImportFile(
      resolved.source,
      { width: probe.activePage.width, height: probe.activePage.height },
      { extractText: true, scale: 1 }
    );
    check('the converted PDF became pages', sheets.length === 2, `${sheets.length} pages`);
    check(
      '…sized to the PDF’s own paper in points, so the artboard matches the sheet',
      Math.round(sheets[0].width) === 595 && Math.round(sheets[0].height) === 842,
      `${sheets[0]?.width} × ${sheets[0]?.height}`
    );

    const withText = sheets[0].elements;
    const textCount = withText.filter((el) => el.type === 'text').length;
    check(
      'with Editable text on, the words arrive as text boxes over the page picture',
      withText.filter((el) => el.type === 'image').length === 1 && textCount === 2,
      withText.map((el) => el.type).join(',')
    );
    check(
      '…and the words are the PDF’s words, not placeholders',
      withText.some((el) => el.type === 'text' && /NEWSLETTER/.test(el.text)),
      withText.filter((el) => el.type === 'text').map((el) => el.text).join(' | ')
    );
    check(
      'the page picture is underneath the text',
      Math.min(...withText.filter((el) => el.type === 'text').map((el) => el.zIndex)) >
        withText.find((el) => el.type === 'image').zIndex
    );
    check(
      'the page picture is a real render request, so a canvas was actually asked to draw it',
      drawCalls.some(([name]) => name === 'fillRect'),
      'the white paper fill never ran'
    );

    const withoutText = await importerMod.readImportFile(
      resolved.source,
      { width: probe.activePage.width, height: probe.activePage.height },
      { extractText: false, scale: 1 }
    );
    check(
      'with Editable text off, the page arrives as a picture and nothing else',
      withoutText[0].elements.length === 1 && withoutText[0].elements[0].type === 'image',
      withoutText[0].elements.map((el) => el.type).join(',')
    );

    /* ── 7. one atomic undo step, through the provider ─────────────────────────────────────── */

    const prepared = sheets.map((sheet, index) =>
      importerMod.buildImportedPage(sheet, probe.activePage, sheet.name ?? `Page ${index + 1}`, index)
    );
    let written = 0;
    await act(async () => {
      written = probe.importPages(prepared, { intoCurrentPage: false });
    });
    check('the converted pages are committed to the document', written === prepared.length, `${written} written`);
    check(
      '…as pages of their own, beside the one that was open',
      probe.project.pages.length === before.pages + written,
      `${before.pages} → ${probe.project.pages.length}`
    );
    check('…and the import is one entry in the history', probe.canUndo === true, 'there must be something to undo');
    await act(async () => {
      probe.undo();
    });
    check(
      'one undo takes the whole conversion back',
      probe.project.pages.length === before.pages && probe.project.activePageIndex === before.index,
      `${probe.project.pages.length} pages, page ${probe.project.activePageIndex}`
    );

    await act(async () => {
      root.unmount();
    });
    console.log = log;
  })();

  /* ── 8. the wiring: the button is the only place a .pub is converted ─────────────────────── */

  const BUTTON = readFileSync(new URL('../src/components/workspace/ImportFileButton.tsx', import.meta.url), 'utf8');
  /* Comments are stripped before any "does the source say X" assertion: a doc comment naming a format is not a label. */
  const stripped = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const TOPBAR = readFileSync(new URL('../src/components/workspace/TopBar.tsx', import.meta.url), 'utf8');
  const BACKSTAGE = readFileSync(new URL('../src/components/modals/BackstageModal.tsx', import.meta.url), 'utf8');

  check('the button converts through the shared helper', /sourceForImport\(file\)/.test(BUTTON), 'one decision, one place');
  check(
    '…and says so while it happens',
    /Converting \.pub file…/.test(BUTTON) && /Reading the converted PDF…/.test(BUTTON)
  );
  check('…and the picker accepts the extension it offers', /accept=\{IMPORT_ACCEPT\}/.test(BUTTON));
  /*
   * The label follows the offer. A button hard-coded to "Import SVG, PDF or .pub" in a build with no converter names a
   * format the picker has been told to hide, which is the promise this change exists to stop making.
   */
  check(
    'the button is labelled from the capability, not from a literal',
    /\{IMPORT_LABEL\}/.test(BUTTON) && !/Import SVG, PDF or \.pub/.test(stripped(BUTTON)),
    'a picker that takes .pub but does not say so is a hidden feature; one that says so without taking it is a trap'
  );
  const CAPABILITY = readFileSync(new URL('../src/utils/pubConverter.ts', import.meta.url), 'utf8');
  check(
    'the offer is decided once, beside the capability it describes',
    /const PUB_READY = getPubConverterUrl\(\) !== null/.test(CAPABILITY) &&
      /export const IMPORT_ACCEPT = PUB_READY/.test(CAPABILITY) &&
      /export const IMPORT_LABEL = PUB_READY/.test(CAPABILITY),
    'two independent readings of the same variable will disagree the first time one is edited'
  );
  /*
   * And the reason it lives there rather than in the importer: `importSvgPdf.ts` is a thousand lines of SVG and PDF
   * parsing, and the three screens that show the offer would drag all of it into the entry chunk to read a boolean.
   * Measured when it was wired the other way: 4,677 bytes of gzip.
   */
  check(
    'the capability module has no imports, so the offer costs nothing to read',
    !/^\s*import\s/m.test(stripped(CAPABILITY)),
    'an import here is a transitive dependency on whatever it names'
  );
  check(
    'the screens read the offer from the capability, not through the importer',
    [BUTTON, TOPBAR, BACKSTAGE].every((source) => /from '\.\.\/\.\.\/utils\/pubConverter'/.test(source)),
    'reaching through importSvgPdf.ts pulls the parsers into the entry chunk'
  );
  /*
   * And the behaviour is observed, not just described: the module is loaded in a converter-less server above, so the
   * accept list is the one a bare build really produces. Several browsers grey out every format that is *not* listed,
   * so an unfixable `.pub` entry would make the two working formats harder to reach than the broken one.
   */
  check('with a converter, the picker offers .pub', importer.IMPORT_ACCEPT.includes('.pub'), importer.IMPORT_ACCEPT);
  check(
    'with no converter, the picker does not offer .pub',
    !importerBare.IMPORT_ACCEPT.includes('.pub'),
    importerBare.IMPORT_ACCEPT
  );
  check(
    'either way it offers the two formats that never needed a service',
    ['.svg', '.pdf'].every((ext) => importer.IMPORT_ACCEPT.includes(ext) && importerBare.IMPORT_ACCEPT.includes(ext))
  );
  /*
   * The palette is a list of `[id, label, group, keywords]` rows and a separate table of handlers keyed by the same id,
   * so look for the *row* — the handler line would match the id and prove nothing about what a person reads.
   */
  const paletteRow = TOPBAR.split('\n').find((l) => /^\s*\['import-file',/.test(l)) ?? '';
  check(
    '…and so is the command palette entry',
    /\['import-file', IMPORT_LABEL,/.test(paletteRow) && /pub/i.test(paletteRow),
    paletteRow.trim() || 'no palette row for import-file'
  );
  check(
    'the Backstage header names the formats the picker will actually show',
    /IMPORT_LABEL\.replace\(/.test(BACKSTAGE),
    'a header promising .pub above a picker that refuses it is the same trap one row up'
  );
  check(
    'the editable-text toggle is passed to the converted PDF, not bypassed',
    /\{ extractText, scale: 2 \}/.test(BUTTON)
  );
  check(
    'nothing in the app reaches for the global fetch for this conversion',
    !/convertPubToPdfFile\([^)]*\)/.test(BUTTON),
    'the conversion goes through sourceForImport, which is the thing the checks above hold'
  );

  /* ── 9. the service that answers the request ─────────────────────────────────────────────── */

  const SERVICE = new URL('../services/pub-converter/', import.meta.url);
  const serverSource = readFileSync(new URL('server.mjs', SERVICE), 'utf8');
  const dockerfile = readFileSync(new URL('Dockerfile', SERVICE), 'utf8');
  const readme = readFileSync(new URL('README.md', SERVICE), 'utf8');
  const servicePkg = JSON.parse(readFileSync(new URL('package.json', SERVICE), 'utf8'));

  check('the service answers the path the app posts to', serverSource.includes("'/convert/pub-to-pdf'"));
  check('…and the app posts to the path the service answers', pub.pubConvertEndpoint(CONVERTER).endsWith('/convert/pub-to-pdf'));
  check('the service has a health check for a container orchestrator', serverSource.includes("'/healthz'") && /HEALTHCHECK/.test(dockerfile));
  check(
    'it restricts what it will convert, so it is not a general document service',
    serverSource.includes('OLE2') && serverSource.includes('PUB_MAGIC')
  );
  check(
    'it enforces its size limit while reading the body, not after',
    /received \+= chunk\.length/.test(serverSource) && /received > MAX_BYTES/.test(serverSource)
  );
  /*
   * `regex.exec()` appears in the multipart parser and is not a shell, so name the process APIs instead of the word:
   * the risk is `exec`/`execFile`/`shell: true`, not the method name.
   */
  const processApi = /child_process[\s\S]{0,120}/.exec(serverSource)?.[0] ?? '';
  check(
    'it never builds a shell command from the upload',
    /spawn\(\s*LIBREOFFICE/.test(serverSource) &&
      /import \{ spawn \} from 'node:child_process'/.test(serverSource) &&
      !/\bexecSync\(|\bexecFile(Sync)?\(|shell:\s*true|-c ['"`]/.test(serverSource),
    processApi.trim()
  );
  check('it runs as a non-root user in the image', /USER node/.test(dockerfile));
  check(
    'the image installs LibreOffice Draw and fonts to lay the document out with',
    /libreoffice-draw/.test(dockerfile) && /fonts-dejavu-core/.test(dockerfile)
  );
  check(
    'the service exports via the Draw PDF filter (Publisher files open in Draw, not Writer)',
    /pdf:draw_pdf_Export/.test(serverSource)
  );
  check(
    'the service handles uppercase .PUB filenames without doubling the extension',
    /part\.filename\.toLowerCase\(\)\.endsWith\('\.pub'\)/.test(serverSource)
  );
  check(
    'the service refuses multiple file parts in one multipart request',
    /matches\.length === 1/.test(serverSource)
  );
  const IMAGE_EXPORT = readFileSync(new URL('../src/utils/imageExport.ts', import.meta.url), 'utf8');
  const OPEN_FILE_CARD = readFileSync(new URL('../src/components/home/OpenFileCard.tsx', import.meta.url), 'utf8');
  check(
    'loadProjectFromFile detects binary MS Publisher .pub files for both Backstage and Open File',
    /OLE2_MAGIC/.test(IMAGE_EXPORT) &&
      /MS_PUBLISHER_PUB_ERROR/.test(IMAGE_EXPORT) &&
      /MS_PUBLISHER_PUB_ERROR/.test(OPEN_FILE_CARD)
  );
  check('the service has no runtime dependencies to audit', Object.keys(servicePkg.dependencies ?? {}).length === 0, Object.keys(servicePkg.dependencies ?? {}).join(', '));
  check(
    'the README shows how to run it and where to point the app',
    /docker build -t pub-converter \./.test(readme) &&
      /docker run --rm -p 8080:8080 pub-converter/.test(readme) &&
      /VITE_PUB_CONVERTER_URL=http:\/\/localhost:8080/.test(readme)
  );

  /* ── 10. nothing else started accepting .pub ─────────────────────────────────────────────── */

  check(
    'the importer does not silently try to read a .pub as a PDF',
    await messageOf(Promise.resolve().then(() => importer.readImportFile(fileNamed('x.pub'), { width: 816, height: 1056 }))).then(
      (message) => Boolean(message) && /Convert it to PDF first/.test(message)
    )
  );
} finally {
  await serverConfigured.close();
  await serverBare.close();
}

console.log(`pub import: ${total - failures}/${total} checks passed`);
if (failures > 0) {
  console.log(`${failures} pub import checks failed`);
  process.exitCode = 1;
}
