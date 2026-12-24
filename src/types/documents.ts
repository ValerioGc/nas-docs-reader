export type DocumentError =
  'failed' | 'forbidden' | 'invalid' | 'missing' | 'not_pdf' | 'picker' | 'unavailable';

export interface RecentDocument {
  path: string;
  /** Moment of the last opening, in milliseconds. */
  openedAt: number;
}

/** Entry of the table of contents. */
export interface OutlineEntry {
  title: string;
  /** Destination inside the document, as PDF.js resolves it. */
  target: string | unknown[] | null;
  /** Address of a page outside the document. */
  url: string | null;
  /** Whether the document asks for its entries to be shown at once. */
  open: boolean;
  entries: OutlineEntry[];
}

export type Permission = 'print' | 'modify' | 'copy' | 'annotate' | 'forms';

export interface DocumentDetails {
  pages: number;
  /** Size of the first page, in points. */
  width: number;
  height: number;
  /** Size of the file, `null` when the server did not tell it. */
  bytes: number | null;
  version: string | null;
  title: string | null;
  author: string | null;
  subject: string | null;
  creator: string | null;
  producer: string | null;
  created: Date | null;
  modified: Date | null;
  /** What a protected document allows, `null` when it is not protected. */
  permissions: Record<Permission, boolean> | null;
}

export type SearchState = 'idle' | 'searching' | 'found' | 'none';

export interface SearchResult {
  state: SearchState;
  current: number;
  total: number;
}
