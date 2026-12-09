# pub-converter

Turns a Microsoft Publisher `.pub` into a PDF so StudioPress can import it.

The app does not read the `.pub` format itself. It posts the file here, takes the PDF back, and hands it to the importer
from the SVG & PDF release — so a converted publication arrives as real pages with editable text over a crisp page
picture, exactly like any other PDF.

```
.pub ──POST /convert/pub-to-pdf──▶ [this service] ──▶ .pdf ──▶ StudioPress importer
```

## Run it locally

```bash
cd services/pub-converter
docker build -t pub-converter .
docker run --rm -p 8080:8080 pub-converter
```

The first build installs LibreOffice and takes a few minutes; the image is around 700 MB. Start it, check it answers:

```bash
curl http://localhost:8080/healthz
# {"ok":true,"converter":"libreoffice","maxBytes":67108864}
```

## Point the app at it

Create `.env.local` in the repository root (it is already ignored by git):

```bash
VITE_PUB_CONVERTER_URL=http://localhost:8080
```

Restart `npm run dev`. In the editor, **File ▸ Open ▸ Import a file** now accepts `.pub`; choosing one shows
*Converting .pub file…* and then imports the pages. With no variable set the picker still lists `.pub` and explains
what to do instead — the feature is absent rather than broken.

`VITE_` variables are baked in at build time. A deployment that should accept `.pub` files must set
`VITE_PUB_CONVERTER_URL` **before** `npm run build`, and the converter must allow the app's origin (`CORS_ORIGIN`,
below).

## API

| method | path | body | answer |
|---|---|---|---|
| `POST` | `/convert/pub-to-pdf` | `multipart/form-data`, one part named `file` | `application/pdf` |
| `GET` | `/healthz` | — | `{ ok, converter, maxBytes }` |

Failures answer with JSON `{ "error": "…" }` and a status the app turns into a sentence:

| status | when |
|---|---|
| `400` | not multipart, no `file` part, or an interrupted upload |
| `413` | larger than `MAX_BYTES` |
| `415` | the file does not start with the OLE2 signature, so it is not a `.pub` |
| `422` | LibreOffice opened it but produced no PDF (damaged, encrypted, or not a layout) |
| `500` | LibreOffice could not be started, or exited non-zero |

## Configuration

| variable | default | what it does |
|---|---|---|
| `PORT` | `8080` | port to listen on |
| `MAX_BYTES` | `67108864` (64 MB) | largest upload accepted, enforced while the body streams |
| `CONVERT_TIMEOUT_MS` | `120000` | how long one conversion may take before LibreOffice is killed |
| `LIBREOFFICE_BIN` | `libreoffice` | the binary, if it is somewhere unusual |
| `CORS_ORIGIN` | `*` | the origin allowed to call the service from a browser |

Set `CORS_ORIGIN` to the app's own origin in production. The service has no authentication: it converts a file that
starts with the OLE2 signature and nothing else, which is enough to stop it being a general document converter, but it
is not an authorisation story — put it behind whatever the rest of the deployment is behind.

## Notes for whoever operates it

- **It is stateless.** Each request gets a private `mkdtemp` directory that is removed when the response closes, and
  each conversion gets its own LibreOffice profile — two conversions sharing one profile deadlock on its lock file.
- **It is CPU-bound and slow.** Publisher layouts with many placed images take seconds; the app's own timeout is
  two minutes. Run it on a box with a core or two to spare, and do not put it behind a request timeout shorter than
  `CONVERT_TIMEOUT_MS`.
- **It is not the only route.** Anyone can open a `.pub` in Microsoft Publisher and save it as PDF, and that file
  imports today with no service at all. Both the README and the in-app message say so, because that is the answer
  when the converter is unavailable.

## Why LibreOffice

It is the only program that opens a `.pub` on Linux that is packaged and maintained, it is in Debian and Ubuntu, and
it is the same engine behind most "convert my Publisher file" services. Microsoft Publisher itself would render more
faithfully and cannot be installed in a container.
