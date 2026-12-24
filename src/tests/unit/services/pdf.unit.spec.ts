import { beforeEach, expect, it, vi } from 'vitest';
import { drawPage, errorOf, openPdf, readDetails, readOutline } from '@/services/pdf';
import { fakePdf } from '@tests/helpers/pdf';
import { InvalidPDFException, ResponseException, tasks } from '@tests/helpers/pdfjs';

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => import('@tests/helpers/pdfjs'));

beforeEach(() => {
  tasks.length = 0;
});

it('opens a document and passes the passwords on', async () => {
  const onPassword = vi.fn();
  const opening = openPdf('/disk/a.pdf', onPassword);
  const [task] = tasks;
  expect(task?.options.url).toBe('/apps/nas-file-manager/api/downloads?path=disk%2Fa.pdf');
  expect(task?.options.cMapUrl).toMatch(/^http.*\/assets\/pdfjs-[\d.]+\/cmaps\/$/);

  opening.answer('too early');
  task?.ask(1);
  opening.answer('wrong');
  task?.ask(2);
  opening.answer('right');
  expect(onPassword.mock.calls).toEqual([[false], [true]]);
  expect(task?.passwords).toEqual(['wrong', 'right']);

  const pdf = fakePdf();
  task?.resolve(pdf);
  expect(await opening.pdf).toBe(pdf);
  await opening.close();
  expect(task?.destroyed).toBe(true);
});

it.each([
  [new ResponseException(403), 'forbidden'],
  [new ResponseException(404), 'missing'],
  [new ResponseException(502), 'unavailable'],
  [new ResponseException(500), 'failed'],
  [new InvalidPDFException(), 'invalid'],
  [new Error('other'), 'failed'],
])('names the reason of a failure', (reason, code) => {
  expect(errorOf(reason)).toBe(code);
});

it('draws a page as wide as asked', async () => {
  const pdf = fakePdf();
  const canvas = document.createElement('canvas');
  await drawPage(pdf, 2, canvas, { width: 1190, signal: new AbortController().signal });
  expect([canvas.width, canvas.height]).toEqual([1190, 1684]);
  expect(pdf.drawn).toEqual([2]);
  expect(pdf.cleanup).toHaveBeenCalledTimes(1);
});

it('stops a drawing nobody needs any more', async () => {
  const pdf = fakePdf();
  const canvas = document.createElement('canvas');
  const drawing = new AbortController();
  const page = await pdf.getPage(1);
  let fail = (_reason: unknown) => {};
  page.render = () =>
    ({
      promise: new Promise((_, reject) => {
        fail = reject;
      }),
      cancel: () => fail(new Error('cancelled')),
    }) as never;
  vi.mocked(pdf.getPage).mockResolvedValue(page);

  const drawn = drawPage(pdf, 1, canvas, { width: 100, print: true, signal: drawing.signal });
  await Promise.resolve();
  await Promise.resolve();
  drawing.abort();
  await expect(drawn).rejects.toThrow('cancelled');
  expect(pdf.cleanup).toHaveBeenCalledTimes(1);
  await expect(drawPage(pdf, 1, canvas, { width: 1, signal: drawing.signal })).rejects.toThrow();
});

it('reads the table of contents', async () => {
  const inner = { title: 'Inner', dest: 'name', url: null, items: [] };
  const outline = [
    { title: 'Outer', dest: [1], url: null, count: 1, items: [inner] },
    { title: 'Site', dest: null, url: 'https://example.org/', count: -1, items: [] },
  ];
  expect(await readOutline(fakePdf({ outline }))).toEqual([
    {
      title: 'Outer',
      target: [1],
      url: null,
      open: true,
      entries: [{ title: 'Inner', target: 'name', url: null, open: false, entries: [] }],
    },
    { title: 'Site', target: null, url: 'https://example.org/', open: false, entries: [] },
  ]);
  expect(await readOutline(fakePdf())).toEqual([]);
});

it('reads the details of a document, leaving out what it does not say', async () => {
  const info = { PDFFormatVersion: '1.7', Title: ' Guide ', Author: ' ', CreationDate: 'D:2024' };
  const details = await readDetails(fakePdf({ info, contentLength: 2048 }));
  expect(details).toMatchObject({
    pages: 3,
    width: 595,
    bytes: 2048,
    version: '1.7',
    title: 'Guide',
    author: null,
    modified: null,
    permissions: null,
  });
  expect(details.created?.getUTCFullYear()).toBe(2024);
});

it('tells what a protected document allows', async () => {
  const info = { EncryptFilterName: 'Standard' };
  const limited = await readDetails(fakePdf({ info, permissions: new Set([0x04]) }));
  expect(limited.permissions).toEqual({
    print: true,
    modify: false,
    copy: false,
    annotate: false,
    forms: false,
  });
  const free = await readDetails(fakePdf({ info }));
  expect(Object.values(free.permissions ?? {})).toEqual([true, true, true, true, true]);
});
