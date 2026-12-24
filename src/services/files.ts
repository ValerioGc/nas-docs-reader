import { nameOf } from '@/utils/paths';

/** File Manager reads the files, so this application needs no access to the disks. */
const DOWNLOADS = '/apps/nas-file-manager/api/downloads';

/** Address of a file of the NAS, which answers to requests for a part of it too. */
export function fileUrl(path: string): string {
  return `${DOWNLOADS}?${new URLSearchParams({ path: path.replace(/^\/+/, '') })}`;
}

/** Saves a file of the NAS on the device. */
export function downloadFile(path: string) {
  const link = document.createElement('a');
  link.href = fileUrl(path);
  link.download = nameOf(path);
  link.click();
}
