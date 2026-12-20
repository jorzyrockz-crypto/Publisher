/**
 * A minimal Microsoft Publisher (.pub) → PDF converter.
 *
 * The app's `.pub` import does not read the format itself — it posts the file here and hands the answer to the PDF
 * importer. This service is the smallest thing that can honestly answer that request: it accepts one uploaded file,
 * shells out to LibreOffice, and streams the PDF back.
 *
 *   POST /convert/pub-to-pdf   multipart/form-data, one part named "file"   →  application/pdf
 *   GET  /healthz                                                          →  { ok: true, converter: ... }
 *
 * Why LibreOffice: it is the only widely available program that opens a `.pub` at all on Linux, it is packaged in
 * Debian and Ubuntu, and it is the same engine the desktop conversion route uses. Publisher itself would be a better
 * answer and cannot be installed in a container.
 *
 * Four things this service is careful about, because a converter is a file-eating service with a network port:
 *
 *   · **Size and count.** One file per request, `MAX_BYTES` total, enforced while the body streams in — a limit
 *     checked after the upload has been buffered is not a limit.
 *   · **A private working directory per request**, removed whatever happens. Two conversions at once must not see each
 *     other's files, and a crash must not leave a `.pub` of somebody's PTA budget on disk.
 *   · **No shell.** `spawn` with an argument array, never a command string, so a filename cannot become a command.
 *   · **A timeout.** LibreOffice occasionally hangs on a damaged file; a request that never returns is worse than one
 *     that fails.
 *
 * It has no build step and no dependencies — `node:http` and `node:child_process` are enough, which means the image
 * is LibreOffice and nothing else.
 */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT ?? 8080);
const MAX_BYTES = Number(process.env.MAX_BYTES ?? 64 * 1024 * 1024);
const CONVERT_TIMEOUT_MS = Number(process.env.CONVERT_TIMEOUT_MS ?? 120_000);
const LIBREOFFICE = process.env.LIBREOFFICE_BIN ?? 'libreoffice';
/** Refuse anything that is not obviously a Publisher document. */
const PUB_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); // OLE2 compound document

/** A CIDR-or-comma list of origins allowed to call this from a browser; `*` by default because it is self-hosted. */
const ALLOWED_ORIGIN = process.env.CORS_ORIGIN ?? '*';

const cors = (res) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '600');
};

const json = (res, status, payload) => {
  cors(res);
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
};

/**
 * A very small multipart reader.
 *
 * Pulling in a multipart library would be more code than this and would not answer the only question that matters
 * here: which bytes of this body are the uploaded file. It takes the boundary from the header, finds the one part
 * named `file`, and returns its bytes — refusing a request with zero or several parts rather than guessing.
 */
function readMultipartFile(buffer, boundary) {
  const delimiter = Buffer.from(`--${boundary}`);
  const parts = [];
  let cursor = buffer.indexOf(delimiter);
  while (cursor !== -1) {
    let start = cursor + delimiter.length;
    if (buffer.subarray(start, start + 2).toString() === '--') break; // the closing delimiter
    if (buffer[start] === 0x0d && buffer[start + 1] === 0x0a) start += 2;
    else if (buffer[start] === 0x0a) start += 1;
    const next = buffer.indexOf(delimiter, start);
    if (next === -1) break;
    let end = next;
    if (end >= 2 && buffer[end - 2] === 0x0d && buffer[end - 1] === 0x0a) end -= 2;
    else if (end >= 1 && buffer[end - 1] === 0x0a) end -= 1;
    parts.push(buffer.subarray(start, end));
    cursor = next;
  }
  const matches = [];
  for (const part of parts) {
    let headerEnd = part.indexOf('\r\n\r\n');
    let sepLen = 4;
    if (headerEnd === -1) {
      headerEnd = part.indexOf('\n\n');
      sepLen = 2;
    }
    if (headerEnd === -1) continue;
    const headers = part.subarray(0, headerEnd).toString('utf8');
    const nameMatch = /name="([^"]+)"/i.exec(headers);
    if (!nameMatch || nameMatch[1] !== 'file') continue;
    const filenameMatch = /filename="([^"]*)"/i.exec(headers);
    matches.push({
      filename: basename(filenameMatch?.[1] || 'upload.pub').replace(/[^\w.\- ]+/g, '_'),
      data: part.subarray(headerEnd + sepLen),
    });
  }
  // Refuse zero or multiple `file` parts rather than guessing which one to convert.
  return matches.length === 1 ? matches[0] : null;
}

/** Runs `libreoffice --convert-to pdf` and resolves when the process exits. */
function convertWithLibreOffice(inputPath, outDir) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      LIBREOFFICE,
      [
        '--headless',
        '--norestore',
        '--invisible',
        // A private profile per run: two conversions sharing one user profile deadlock on its lock file.
        `-env:UserInstallation=file://${join(outDir, 'profile')}`,
        // Publisher (.pub) files open in LibreOffice Draw via libmspub, not Writer.
        '--convert-to',
        'pdf:draw_pdf_Export',
        '--outdir',
        outDir,
        inputPath,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 4096) stderr = stderr.slice(-4096);
    });

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Conversion timed out after ${Math.round(CONVERT_TIMEOUT_MS / 1000)} seconds.`));
    }, CONVERT_TIMEOUT_MS);

    child.on('error', (error) => {
      clearTimeout(timer);
      reject(new Error(`Could not start ${LIBREOFFICE}: ${error.message}`));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) reject(new Error(`LibreOffice exited with ${code}. ${stderr.trim()}`.trim()));
      else resolve();
    });
  });
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    cors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/healthz') {
    json(res, 200, { ok: true, converter: 'libreoffice', maxBytes: MAX_BYTES });
    return;
  }

  if (req.method !== 'POST' || url.pathname !== '/convert/pub-to-pdf') {
    json(res, 404, { error: 'Not found. POST a .pub to /convert/pub-to-pdf.' });
    return;
  }

  const type = String(req.headers['content-type'] ?? '');
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(type);
  if (!type.startsWith('multipart/form-data') || !boundary) {
    json(res, 400, { error: 'Send the .pub as multipart/form-data with one part named "file".' });
    return;
  }

  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > MAX_BYTES) {
    json(res, 413, { error: `That file is larger than the ${Math.round(MAX_BYTES / 1024 / 1024)} MB limit.` });
    return;
  }

  // Read the body with the limit enforced as it arrives, not after it is all in memory.
  const chunks = [];
  let received = 0;
  try {
    for await (const chunk of req) {
      received += chunk.length;
      if (received > MAX_BYTES) {
        json(res, 413, { error: `That file is larger than the ${Math.round(MAX_BYTES / 1024 / 1024)} MB limit.` });
        // Let the 413 JSON response flush before closing the incoming upload stream.
        res.once('finish', () => req.destroy());
        return;
      }
      chunks.push(chunk);
    }
  } catch {
    json(res, 400, { error: 'The upload was interrupted.' });
    return;
  }

  const part = readMultipartFile(Buffer.concat(chunks), boundary[1] ?? boundary[2]);
  if (!part || part.data.length === 0) {
    json(res, 400, { error: 'No file was uploaded. Send one part named "file".' });
    return;
  }
  if (part.data.subarray(0, 8).compare(PUB_MAGIC) !== 0) {
    // A real `.pub` is an OLE2 compound document. Refusing anything else early is what stops this being a general
    // purpose "run LibreOffice on my bytes" endpoint.
    json(res, 415, { error: 'That file is not a Publisher document. It does not start with the OLE2 signature.' });
    return;
  }

  const dir = await mkdtemp(join(tmpdir(), `pub-${randomUUID()}-`));
  const inputPath = join(dir, part.filename.toLowerCase().endsWith('.pub') ? part.filename : `${part.filename}.pub`);
  try {
    await new Promise((resolve, reject) => {
      const out = createWriteStream(inputPath);
      out.on('error', reject);
      out.on('finish', resolve);
      out.end(part.data);
    });

    await convertWithLibreOffice(inputPath, dir);

    const produced = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith('.pdf'));
    if (produced.length === 0) {
      json(res, 422, {
        error: 'LibreOffice produced no PDF. The file may be damaged, password-protected, or not a Publisher layout.',
      });
      return;
    }
    const pdfPath = join(dir, produced[0]);
    const { size } = await stat(pdfPath);

    cors(res);
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Length': size,
      'Cache-Control': 'no-store',
    });
    const stream = createReadStream(pdfPath);
    stream.on('error', () => {
      if (!res.headersSent) json(res, 500, { error: 'Could not read the converted PDF.' });
      else res.destroy();
    });
    stream.pipe(res);
    // `rm` in the `finally` below waits for the stream, because `pipe` resolves the response, not the file.
  } catch (error) {
    json(res, 500, { error: error instanceof Error ? error.message : 'Conversion failed.' });
  } finally {
    // The stream may still be reading when this runs; `rm` is retried on close and errors are ignored.
    res.on('close', () => {
      void rm(dir, { recursive: true, force: true }).catch(() => {});
    });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`pub-converter listening on 0.0.0.0:${PORT} (libreoffice: ${LIBREOFFICE})`);
});
