# nas-docs-reader

External application for the NAS launcher that reads the PDF documents of the NAS, on a computer and
on a phone. It opens one document at a time and never changes it.

- The start page opens a document with the file picker of the NAS and lists the last ten opened, which every device shares. An entry can be removed, and the whole list cleared.
- A double click on a PDF in File Manager opens it here. Opening another document takes the place of the one on screen, once it can be read.
- The panel shows the thumbnails of the pages and, when the document has one, its table of contents. On a phone it opens over the pages and closes with the choice.
- The page can be written in its field. The zoom follows the window or takes a fixed value, also with `Ctrl` and the wheel or by pinching.
- The search highlights every result and goes through them. Links inside the document lead to their page, and the external ones open in a new tab.
- A document protected by a password asks for it. The password is never stored.
- Print takes a range of pages and hands them to the print dialog of the browser. Download saves the file on the device.
- The information window shows size, page size, PDF version, title, author, dates, protection and the permissions the document states.

`Ctrl+O` opens a document, `Ctrl+F` searches, `Ctrl+P` prints, `Ctrl` with `+`, `-` and `0` changes
the zoom, also with `Cmd`. The arrows, `Home` and `End` move through the pages.

The fields of a form are shown and cannot be filled in. The scripts inside a document are never run.

## Local start

Requires Node.js 24, pnpm and Rust/Cargo.

```bash
pnpm install
pnpm run build
pnpm run backend:dev
```

In a second terminal:

```bash
pnpm run dev
```

Vite serves the UI on `http://127.0.0.1:1420/`. The backend serves the interface, `/health` and the
list of the recent documents. The documents and the picker come from the launcher and File Manager,
so outside the launcher only the start page works.

For structure, tests and checks see [DEVELOPMENT.md](DEVELOPMENT.md). The contract with the launcher
is in [APPS.md](APPS.md); packaging and release are in [NAS.md](NAS.md).
