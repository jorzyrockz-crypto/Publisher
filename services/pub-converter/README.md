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

Restart `npm run dev`. **File ▸ Open ▸ Import a file** is now labelled *Import SVG, PDF or .pub*, and choosing a
`.pub` shows *Converting .pub file…* and then imports the pages.

With no variable set the picker does not offer `.pub` at all: the button reads *Import SVG or PDF*, the file dialog
stops listing the extension, and the command palette agrees with both. That is the feature being **absent** rather than
broken — a picker that offers a format and then explains it cannot take it has moved the problem one step further from
the thing that can fix it. Typing a `.pub` name by hand still reaches the explanation.

### Deploying it

`VITE_` variables are baked in at build time, so naming the converter in `.env.local` does nothing for a deploy. For the
GitHub Pages build, set a **repository variable** (Settings ▸ Secrets and variables ▸ Actions ▸ Variables):

```
VITE_PUB_CONVERTER_URL = https://your-converter.example.com
```

`deploy.yml` passes it to `npm run build`. It is read from `vars` and not `secrets` on purpose: it is a public URL, it
appears verbatim in the shipped JavaScript, and a secret would give a false sense of what is protected. Leaving it unset
is a supported state — the deployed build is an SVG/PDF importer and says so.

The converter must also allow the app's origin (`CORS_ORIGIN`, below), and be reachable over **https** from a page served
over https, or the browser blocks the request before it is ever sent.

#### Option A: Fly.io (scale-to-zero)

A ready-to-use `fly.toml` sits beside this README. From `services/pub-converter`:

```bash
fly launch --copy-config --no-deploy
fly secrets set CORS_ORIGIN=https://<your-user>.github.io
fly deploy
```

#### Option B: Google Cloud Run (scale-to-zero)

From `services/pub-converter`:

```bash
gcloud run deploy pub-converter \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --timeout 150 \
  --set-env-vars CORS_ORIGIN=https://<your-user>.github.io
```

Then copy the printed HTTPS service URL into the `VITE_PUB_CONVERTER_URL` GitHub repository variable and re-run the
GitHub Pages deploy workflow.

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
- **It is not the only route.** Because Microsoft Publisher is discontinued, anyone can open a `.pub` in the free
  **LibreOffice Draw** desktop app (`File → Export as PDF`), and that PDF imports today with no service at all. Both
  the README and the in-app message say so, because that is the answer when the converter is unavailable.

## Why LibreOffice

It is the only program that opens a `.pub` on Linux that is packaged and maintained, it is in Debian and Ubuntu, and
it is the same engine behind most "convert my Publisher file" services. Microsoft Publisher itself would render more
faithfully and cannot be installed in a container.
