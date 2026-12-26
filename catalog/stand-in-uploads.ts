/*
  Plays the server of the upload examples, for the docs have none. Requests to /uploads never leave
  the browser: this counts the bytes, takes a few seconds for them, and answers as
  examples/servers/uploads.mjs would. Every other request goes its usual way.
*/
type Upload = { size: number; offset: number };
type Reply = { status: number; text?: string; headers?: Record<string, string | number> };

/** How long one file takes, and how often it moves on. */
const SECONDS = 6;
const TICK = 60;

export function standInForUploads(view: Window & typeof globalThis) {
  const uploads = new Map<string, Upload>();
  const { document, XMLHttpRequest: Native, ProgressEvent } = view;

  view.XMLHttpRequest = class extends Native {
    #place?: URL;
    #method = '';
    #asked: Record<string, string> = {};
    #reply?: Reply;
    #timer?: number;

    override open(method: string, url: string | URL, ...rest: unknown[]) {
      const place = new URL(url, document.baseURI);
      this.#place = place.pathname.endsWith('/uploads') ? place : undefined;
      this.#method = method;
      if (!this.#place) Reflect.apply(super.open, this, [method, url, ...rest]);
    }
    override setRequestHeader(name: string, value: string) {
      if (this.#place) this.#asked[name.toLowerCase()] = value;
      else super.setRequestHeader(name, value);
    }
    override send(body?: Document | XMLHttpRequestBodyInit | null) {
      if (!this.#place) return super.send(body);
      const total = body instanceof view.ArrayBuffer ? body.byteLength : 0;
      const length = Number(this.#asked['upload-length'] ?? 0);
      const id = this.#place.searchParams.get('id') ?? '';
      const { size } = uploads.get(id) ?? { size: length };
      // The same few seconds for a small file and for a large one.
      const step = Math.max(1, (size / SECONDS / 1000) * TICK);
      let loaded = 0;
      this.#timer = view.setInterval(() => {
        loaded = Math.min(total, loaded + step);
        if (total) this.upload.dispatchEvent(new ProgressEvent('progress', { loaded, total }));
        if (loaded < total) return;
        this.#stop();
        this.#answer(this.#work(id, length, total));
      }, TICK);
    }
    override abort() {
      if (!this.#place) return super.abort();
      if (this.#timer === undefined) return;
      this.#stop();
      this.dispatchEvent(new ProgressEvent('loadend'));
    }
    #stop() {
      view.clearInterval(this.#timer);
      this.#timer = undefined;
    }
    #answer(reply: Reply) {
      this.#reply = reply;
      for (const type of ['load', 'loadend']) this.dispatchEvent(new ProgressEvent(type));
    }
    #work(id: string, length: number, bytes: number): Reply {
      if (this.#method === 'POST') {
        id = view.crypto.randomUUID();
        uploads.set(id, { size: length, offset: 0 });
      }
      const upload = uploads.get(id);
      if (!upload) return { status: 404 };
      if (this.#method === 'DELETE') uploads.delete(id);
      upload.offset += bytes;
      return {
        status: this.#method === 'POST' ? 201 : 200,
        text: upload.offset === upload.size ? id : '',
        headers: {
          location: this.#place!.pathname + '?id=' + id,
          'upload-offset': upload.offset,
          'upload-length': upload.size,
        },
      };
    }
    override getResponseHeader(name: string) {
      if (!this.#place) return super.getResponseHeader(name);
      return this.#reply?.headers?.[name.toLowerCase()]?.toString() ?? null;
    }
    override get status() {
      return this.#place ? (this.#reply?.status ?? 0) : super.status;
    }
    override get responseText() {
      return this.#place ? (this.#reply?.text ?? '') : super.responseText;
    }
    override get responseURL() {
      return this.#place?.href ?? super.responseURL;
    }
  };
}
