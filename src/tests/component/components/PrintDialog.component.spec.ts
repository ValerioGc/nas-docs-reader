import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { ref } from 'vue';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PrintDialog from '@/components/dialogs/PrintDialog.vue';
import { byId, click, exists, mountInPage, submit, type } from '@tests/component/helpers/mount';
import { fakePdf } from '@tests/helpers/pdf';

const ready = ref<number | null>(null);
const failed = ref(false);
const print = vi.fn();
const stop = vi.fn();
vi.mock('@/composables/usePrint', () => ({ usePrint: () => ({ ready, failed, print, stop }) }));

let wrapper: VueWrapper;
beforeEach(() => {
  ready.value = null;
  failed.value = false;
  print.mockReset().mockResolvedValue(true);
  wrapper = mountInPage(PrintDialog, { pdf: fakePdf({ pages: 5 }) });
});
afterEach(() => wrapper.unmount());

const alert = () => document.querySelector('[role="alert"]')?.textContent?.trim();

it('prints every page unless a range is chosen', async () => {
  await submit('print_start');
  expect(print).toHaveBeenLastCalledWith(1, 5);
  expect(byId('print_cancel').textContent?.trim()).toBe('Chiudi');
  await type('print_from', '2');
  await type('print_to', '3');
  await submit('print_start');
  expect(print).toHaveBeenLastCalledWith(2, 3);
});

it.each([
  ['0', '3'],
  ['4', '3'],
  ['1', '6'],
  ['', '3'],
])('refuses the pages from %s to %s', async (from, to) => {
  await type('print_from', from);
  await type('print_to', to);
  await submit('print_start');
  expect(print).not.toHaveBeenCalled();
  expect(alert()).toBe('Le pagine devono essere comprese tra 1 e 5.');
});

it('shows the progress and stops when it is cancelled', async () => {
  ready.value = 2;
  await flushPromises();
  expect(byId('print_progress').textContent).toContain('2 di 5');
  await submit('print_start');
  expect(print).not.toHaveBeenCalled();
  await click('print_cancel');
  expect(stop).toHaveBeenCalled();
  expect(wrapper.emitted('close')).toHaveLength(1);
});

it('tells when the pages cannot be printed', async () => {
  failed.value = true;
  await flushPromises();
  expect(alert()).toBe('Le pagine non possono essere stampate.');
  expect(exists('print_progress')).toBe(false);
});
