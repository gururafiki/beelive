# The website and its numbers in one small image. From the folder of the project: docker build -f deploy/Dockerfile .

# tables/ → dist/, the numbers that the app loads
FROM ghcr.io/astral-sh/uv:python3.13-trixie-slim AS numbers
WORKDIR /beelive
COPY pyproject.toml uv.lock ./
COPY pipeline pipeline
COPY tables tables
RUN uv run --frozen --no-dev beelive build

FROM node:24-slim AS website
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN mkdir public && npm ci  # this also puts a file of the map into public/
COPY app .
RUN npm run build -- --output-dir /site
COPY --from=numbers /beelive/dist /site/data
# Every file is there twice, as it is and compressed, so that the server never has to do that. And the version, to see what is online.
ARG VERSION=none
RUN echo "$VERSION" > /site/version.txt && find /site -type f ! -name "*.png" -exec gzip -9 --keep {} +

FROM nginx:1.31-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=website /site /usr/share/nginx/html
HEALTHCHECK --interval=10s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1/version.txt
