// Takes files in parts, for Node and for Bun: node uploads.mjs. It speaks tus 1.0.0: POST starts an
// upload, HEAD says how far it is, PATCH adds to it and DELETE drops it. The answer to the last byte
// is the id that your form sends.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, open, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { basename, join } from 'node:path';

const folder = process.env.UPLOADS ?? join(import.meta.dirname, 'uploads'); // Not one that is shown.
const most = 2 * 1024 ** 3; // Bytes in one file.
const files = 200; // Uploads that one person can have here.
const days = 7; // How long an upload waits for the rest of it, or for its form.
// The first bytes of a file say what it is, and not its name.
const kinds = [/^\xff\xd8\xff/, /^\x89PNG\r\n/, /^RIFF[^]{4}WEBP/, /^[^]{4}ftyp/, /^%PDF-/];

/** Stands in for your session: what tells people apart, or nothing for somebody who may not. */
const personOf = (request) => /(?:^|; )session=([^;]+)/.exec(request.headers.cookie ?? '')?.[1];

/** What one request adds to at the moment. With several processes, use a lock that all of them see. */
const busy = new Set();

export async function uploads(request, response) {
  const { method, headers } = request;
  const answer = (status, text = '', more = {}) => {
    request.resume();
    response.writeHead(status, {
      'Tus-Resumable': '1.0.0',
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
      ...more,
    });
    response.end(text);
  };
  // Another site cannot send this header, so it also keeps out forms that are not yours.
  if (headers['tus-resumable'] !== '1.0.0') return answer(412, 'This address speaks tus 1.0.0.');
  const person = personOf(request);
  if (!person) return answer(401, 'Sign in first.');
  const own = join(folder, createHash('sha256').update(person).digest('hex'));

  const url = new URL(request.url, 'http://localhost');
  let id = url.searchParams.get('id') ?? '';
  let size;
  if (method === 'POST') {
    size = /^\d{1,15}$/.test(headers['upload-length']) ? Number(headers['upload-length']) : NaN;
    if (!(size >= 0)) return answer(400, 'How large is it?');
    if (size > most) return answer(413, 'A file can have up to 2 GB.');
    await mkdir(own, { recursive: true, mode: 0o700 });
    const names = await readdir(own);
    if (names.length >= files * 2) return answer(429, 'Too many files are waiting.');
    for (const name of names) {
      const { mtimeMs } = await stat(join(own, name)).catch(() => ({}));
      if (mtimeMs < Date.now() - days * 86_400_000) await rm(join(own, name), { force: true });
    }
    // The name is only something to show. The file is stored under an id that nobody can guess.
    const [, name = ''] = /(?:^|,)filename ([\w+/=]*)/.exec(headers['upload-metadata']) ?? [];
    id = randomBytes(16).toString('hex');
    await writeFile(join(own, id), '');
    await writeFile(
      join(own, id + '.json'),
      JSON.stringify({
        size,
        name: basename(Buffer.from(name, 'base64').toString()).slice(0, 200),
      }),
    );
  } else {
    if (!/^[0-9a-f]{32}$/.test(id)) return answer(404);
    const about = await readFile(join(own, id + '.json'), 'utf8').catch(() => undefined);
    if (!about) return answer(404);
    ({ size } = JSON.parse(about));
  }

  const path = join(own, id);
  const drop = () => Promise.all([rm(path, { force: true }), rm(path + '.json', { force: true })]);
  if (method === 'HEAD')
    return answer(200, '', { 'Upload-Offset': (await stat(path)).size, 'Upload-Length': size });
  if (method === 'DELETE') return drop().then(() => answer(204));
  if (method !== 'POST' && method !== 'PATCH') return answer(405);

  // One request at a time adds to a file, only at its end, and never more than was announced.
  if (busy.has(path)) return answer(423);
  busy.add(path);
  let file;
  try {
    file = await open(path, 'a+');
    let { size: offset } = await file.stat();
    if (method === 'PATCH' && headers['upload-offset'] !== String(offset)) return answer(409);
    for await (const piece of request) {
      if (offset + piece.length > size) return answer(400, 'That is more than was announced.');
      await file.appendFile(piece);
      offset += piece.length;
    }
    const about = {
      'Upload-Offset': offset,
      ...(method === 'POST' && { Location: `${url.pathname}?id=${id}` }),
    };
    const status = method === 'POST' ? 201 : 200;
    if (offset < size) return answer(status, '', about);

    // All of it is here.
    const { buffer } = await file.read(Buffer.alloc(16), 0, 16, 0);
    if (!kinds.some((kind) => kind.test(buffer.toString('latin1')))) {
      await drop();
      return answer(415, 'Only photographs, MP4 films and PDF documents.');
    }
    answer(status, id, about);
  } catch {
    // The connection is gone. What has arrived stays, and HEAD tells how much that is.
    response.destroy();
  } finally {
    busy.delete(path);
    await file?.close();
  }
}

if (process.argv[1] === import.meta.filename)
  createServer((request, response) =>
    uploads(request, response).catch(() => response.destroy()),
  ).listen(8080, 'localhost'); // Only this computer reaches it.
