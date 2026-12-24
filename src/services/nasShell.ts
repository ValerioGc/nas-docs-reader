import { createNasShell } from '@valeriogc/nas-base-app';

/** Launcher bridge shared by the whole application. */
const shell = createNasShell();

// Largest browser timer delay, since choosing can take as long as the user needs.
const NO_TIMEOUT = 2147483647;

/** Asks for a PDF of the NAS. Resolves with `null` when the choice is cancelled. */
export async function pickPdf(directory?: string): Promise<string | null> {
  const { files } = await shell.pickFiles({
    directory,
    extensions: ['.pdf'],
    timeoutMs: NO_TIMEOUT,
  });
  return files[0]?.path ?? null;
}
