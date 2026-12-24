/** Stands in for `pdfjs-dist/legacy/build/pdf.mjs`, which needs a real browser. */
import { fakePdf } from '@tests/helpers/pdf';

export const GlobalWorkerOptions = { workerSrc: '' };
export const PasswordResponses = { NEED_PASSWORD: 1, INCORRECT_PASSWORD: 2 };
export const PermissionFlag = {
  PRINT: 0x04,
  MODIFY_CONTENTS: 0x08,
  COPY: 0x10,
  MODIFY_ANNOTATIONS: 0x20,
  FILL_INTERACTIVE_FORMS: 0x100,
};

export class ResponseException extends Error {
  constructor(readonly status: number) {
    super('response');
  }
}

export class InvalidPDFException extends Error {}

export const PDFDateString = {
  toDateObject: (text: string) => new Date(`${text.slice(2, 6)}-01-01T00:00:00Z`),
};

interface TouchOptions {
  onPinching: (origin: number[], before: number, now: number, x: number, y: number) => void;
  onPanning: (x: number, y: number) => void;
}

export const touches: TouchOptions[] = [];

export class TouchManager {
  constructor(options: TouchOptions) {
    touches.push(options);
  }

  destroy() {}
}

export interface Task {
  options: { url: string; cMapUrl: string };
  destroyed: boolean;
  passwords: string[];
  onPassword: (answer: (password: string) => void, reason: number) => void;
  resolve: (pdf?: unknown) => void;
  reject: (reason: unknown) => void;
  promise: Promise<unknown>;
  destroy: () => Promise<void>;
  /** Asks for the password as PDF.js does. */
  ask: (reason: number) => void;
}

/** Documents asked for, which a test answers when it wants. */
export const tasks: Task[] = [];

export function getDocument(options: Task['options']): Task {
  let resolve: Task['resolve'] = () => {};
  let reject: Task['reject'] = () => {};
  const promise = new Promise<unknown>((done, fail) => {
    resolve = (pdf = fakePdf()) => done(pdf);
    reject = fail;
  });
  const task: Task = {
    options,
    destroyed: false,
    passwords: [],
    onPassword: () => {},
    resolve,
    reject,
    promise,
    destroy: async () => {
      task.destroyed = true;
      reject(new Error('Loading aborted'));
    },
    ask: (reason) => task.onPassword((password) => task.passwords.push(password), reason),
  };
  tasks.push(task);
  return task;
}
