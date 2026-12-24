# Development of nas-docs-reader

The Vue/TypeScript UI is in `src/` and the Rust/Axum backend is in `backend/`. The shared scripts are in the library `@valeriogc/nas-base-app`, while manifest and version are in `nas-app.json`, `package.json` and the Cargo metadata. `src/assets/logo.svg` is the source of the logo and the UI icons are in `src/assets/icons/`.

## Conventions

Use the Composition API with `<script setup lang="ts">`, imports through the `@/` alias, scoped SFC styles, CSS names with `_` and UI texts in the catalogues `src/i18n/locales/en.ts` and `it.ts`. Code, method names, test descriptions, this document and the README are in English. The NAS theme comes from the context of the iframe, and palette, SCSS partials and shared components come from `@valeriogc/nas-base-app`. `src/services/nasShell.ts` adapts the answers of the bridge to the screens and `src/composables/useNasLauncherContext.ts` binds it to the catalogue of the app. The form fields share the `%field_control` placeholder of `src/styles/global.scss`.

The FE tests are in `src/tests/unit`, `component`, `scripts` and `e2e`, with sub-paths mirroring `src/`, and `src/tests/helpers` holds the stand-ins for PDF.js, which needs a real browser. The Rust tests are in `backend/tests`. The E2E tests start the real backend on a temporary database (`playwright.config.ts`), answer for File Manager and read the two documents of `src/tests/e2e/fixtures` with the real PDF.js. The password of `locked.pdf` is `garden`.

## Interface

- `services/pdf.ts` is the only access to the documents. It opens them, draws a page on a canvas and reads contents and details.
- `services/files.ts` gives the address of a file in File Manager. PDF.js asks for 256 KB at a time and only for the parts it needs.
- `composables/useDocument.ts` holds the document on screen. A new one takes its place only once it can be read, and an answer to a request replaced by another is dropped.
- `composables/usePdfViewer.ts` drives the `PDFViewer` of PDF.js, which draws only the pages in view, with zoom, search and links.
- `composables/usePrint.ts` draws the chosen pages as JPEG pictures at 150 dots per inch beside the application, and `styles/_print.scss` shows only them to the printer.
- `composables/useRecent.ts` keeps the recent documents in a document of the backend.

## PDF.js

The application uses the compatible build of `pdfjs-dist` (`legacy/`), since tablets and phones often have an old browser. It is loaded with the first document.

- The character maps, fonts and decoders are copied by the `pdfjsAssets` plugin of `vite.config.common.ts` into `assets/pdfjs-<version>/`, and read only when a document needs them. The folder carries the version because the browser keeps `assets/` for good.
- The interpreter for the scripts of a document is left out of the package.
- `styles/_pdf.scss` is a reduced copy of `legacy/web/pdf_viewer.css`. Compare the two when `pdfjs-dist` is updated.

## Backend

The backend serves the interface and `/health`, and `documents.rs` keeps the recent documents. It has no access to the disks.

The interface is sent with a content policy, `CONTENT_POLICY` in `main.rs`, so that a script slipped in by a document is not run and nothing is loaded from another site. A new source of scripts, pictures or data has to be added there. The policy is not applied by the development server, so a change of this kind is tried with the backend.

## Dependencies and shared library

Dependencies, lockfiles and the use of `@valeriogc/nas-base-app` follow the section "For the
applications" of `DEVELOPMENT.md` in nas-base-app. In short, run `pnpm run lock:npm` after
`pnpm add`, `update` or `remove`, and keep a token with `read:packages` in `~/.npmrc` to install
the library.

## Checks

```bash
pnpm install
pnpm run format:check
pnpm run lint
pnpm run type-check
pnpm test
pnpm run test:e2e
pnpm run test:coverage
cargo fmt --manifest-path backend/Cargo.toml --all --check
cargo clippy --manifest-path backend/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path backend/Cargo.toml
pnpm run nas:package
pnpm run nas:test
```

`pnpm run format` applies Prettier, ESLint and the spacing of the components, while `pnpm run format:sfc` runs only the last step. The E2E tests start their own Vite on port 14233 and Axum on `nas-docs-reader-e2e.sock`, with a temporary database, and never reuse a development server. `release:merge` creates commit and tag, so try it only in an isolated temporary Git repository.

The package must work even when moved out of the checkout, so do not reference `external-apps/` or files of the launcher. For the full contract see [APPS.md](APPS.md).
