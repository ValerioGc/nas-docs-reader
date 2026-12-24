import { vi } from 'vitest';
import type { Pdf } from '@/services/pdf';

/** A4, in points. */
export const SHEET = { width: 595, height: 842 };

interface Parts {
  pages?: number;
  outline?: unknown;
  info?: Record<string, unknown>;
  contentLength?: number | null;
  permissions?: Set<number> | null;
}

/** Stands in for a document read by PDF.js. */
export function fakePdf(parts: Parts = {}) {
  const drawn: number[] = [];
  const cancel = vi.fn();
  const cleanup = vi.fn();
  const pdf = {
    numPages: parts.pages ?? 3,
    fingerprints: ['fake'],
    getOutline: vi.fn(async () => parts.outline ?? null),
    getMetadata: vi.fn(async () => ({
      info: parts.info ?? {},
      contentLength: parts.contentLength ?? null,
    })),
    getPermissions: vi.fn(async () => parts.permissions ?? null),
    getPage: vi.fn(async (number: number) => ({
      getViewport: ({ scale }: { scale: number }) => ({
        width: SHEET.width * scale,
        height: SHEET.height * scale,
      }),
      render: () => {
        drawn.push(number);
        return { promise: Promise.resolve(), cancel };
      },
      cleanup,
    })),
  };
  return Object.assign(pdf as unknown as Pdf, { drawn, cancel, cleanup });
}
