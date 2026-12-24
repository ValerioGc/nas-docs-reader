import { expect, it } from 'vitest';
import { isEditing } from '@/utils/focus';

it('recognizes the elements that take the keys', () => {
  expect(isEditing(document.createElement('input'))).toBe(true);
  expect(isEditing(document.createElement('div'))).toBe(false);
  expect(isEditing(window)).toBe(false);
});
