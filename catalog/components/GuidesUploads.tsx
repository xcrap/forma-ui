import node from '../../examples/servers/uploads.mjs?raw';
import php from '../../examples/servers/uploads.php?raw';
import save from '../../examples/servers/save.php?raw';
import { CodeBlock } from './CodeBlock';
import { GuidePage, Snippet } from './GuidePage';

const requests: readonly (readonly [string, string, string])[] = [
  [
    'POST',
    'Starts an upload at your address. Upload-Length has the bytes of the file, Upload-Metadata its name and type in Base64. A file that fits into one part comes along at once.',
    '201 with Location, the address of this upload, and Upload-Offset, the bytes that are there.',
  ],
  [
    'HEAD',
    'Asks that address how far the file is.',
    '200 with Upload-Offset and Upload-Length. 404 for an upload that is unknown, or of somebody else.',
  ],
  [
    'PATCH',
    'Brings the next bytes, and in Upload-Offset where they begin.',
    '200 with the new Upload-Offset. 409 when the file does not end there.',
  ],
  ['DELETE', 'Somebody has removed a file that was not finished.', '204.'],
];

const failures: readonly (readonly [string, string])[] = [
  [
    'No answer, 408, 409, 423, 425, 429, 5xx',
    'It asks with HEAD how far the file is and goes on, after 1, 2, 4 and up to 30 seconds, or after Retry-After. Without any progress for about a minute, the row says so and has a Retry button. While the browser is offline, it waits.',
  ],
  ['404, 410', 'The upload is gone, so the file starts anew.'],
  ['413', 'Smaller parts, down to 256 kB. A web server in front can have a limit of its own.'],
  [
    'Everything else',
    'The file has failed. A short answer in text/plain stands in its row as the reason.',
  ],
];

const storedPhotos = `<form data-fui="stack" method="post" action="/stories/7">
  <div data-fui="gallery" data-columns="3">
    <ul role="list" data-part="items" aria-label="Photographs of the story">
      <!-- The server writes one of these for each stored picture. -->
      <li data-part="item" data-value="horizon">
        <div data-part="picture">
          <img src="/photos/horizon.webp" alt="An island at first light" />
        </div>
      </li>
    </ul>
  </div>
  <div data-fui="file-upload" data-upload-url="/uploads">
    <label for="photos">Add photographs</label>
    <div data-part="dropzone">
      <strong>Drop photographs here or browse</strong>
      <input type="file" id="photos" name="photos" accept="image/*" multiple />
    </div>
    <ul role="list" data-part="files"></ul>
    <div data-part="status" role="status"></div>
  </div>
  <button data-fui="button">Save story</button>
</form>`;

const photographs = `import { useState } from 'react';
import { Button, FileUpload, Gallery, Stack } from 'formafui/react';

type Photo = { id: string; src: string; alt: string };

export function Photographs({ stored }: { stored: Photo[] }) {
  const [photos, setPhotos] = useState(stored);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const answer = await fetch('/stories/7', { method: 'POST', body: new FormData(form) });
        // All pictures that the story has now.
        setPhotos(await answer.json());
        // The new ones leave the list of the upload.
        form.reset();
      }}
    >
      <Stack>
        <Gallery
          label="Photographs of the story"
          columns={3}
          items={photos.map(({ id, src, alt }) => ({ value: id, src, alt }))}
        />
        <FileUpload
          label="Add photographs"
          name="photos"
          accept="image/*"
          multiple
          uploadUrl="/uploads"
        />
        <Button type="submit">Save story</Button>
      </Stack>
    </form>
  );
}`;

export function Uploads() {
  return (
    <GuidePage
      id="uploads"
      sections={[
        {
          id: 'sending',
          children: (
            <>
              <p>
                Give the <a href="/components/file-upload/#sends-in-parts">file upload</a> an
                address, and let it send in parts. Each file goes as soon as it is chosen. What your
                server calls it goes into the form, under <code>uploaded-</code> and the name of the
                field, in the order of the list.
              </p>
              <Snippet
                html={[
                  'story.html',
                  `<div data-fui="file-upload" data-upload-url="/uploads" data-resumable>
  <label for="photos">Photographs</label>
  <div data-part="dropzone">
    <strong>Add photographs</strong>
    <input type="file" id="photos" name="photos" multiple />
  </div>
  <ul role="list" data-part="files"></ul>
  <div data-part="status" role="status"></div>
</div>`,
                ]}
                react={[
                  'Story.tsx',
                  `<FileUpload label="Photographs" name="photos" multiple uploadUrl="/uploads" resumable />`,
                ]}
              />
              <p>
                Nobody has to wait for the files to send the form. It waits for them itself, says so
                under the list, and goes when they are there. A file that has failed or is paused
                stops it, and the focus goes to the button that helps. While files are on their way
                the browser asks before the page is left.
              </p>
              <p>
                After a lost connection, a pause or a reload, a file goes on where it was. For that
                the browser remembers for a week where each unfinished file is, and after a reload
                the person chooses it once more. Without JavaScript the form sends the files
                themselves, under the name of the field.
              </p>
            </>
          ),
        },
        {
          id: 'gallery',
          children: (
            <>
              <p>
                A new picture stays in the list of the upload until the form is saved. The upload
                and the <a href="/components/gallery/">gallery</a> do not know of each other. Save
                the values that come as <code>uploaded-photos</code>, and write one item for each
                stored picture into the next page.
              </p>
              <Snippet
                html={['story.html', storedPhotos]}
                react={['Photographs.tsx', photographs]}
              />
              <p>
                Where people only edit the pictures, you do not need a gallery. With{' '}
                <code>data-layout="grid"</code> (<code>layout="grid"</code>) the upload shows the
                stored pictures and the new ones in{' '}
                <a href="/components/file-upload/#photo-grid">one grid</a>, where they can also be
                put in order. A button with <code>data-part="remove"</code> (
                <code>onItemRemove</code>) takes one off the list.
              </p>
              <p>
                A grid shows a still from each video that the browser can read. For saved clips,
                supply a poster. To let people{' '}
                <a href="/components/file-upload/#media-cover">choose a cover</a> in one step, set{' '}
                <code>firstLabel="Cover"</code> and <code>makeFirstLabel="Make cover"</code> on a
                multiple upload. The cover comes first in the order sent with the form.
              </p>
            </>
          ),
        },
        {
          id: 'protocol',
          children: (
            <>
              <p>
                This is <a href="https://tus.io/protocols/resumable-upload">tus 1.0.0</a>, an open
                protocol of four plain requests, so a server that speaks it already works as it is.
                Of its extensions the component uses creation, creation with upload, and
                termination. Each request has the header <code>Tus-Resumable: 1.0.0</code>, and the
                bytes have the type <code>application/offset+octet-stream</code>.
              </p>
              <table className="guide-table">
                <thead>
                  <tr>
                    <th scope="col">Request</th>
                    <th scope="col">What it is for</th>
                    <th scope="col">What you answer</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map(([request, purpose, answer]) => (
                    <tr key={request}>
                      <th scope="row">
                        <code>{request}</code>
                      </th>
                      <td>{purpose}</td>
                      <td>{answer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                When the last byte has come, the text of that answer is what the form sends for the
                file. Without a text it is the address of the upload. An empty PATCH at the end of a
                file asks for that answer once more, in case it was lost.
              </p>
              <p>
                The parts of one file go one after the other, so one number says how far it is.
                Three files go at the same time. Change both with <code>data-part-size</code> and{' '}
                <code>data-parallel</code>, or <code>partSize</code> and <code>parallel</code> in
                React.
              </p>
              <table className="guide-table">
                <thead>
                  <tr>
                    <th scope="col">When it answers</th>
                    <th scope="col">What happens</th>
                  </tr>
                </thead>
                <tbody>
                  {failures.map(([status, text]) => (
                    <tr key={status}>
                      <th scope="row">{status}</th>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ),
        },
        {
          id: 'php',
          children: (
            <>
              <p>
                One file, without a framework. The id of an upload is the only thing that becomes
                part of a path, and it is made here. Everyone has a folder of their own, the size is
                checked before and while the bytes come, and the type is read from the bytes.
              </p>
              <CodeBlock label="uploads.php" source={php} />
              <p>
                Then the form has the ids. In PHP, write the name of the field with brackets, as in{' '}
                <code>photos[]</code>. What no form has asked for is deleted after a week.
              </p>
              <CodeBlock label="save.php" source={save} />
            </>
          ),
        },
        {
          id: 'node',
          children: (
            <>
              <p>
                The same for Node and for Bun, without a package. Put your own session into{' '}
                <code>personOf</code>: it says whose files these are, and keeps out everybody else.
              </p>
              <CodeBlock label="uploads.mjs" source={node} />
              <p>
                Then the form has the ids, once for each file under <code>uploaded-photos</code>.{' '}
                <code>uploaded(request, id)</code> gives the path, the name and the type of a file,
                or nothing when it belongs to somebody else or has not been checked.
              </p>
            </>
          ),
        },
        {
          id: 'change',
          children: (
            <>
              <p>
                Shrink a photograph, turn it into another format, or read when it was taken. Your
                code gets each new file before it is sent or added to the form, also without{' '}
                <code>data-upload-url</code>. Return another file, or nothing to leave it as it is.
                An <code>Error</code> refuses it, and its message says why.
              </p>
              <Snippet
                html={[
                  'site.js',
                  `document.addEventListener('fui:transform', (event) => {
  const { file, signal, respondWith } = event.detail;
  respondWith(() => toWebp(file, signal));
});`,
                ]}
                react={[
                  'Story.tsx',
                  `<FileUpload name="photos" multiple transform={(file, { signal }) => toWebp(file, signal)} />`,
                ]}
              />
              <p>
                Pass a function, as here, and only two files are open at the same time. A promise
                works as well, but then a hundred photographs begin at once. The limit in{' '}
                <code>data-max-size</code> counts for what comes out. A picture from a canvas has
                none of the notes of the camera, such as the place and the date, so read them from
                the first file. The{' '}
                <a href="/components/file-upload/#smaller-photographs">example with WebP</a> has the
                whole function.
              </p>
              <p>
                When your code needs more than half a minute for a file, its row says so and the
                next files go on. The file is never sent unchanged, because your code may be there
                to take something out of it, and there is no limit after which it fails. A form
                waits for it, and says that the file can be removed to go on without it. Then{' '}
                <code>signal</code> is aborted, so pass it on to whatever takes long. If you want a
                limit, throw an <code>Error</code> with your own sentence.
              </p>
            </>
          ),
        },
        {
          id: 'more',
          children: (
            <>
              <p>
                Headers such as a CSRF token stand in an attribute, which is read again for each
                request. To compute them, listen to <code>fui:upload-request</code>. In React,{' '}
                <code>uploadHeaders</code> takes an object or a function, and nothing of it is
                written into the page.
              </p>
              <Snippet
                html={[
                  'site.js',
                  `// Or in the markup: data-upload-headers='{"X-CSRF-Token":"…"}'
document.addEventListener('fui:upload-request', ({ detail }) => {
  detail.headers.set('Authorization', 'Bearer ' + session.token);
});`,
                ]}
                react={[
                  'Story.tsx',
                  `<FileUpload
  uploadUrl="/uploads"
  resumable
  uploadHeaders={() => ({ Authorization: 'Bearer ' + session.token })}
/>`,
                ]}
              />
              <p>
                A server on another origin gets its cookies with <code>data-with-credentials</code>.
                It has to allow all of this, and in <code>Access-Control-Allow-Headers</code> the
                names of your own headers as well, such as <code>X-CSRF-Token</code>:
              </p>
              <CodeBlock
                label="Answer of another origin"
                collapsible={false}
                source={`Access-Control-Allow-Origin: https://journal.example
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: POST, HEAD, PATCH, DELETE
Access-Control-Allow-Headers: Tus-Resumable, Upload-Length, Upload-Metadata, Upload-Offset, Content-Type
Access-Control-Expose-Headers: Location, Upload-Offset, Upload-Length, Retry-After`}
              />
            </>
          ),
        },
      ]}
      next={[
        {
          href: '/components/file-upload/',
          name: 'File upload',
          text: 'Every option, and examples to try',
        },
        {
          href: '/guides/validation/',
          name: 'Forms and validation',
          text: 'Messages, and answers from a server',
        },
      ]}
    />
  );
}
