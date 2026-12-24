/** Longest path another application can ask to open. */
const MAX_LENGTH = 2048;

/** Last segment of a logical path. */
export function nameOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/** Logical path of the folder that holds a file. */
export function folderOf(path: string): string {
  return path.slice(0, path.lastIndexOf('/')) || '/';
}

/** Folder shown to the user, without the disk, which is only an identifier. */
export function folderLabel(path: string): string {
  return folderOf(path).split('/').filter(Boolean).slice(1).join(' / ');
}

export function isPdfPath(path: unknown): path is string {
  return (
    typeof path === 'string' &&
    path.startsWith('/') &&
    path.length <= MAX_LENGTH &&
    /\.pdf$/i.test(path)
  );
}
