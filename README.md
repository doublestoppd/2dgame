# Echoes of Aldermere

Browser-first, original top-down 2D action-adventure with an integrated map editor.
Design reference: `docs/design/`.

## Commands

```
npm install          # once
npm run dev          # game at http://localhost:5173/ , editor at /editor.html
npm test             # unit tests (Vitest)
npm run build        # type-check + static build into dist/
npm run preview      # serve dist/ locally
```

## GitHub Pages

`.github/workflows/pages.yml` tests, builds and publishes `dist/` on every push to the
default branch. One-time setup: repository **Settings > Pages > Source: GitHub Actions**.
All URLs in the build are relative, so it works under `https://<user>.github.io/<repo>/`.
