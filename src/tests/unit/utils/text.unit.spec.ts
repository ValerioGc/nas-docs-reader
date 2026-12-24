import { expect, it } from 'vitest';
import { fill } from '@/utils/text';

it('fills the known placeholders and leaves the others', () => {
  expect(fill('{current} of {total} {other}', { current: 0, total: 3 })).toBe('0 of 3 {other}');
});
