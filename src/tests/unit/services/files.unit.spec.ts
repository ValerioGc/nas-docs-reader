import { afterEach, expect, it, vi } from 'vitest';
import { downloadFile, fileUrl } from '@/services/files';

afterEach(() => vi.restoreAllMocks());

it('reads the files through File Manager', () => {
  expect(fileUrl('/disk/a & b.pdf')).toBe(
    '/apps/nas-file-manager/api/downloads?path=disk%2Fa+%26+b.pdf',
  );
});

it('downloads a file with its own name', () => {
  const clicked: HTMLAnchorElement[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push(this);
  });
  downloadFile('/disk/docs/a.pdf');
  expect(clicked[0]?.download).toBe('a.pdf');
  expect(clicked[0]?.getAttribute('href')).toBe(fileUrl('/disk/docs/a.pdf'));
});
