# Bing Auto Search for Microsoft Rewards

Browser-based Bing search automation to earn Microsoft Rewards points.

> This project is not affiliated with Microsoft, Rewards, Bing or Edge.

## Development

This project uses [Bun](https://bun.com).

Install dependencies:

```bash
bun install
```

Run the development server:

```bash
bun run dev
```

Open `http://localhost:3000`.

To type check:

```bash
bun run typecheck
```

## Build

Compile the TypeScript sources into a browser bundle:

```bash
bun run build
```

This generates `js/main.js`, which is versioned so the site can be served as
static files (including from a subdirectory). Remember to run `bun run build`
and commit the updated `js/main.js` whenever anything in `src/` changes.

## Project structure

- `index.html` — page markup and settings dialog.
- `css/style.css` — styles.
- `src/` — TypeScript source modules.
- `js/main.js` — generated browser bundle.
- `server.ts` — development server that bundles `src/main.ts` on request.
