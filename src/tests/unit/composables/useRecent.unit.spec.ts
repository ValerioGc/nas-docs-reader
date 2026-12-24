import { flushPromises } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';

const saved = [
  { path: '/disk/a.pdf', openedAt: 1 },
  { path: '/disk/b.pdf', openedAt: 2 },
];

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(saved))),
  );
});

async function open() {
  const { parseRecent, useRecent } = await import('@/composables/useRecent');
  return { parseRecent, ...useRecent() };
}

it('keeps only what can be opened again', async () => {
  const { parseRecent } = await open();
  expect(parseRecent(null)).toEqual([]);
  expect(
    parseRecent([null, { path: '/a.txt', openedAt: 1 }, { path: '/a.pdf' }, { ...saved[0], x: 1 }]),
  ).toEqual([saved[0]]);
  expect(parseRecent(Array.from({ length: 20 }, () => saved[0]))).toHaveLength(10);
});

it('puts the last document first, once the saved ones are known', async () => {
  const { recent, remember, forget, clear } = await open();
  await remember('/disk/b.pdf');
  expect(recent.value.map(({ path }) => path)).toEqual(['/disk/b.pdf', '/disk/a.pdf']);
  await remember('/disk/c.pdf');
  forget('/disk/b.pdf');
  await flushPromises();
  expect(recent.value.map(({ path }) => path)).toEqual(['/disk/c.pdf', '/disk/a.pdf']);
  clear();
  expect(recent.value).toEqual([]);
});
