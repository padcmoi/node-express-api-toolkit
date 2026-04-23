# POC Usage

The repo includes a POC app at `poc/` that shows starter-style initialization with `install.*`.

## Run

```bash
cd poc
npm i
npm run dev
```

## Endpoints

- `GET /` health route
- `GET /hello` demo route
- `GET /metrics` prom metrics (enabled in POC)

## What the POC demonstrates

- One entrypoint for setup (`install.*`) instead of importing separate installer functions.
- CORS included in the same install namespace (`install.cors`).
- A bootstrap initializer flow equivalent to starter-template ordering.
- Service-driven runtime config injection through `configureToolkitConfig(...)`.
