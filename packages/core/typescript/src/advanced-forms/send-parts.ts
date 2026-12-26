/*
  One file to the server, in parts. This speaks tus 1.0.0 (https://tus.io), its core with creation,
  creation-with-upload and termination:

    POST   the address of the page   Upload-Length, Upload-Metadata   201, Location, Upload-Offset
    HEAD   the address of the upload                                  200, Upload-Offset, Upload-Length
    PATCH  the address of the upload Upload-Offset and the bytes      200 or 204, Upload-Offset
    DELETE the address of the upload                                  204

  The parts of a file go one after the other, so what the server has is always one piece from the
  start of the file, and one number says how far it is.
*/
import { digest } from '../digest.js';

export interface RequestSettings {
  headers: Headers;
  credentials: boolean;
}

export type TransferState = 'sending' | 'again' | 'offline';
interface Transfer {
  url: string;
  known?: string;
  partSize: number;
  fresh?: boolean;
  signal: AbortSignal;
  settings(): RequestSettings;
  progress(bytes: number): void;
  state(value: TransferState): void;
  place(url: string | undefined): void;
}

interface RequestOptions extends RequestSettings {
  method: 'HEAD' | 'POST' | 'PATCH' | 'DELETE';
  url: string;
  body?: ArrayBuffer;
  signal?: AbortSignal;
  progress?(bytes: number): void;
}

const PART = 'application/offset+octet-stream';
const PREFIX = 'fui-upload:';
/** For how long a browser remembers what it has not finished. */
const KEEP = 7 * 24 * 60 * 60 * 1000;
/** No byte has left for so long, or no answer has come: the connection is dead and nobody told us. */
const STALLED = 30_000;
const SILENT = 120_000;
/** So often in a row nothing gets through before a person is asked. It takes about a minute. */
const TRIES = 7;
const LEAST = 256 * 1024;

/** The server does not want it. Its own sentence is in `message`, if it sent one. */
export class Refused extends Error {
  declare readonly status: number;
  constructor(request: XMLHttpRequest) {
    const { status, responseText } = request;
    const plain = /^text\/plain/i.test(request.getResponseHeader('Content-Type') ?? '');
    super(plain && responseText.length < 200 ? responseText.trim() : '');
    this.status = status;
  }
}
/** The file is not the one that was chosen: it was saved again or moved away. */
export class Changed extends Error {}
/** It can work the next time. */
export class Again extends Error {
  declare readonly after: number;
  /** `after` is the time in milliseconds that the server asks for. */
  constructor(after = 0) {
    super();
    this.after = after;
  }
}
/** What a server asks for: a number of seconds, or a moment by its own clock. */
function pauseOf(reply: XMLHttpRequest) {
  const after = reply.getResponseHeader('Retry-After');
  const seconds = Number(after);
  const time = Number.isNaN(seconds)
    ? Date.parse(after!) - (Date.parse(reply.getResponseHeader('Date') ?? '') || Date.now())
    : seconds * 1000;
  // A timer cannot be longer, and one that is ends at once.
  return Math.min(Math.max(time, 0) || 0, 2 ** 31 - 1);
}

/** XMLHttpRequest, because only this one tells how much of a body has left. */
function ask({ method, url, headers, credentials, body, signal, progress }: RequestOptions) {
  return new Promise<XMLHttpRequest>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const request = new XMLHttpRequest();
    let timer: number;
    const stop = () => request.abort();
    const watch = (time: number) => {
      clearTimeout(timer);
      timer = setTimeout(stop, time);
    };
    request.open(method, url);
    request.withCredentials = credentials;
    for (const [name, value] of headers) request.setRequestHeader(name, value);
    if (body?.byteLength) {
      request.upload.addEventListener('progress', ({ loaded }) => {
        watch(STALLED);
        progress?.(loaded);
      });
      request.upload.addEventListener('load', () => watch(SILENT));
    }
    request.addEventListener('loadend', () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      removeEventListener('offline', stop);
      if (signal?.aborted) reject(signal.reason);
      else if (request.status) resolve(request);
      else reject(new Again());
    });
    signal?.addEventListener('abort', stop);
    addEventListener('offline', stop);
    // An empty one asks for the last answer, and the server may still be busy with the file.
    watch(body?.byteLength === 0 ? SILENT : STALLED);
    request.send(body ?? null);
  });
}

/** Waits, until the connection comes back or somebody calls it off. */
const rest = (time: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const over = () => {
      clearTimeout(timer);
      removeEventListener('online', over);
      signal.removeEventListener('abort', over);
      if (signal.aborted) reject(signal.reason);
      else resolve();
    };
    const timer = setTimeout(over, time);
    addEventListener('online', over);
    signal.addEventListener('abort', over);
    if (signal.aborted) over();
  });

/**
 * What this file is remembered by. One that the page has made itself has a new date each time, so
 * its content counts: the start and the end of it, which are different when a picture is.
 */
async function nameOf(file: File, url: string, fresh?: boolean) {
  const { name, size, type, lastModified } = file;
  const facts = [url, name, size, type];
  if (fresh)
    for (const piece of [file.slice(0, 1e6), file.slice(-1e6)])
      facts.push(digest(new Uint8Array(await piece.arrayBuffer())));
  else facts.push(lastModified);
  return PREFIX + digest(JSON.stringify(facts));
}

/** Where unfinished files are, by their names. A browser that keeps nothing just starts anew. */
const memory = {
  get(name: string): string | undefined {
    try {
      const { url, at } = JSON.parse(localStorage.getItem(name)!);
      return Date.now() - at < KEEP ? url : undefined;
    } catch {
      return undefined;
    }
  },
  set(name: string, url: string) {
    try {
      memory.names().forEach(memory.forget);
      localStorage.setItem(name, JSON.stringify({ url, at: Date.now() }));
    } catch {
      // Full, or switched off.
    }
  },
  forget(name: string) {
    try {
      localStorage.removeItem(name);
    } catch {
      // Switched off.
    }
  },
  /** The names of one address, or of every one that is too old. */
  names: (url?: string) =>
    Object.keys(localStorage).filter((name) => name.startsWith(PREFIX) && memory.get(name) === url),
};

/** Holds a name until `signal` ends, or says that another row or another tab sends this file now. */
const hold = (name: string, signal: AbortSignal) =>
  new Promise<boolean>((resolve) => {
    if (!navigator.locks) return resolve(true);
    navigator.locks
      .request(name, { ifAvailable: true }, (lock) => {
        resolve(Boolean(lock));
        if (lock && !signal.aborted)
          return new Promise<Event>((done) => signal.addEventListener('abort', done));
      })
      .catch(() => resolve(true));
  });

const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

/**
 * Sends a file and returns what the server calls it: the text of its last answer, or else the
 * address of the upload. It goes on where an earlier attempt has stopped, also one before a reload.
 *
 * `settings()` returns the headers and credentials of the page for each request. `progress` hears of
 * the bytes that are there, `state` of 'again' and 'offline' while it waits, and of 'sending'.
 * `place` hears of the address of the upload, which is `known` when it goes on after a pause.
 */
export async function sendParts(
  file: File,
  { url, known, partSize, fresh, signal, settings, progress, state, place }: Transfer,
): Promise<string> {
  const total = file.size;
  const life = new AbortController();
  signal.addEventListener('abort', () => life.abort());
  let name: string | undefined;
  try {
    name = await nameOf(file, url, fresh);
  } catch {
    throw new Changed();
  }
  if (!(await hold(name, life.signal))) name = undefined;
  signal.throwIfAborted();

  // A browser that keeps nothing, or the same file in two rows, has only the known one.
  let address = known ?? (name && memory.get(name));
  // How much the server has. It is asked whenever that is not certain.
  let offset: number | undefined;
  // What it said when the last byte had come.
  let answer: string | undefined;
  let size = partSize;
  // A small file goes with the first request.
  let whole = total <= size;
  let most = -1;
  let tries = 0;

  const request = (
    method: RequestOptions['method'],
    headers: Record<string, string> = {},
    body?: ArrayBuffer,
  ) => {
    const { credentials, headers: all } = settings();
    all.set('Tus-Resumable', '1.0.0');
    for (const [key, value] of Object.entries(headers)) all.set(key, value);
    const sent = offset ?? 0;
    return ask({
      ...{ method, url: address ?? url, headers: all, credentials, body, signal },
      progress(loaded) {
        state('sending');
        progress(Math.min(total, sent + loaded));
      },
    });
  };
  async function read(from: number, to: number) {
    const piece = await file
      .slice(from, to)
      .arrayBuffer()
      .catch(() => undefined);
    signal.throwIfAborted();
    if (piece?.byteLength !== to - from) throw new Changed();
    return piece;
  }
  const isFine = ({ status }: XMLHttpRequest) => status >= 200 && status < 300;
  function judge(reply: XMLHttpRequest) {
    const { status } = reply;
    if (isFine(reply)) return;
    if (status >= 500 || [408, 409, 423, 425, 429].includes(status))
      throw new Again(pauseOf(reply));
    throw new Refused(reply);
  }
  function forget() {
    if (name) memory.forget(name);
    address = offset = undefined;
    place(undefined);
  }
  /** The number that a server sends back, or that it did not understand. */
  function offsetOf(reply: XMLHttpRequest) {
    const text = reply.getResponseHeader('Upload-Offset');
    const next = text === null ? NaN : Number(text);
    if (!(next >= 0 && next <= total)) throw new Again();
    return next;
  }

  async function create() {
    const body = whole ? await read(0, total) : undefined;
    const reply = await request(
      'POST',
      {
        'Upload-Length': String(total),
        'Upload-Metadata': `filename ${base64(file.name)},filetype ${base64(file.type)}`,
        ...(whole && total && { 'Content-Type': PART }),
      },
      body,
    );
    // Too much at once, or a server that wants the bytes on their own.
    if (whole && total && [400, 413, 415].includes(reply.status)) return void (whole = false);
    judge(reply);
    const where = reply.getResponseHeader('Location');
    if (!where) {
      console.error(
        'Forma UI: the answer to an upload has no Location header. A server on another origin has ' +
          'to name it in Access-Control-Expose-Headers, with Upload-Offset and Upload-Length.',
      );
      throw new Refused(reply);
    }
    address = new URL(where, reply.responseURL || url).href;
    place(address);
    if (name) memory.set(name, address);
    offset = reply.getResponseHeader('Upload-Offset') === null ? 0 : offsetOf(reply);
    if (offset === total) answer = reply.responseText;
  }
  async function find() {
    const reply = await request('HEAD');
    // It is gone, or it belongs to somebody else.
    if ([400, 403, 404, 405, 410].includes(reply.status)) return forget();
    judge(reply);
    const length = reply.getResponseHeader('Upload-Length');
    if (length !== null && Number(length) !== total) return forget();
    offset = offsetOf(reply);
    place(address);
  }
  async function append(from: number) {
    const body = await read(from, Math.min(from + size, total));
    const reply = await request(
      'PATCH',
      { 'Upload-Offset': String(from), 'Content-Type': PART },
      body,
    );
    if (reply.status === 413 && size > LEAST) return void (size = Math.max(LEAST, size / 2));
    if (reply.status === 404 || reply.status === 410) {
      forget();
      throw new Again();
    }
    // It has all of the file and takes nothing more, so its address is its name.
    if (from === total && [400, 403].includes(reply.status)) return void (answer = '');
    judge(reply);
    const next = offsetOf(reply);
    if (next <= from && total > from) throw new Again();
    offset = next;
    if (offset === total) answer = reply.responseText;
  }

  try {
    for (;;) {
      try {
        if (!address) await create();
        else if (offset === undefined) await find();
        else if (offset < total || answer === undefined) await append(offset);
        else break;
        state('sending');
        if (offset !== undefined) {
          if (offset > most) {
            most = offset;
            tries = 0;
          }
          progress(offset);
        }
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof Again)) throw error;
        offset = undefined;
        const offline = !navigator.onLine;
        if (!offline && ++tries >= TRIES) throw error;
        state(offline ? 'offline' : 'again');
        // Twice as long each time, and not all at the same moment.
        const time = offline
          ? STALLED
          : Math.min(30, 2 ** (tries - 1)) * (800 + Math.random() * 400);
        await rest(Math.max(time, error.after), signal);
      }
    }
    if (name) memory.forget(name);
    return answer!.trim() || address;
  } finally {
    life.abort();
  }
}

/** Tells the server that nobody wants an upload any more. Whether that works does not matter. */
export const discard = (url: string, settings: () => RequestSettings) => {
  try {
    memory.names(url).forEach(memory.forget);
  } catch {
    // Switched off.
  }
  const { credentials, headers } = settings();
  headers.set('Tus-Resumable', '1.0.0');
  ask({ method: 'DELETE', url, headers, credentials }).catch(() => {});
};
