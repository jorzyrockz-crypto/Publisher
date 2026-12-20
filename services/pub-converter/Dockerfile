# pub-converter — Microsoft Publisher (.pub) → PDF
#
# LibreOffice is the only widely available program that opens a .pub on Linux, and it is large: this image is about
# 700 MB. That is why the converter is a service and not a dependency of the app — the editor stays a static site, and
# the one heavy thing lives where an operator chose to run it.
FROM node:20-bookworm-slim

# `libreoffice-draw` is the smallest package that opens a Publisher (.pub) layout via libmspub and exports a PDF.
# `fontconfig` and the font families give it something to lay the document out with: without them LibreOffice renders
# in a fallback face and every metric in the document is wrong, which is exactly the failure the PDF importer is meant
# to avoid.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libreoffice-draw \
        fonts-dejavu-core \
        fonts-liberation \
        fontconfig \
    && fc-cache -f \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
COPY server.mjs ./

# Nobody needs to write into the image; the converter works in its own temporary directory.
USER node
ENV PORT=8080 \
    MAX_BYTES=67108864 \
    CONVERT_TIMEOUT_MS=120000

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.mjs"]
