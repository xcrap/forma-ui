// Takes files in parts, for Node and for Bun: node uploads.mjs. It speaks tus 1.0.0: POST starts an
// upload, HEAD says how far it is, PATCH adds to it and DELETE drops it. The answer to the last byte
// is the id that your form sends.
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { basename, join } from 'node:path';

const folder = process.env.UPLOADS ?? join(import.meta.dirname, 'uploads'); // Not one that is shown.
const most = 2 * 1024 ** 3; // Bytes in one file.
const files = 200; // Uploads that one person can have here.
const days = 7; // How long an upload waits for the rest of it, or for its form.
// The first bytes of a file say what it is, and not its name.
const kinds = {
  'image/jpeg': /^\xff\xd8\xff/,
  'image/png': /^\x89PNG\r\n/,
  'image/webp': /^RIFF[^]{4}WEBP/,
  'video/mp4': /^[^]{4}ftyp/,
  'application/pdf': /^%PDF-/,
};

/** Stands in for your session: what tells people apart, or nothing for somebody who may not. */
const personOf = (request) => /(?:^|; )session=([^;]+)/.exec(request.headers.cookie ?? '')?.[1];

const placeOf = (person) => join(folder, createHash('sha256').update(person).digest('hex'));

/**
 * The file behind an id that a form has sent: its path, name and type. Nothing when it belongs to
 * somebody else, is still on its way or has not been checked. Move it away from here to keep it.
 */
export async function uploaded(request, id) {
  const person = personOf(request);
  if (!person || !/^[0-9a-f]{32}$/.test(id)) return undefined;
  const path = join(placeOf(person), id);
  const { name, type } = JSON.parse(await readFile(path + '.json', 'utf8').catch(() => '{}'));
  return type && { path, name, type };
}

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
  const own = placeOf(person);

  const url = new URL(request.url, 'http://localhost');
  let id = url.searchParams.get('id') ?? '';
  let about;
  if (method === 'POST') {
    const size = /^\d{1,15}$/.test(headers['upload-length'])
      ? Number(headers['upload-length'])
      : NaN;
    if (!(size >= 0)) return answer(400, 'How large is it?');
    if (size > most) return answer(413, 'A file can have up to 2 GB.');
    await mkdir(own, { recursive: true, mode: 0o700 });
    // What has waited too long goes first, also that of people who do not come back.
    for (const name of await readdir(folder, { recursive: true })) {
      const old = await stat(join(folder, name)).catch(() => undefined);
      if (old?.isFile() && old.mtimeMs < Date.now() - days * 86_400_000)
        await rm(join(folder, name), { force: true });
    }
    const waiting = (await readdir(own)).filter((name) => name.endsWith('.json'));
    if (waiting.length >= files) return answer(403, 'Too many files are waiting.');
    // The name is only something to show. The file is stored under an id that nobody can guess.
    const [, name = ''] = /(?:^|,)filename ([\w+/=]*)/.exec(headers['upload-metadata']) ?? [];
    id = randomBytes(16).toString('hex');
    about = { size, name: basename(Buffer.from(name, 'base64').toString()).slice(0, 200) };
    await writeFile(join(own, id), '');
    await writeFile(join(own, id + '.json'), JSON.stringify(about));
  } else {
    if (!/^[0-9a-f]{32}$/.test(id)) return answer(404);
    const text = await readFile(join(own, id + '.json'), 'utf8').catch(() => undefined);
    if (!text) return answer(404);
    about = JSON.parse(text);
  }
  const { size } = about;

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
    const more = {
      'Upload-Offset': offset,
      ...(method === 'POST' && { Location: `${url.pathname}?id=${id}` }),
    };
    const status = method === 'POST' ? 201 : 200;
    if (offset < size) return answer(status, '', more);

    // All of it is here. Only a file with a type has been checked.
    const { buffer } = await file.read(Buffer.alloc(16), 0, 16, 0);
    const start = buffer.toString('latin1');
    const type = Object.keys(kinds).find((kind) => kinds[kind].test(start));
    if (!type) {
      await drop();
      return answer(415, 'Only photographs, MP4 films and PDF documents.');
    }
    await writeFile(path + '.new', JSON.stringify({ ...about, type }));
    await rename(path + '.new', path + '.json');
    answer(status, id, more);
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
