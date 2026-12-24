import { expect, it } from 'vitest';
import { folderLabel, folderOf, isPdfPath, nameOf } from '@/utils/paths';

it('splits a path into its name and its folder', () => {
  expect(nameOf('/disk/docs/a.pdf')).toBe('a.pdf');
  expect(folderOf('/disk/docs/a.pdf')).toBe('/disk/docs');
  expect(folderOf('/a.pdf')).toBe('/');
});

it('shows a folder without the identifier of the disk', () => {
  expect(folderLabel('/disk/docs/home/a.pdf')).toBe('docs / home');
  expect(folderLabel('/disk/a.pdf')).toBe('');
});

it.each([
  ['/disk/a.pdf', true],
  ['/disk/A.PDF', true],
  ['disk/a.pdf', false],
  ['/disk/a.txt', false],
  [`/${'a'.repeat(2048)}.pdf`, false],
  [null, false],
])('tells whether %s is a PDF of the NAS', (path, expected) => {
  expect(isPdfPath(path)).toBe(expected);
});
