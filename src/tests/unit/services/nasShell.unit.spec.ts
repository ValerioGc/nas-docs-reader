import { expect, it, vi } from 'vitest';
import { pickPdf } from '@/services/nasShell';

const pickFiles = vi.hoisted(() => vi.fn());
vi.mock('@valeriogc/nas-base-app', () => ({ createNasShell: () => ({ pickFiles }) }));

it('returns the chosen PDF or nothing when the choice is cancelled', async () => {
  pickFiles.mockResolvedValueOnce({ files: [{ path: '/disk/a.pdf' }], cancelled: false });
  expect(await pickPdf('/disk')).toBe('/disk/a.pdf');
  expect(pickFiles).toHaveBeenCalledWith(
    expect.objectContaining({ directory: '/disk', extensions: ['.pdf'] }),
  );
  pickFiles.mockResolvedValueOnce({ files: [], cancelled: true });
  expect(await pickPdf()).toBeNull();
});
