import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { expect } from 'vitest';

export function mountInPage(component: Parameters<typeof mount>[0], props = {}): VueWrapper {
  return mount(component, { props, attachTo: document.body }) as VueWrapper;
}

export function byId(testid: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
  expect(element, testid).not.toBeNull();
  return element as HTMLElement;
}

export const exists = (testid: string) =>
  document.querySelector(`[data-testid="${testid}"]`) !== null;

export async function click(testid: string) {
  byId(testid).click();
  await flushPromises();
}

export async function type(testid: string, value: string) {
  const field = byId(testid) as HTMLInputElement;
  field.value = value;
  field.dispatchEvent(new Event('input'));
  await flushPromises();
}

export async function choose(testid: string, value: string) {
  const field = byId(testid) as HTMLSelectElement;
  field.value = value;
  field.dispatchEvent(new Event('change'));
  await flushPromises();
}

export async function submit(testid: string) {
  const form = (byId(testid) as HTMLButtonElement).form;
  form?.dispatchEvent(new Event('submit', { cancelable: true }));
  await flushPromises();
}

export const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = window) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
