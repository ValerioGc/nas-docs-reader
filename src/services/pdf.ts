// The compatible build of PDF.js, since tablets and phones often have an old browser.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&url';
import { fileUrl } from '@/services/files';
import type { DocumentDetails, DocumentError, OutlineEntry, Permission } from '@/types/documents';

export type Pdf = pdfjs.PDFDocumentProxy;

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Bytes asked for at a time. */
const CHUNK = 256 * 1024;

const STATUS_ERRORS: Record<number, DocumentError> = {
  403: 'forbidden',
  404: 'missing',
  502: 'unavailable',
  503: 'unavailable',
};

const PERMISSIONS: Record<Permission, number> = {
  print: pdfjs.PermissionFlag.PRINT,
  modify: pdfjs.PermissionFlag.MODIFY_CONTENTS,
  copy: pdfjs.PermissionFlag.COPY,
  annotate: pdfjs.PermissionFlag.MODIFY_ANNOTATIONS,
  forms: pdfjs.PermissionFlag.FILL_INTERACTIVE_FORMS,
};

export interface Opening {
  pdf: Promise<Pdf>;
  /** Tries a password, after `onPassword` asked for it. */
  answer: (password: string) => void;
  /** Stops the reading, or closes the document once it is open. */
  close: () => Promise<void>;
}

export function errorOf(reason: unknown): DocumentError {
  if (reason instanceof pdfjs.ResponseException) {
    return STATUS_ERRORS[reason.status] ?? 'failed';
  }
  return reason instanceof pdfjs.InvalidPDFException ? 'invalid' : 'failed';
}

/** Opens a PDF of the NAS, reading only the parts it needs. */
export function openPdf(path: string, onPassword: (wrong: boolean) => void): Opening {
  const data = new URL(import.meta.env.VITE_PDFJS_DATA, document.baseURI).href;
  const task = pdfjs.getDocument({
    url: fileUrl(path),
    rangeChunkSize: CHUNK,
    disableStream: true,
    disableAutoFetch: true,
    cMapUrl: `${data}cmaps/`,
    standardFontDataUrl: `${data}standard_fonts/`,
    wasmUrl: `${data}wasm/`,
    iccUrl: `${data}iccs/`,
  });
  let answer = (_password: string) => {};
  task.onPassword = (update: typeof answer, reason: number) => {
    answer = update;
    onPassword(reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD);
  };
  return {
    pdf: task.promise,
    answer: (password) => answer(password),
    close: () => task.destroy(),
  };
}

/** Draws a page on a canvas `width` pixels wide. */
export async function drawPage(
  pdf: Pdf,
  number: number,
  canvas: HTMLCanvasElement,
  { width, print = false, signal }: { width: number; print?: boolean; signal: AbortSignal },
) {
  const page = await pdf.getPage(number);
  signal.throwIfAborted();
  const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const drawing = page.render({ canvas, viewport, intent: print ? 'print' : 'display' });
  const stop = () => drawing.cancel();
  signal.addEventListener('abort', stop, { once: true });
  try {
    await drawing.promise;
  } finally {
    signal.removeEventListener('abort', stop);
    // The pictures of a page seen once would stay in memory as long as the document.
    page.cleanup();
  }
}

type RawOutline = Awaited<ReturnType<Pdf['getOutline']>>;

function outlineEntries(raw: RawOutline | null): OutlineEntry[] {
  return (raw ?? []).map(({ title, dest, url, count, items }) => ({
    title,
    target: dest,
    url,
    open: (count ?? 0) > 0,
    entries: outlineEntries(items),
  }));
}

/** Table of contents, empty when the document has none. */
export async function readOutline(pdf: Pdf): Promise<OutlineEntry[]> {
  return outlineEntries(await pdf.getOutline());
}

export async function readDetails(pdf: Pdf): Promise<DocumentDetails> {
  const [metadata, granted, page] = await Promise.all([
    pdf.getMetadata(),
    pdf.getPermissions(),
    pdf.getPage(1),
  ]);
  const info = metadata.info as Record<string, unknown>;
  const { contentLength } = metadata as { contentLength?: number | null };
  const { width, height } = page.getViewport({ scale: 1 });
  const text = (key: string) => {
    const value = info[key];
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  };
  const date = (key: string) => {
    const value = text(key);
    return value ? pdfjs.PDFDateString.toDateObject(value) : null;
  };
  const allowed = Object.fromEntries(
    Object.entries(PERMISSIONS).map(([name, flag]) => [name, granted?.has(flag) ?? true]),
  ) as Record<Permission, boolean>;
  return {
    pages: pdf.numPages,
    width,
    height,
    bytes: contentLength ?? null,
    version: text('PDFFormatVersion'),
    title: text('Title'),
    author: text('Author'),
    subject: text('Subject'),
    creator: text('Creator'),
    producer: text('Producer'),
    created: date('CreationDate'),
    modified: date('ModDate'),
    permissions: text('EncryptFilterName') ? allowed : null,
  };
}
