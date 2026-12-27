import node from '../../examples/servers/uploads.mjs?raw';
import php from '../../examples/servers/uploads.php?raw';
import save from '../../examples/servers/save.php?raw';
import { CodeBlock } from './CodeBlock';
import { GuidePage, Snippet } from './GuidePage';

const requests: readonly (readonly [string, string, string])[] = [
  [
    'POST',
    'Starts the upload. Upload-Length gives the file size in bytes. Upload-Metadata carries the name and type in Base64. A file that fits in one part goes with this request.',
    '201 with Location (upload URL) and Upload-Offset (bytes received).',
  ],
  [
    'HEAD',
    'Checks progress at the upload URL.',
    '200 with Upload-Offset and Upload-Length. 404 for unknown uploads or files owned by someone else.',
  ],
  [
    'PATCH',
    'Sends the next part at Upload-Offset.',
    '200 with the new Upload-Offset. 409 if the offset differs from the stored size.',
  ],
  ['DELETE', 'Removes an unfinished upload.', '204.'],
];

const failures: readonly (readonly [string, string])[] = [
  [
    'No answer, 408, 409, 423, 425, 429, 5xx',
    'Checks progress with HEAD and retries after 1, 2, 4 and up to 30 seconds, or as Retry-After directs. After about a minute without progress the row offers Retry. Retries pause offline.',
  ],
  ['404, 410', 'Restarts the upload.'],
  ['413', 'Reduces part size down to 256 kB. Check your proxy limit too.'],
  [
    'Everything else',
    'Marks the upload as failed and shows a short text/plain response in the row.',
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
                Set the <a href="/components/file-upload/#sends-in-parts">upload URL</a> to send
                files in parts as soon as people choose them. The form submits the server IDs in
                list order under the field name prefixed with <code>uploaded-</code>.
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
                Submit at any time. The form shows a message below the list and waits for uploads to
                finish. A paused or failed upload stops submission and moves focus to Continue or
                Retry. The browser asks before leaving during an upload.
              </p>
              <p>
                The browser remembers progress for a week. Uploads resume after a pause or lost
                connection. After a reload, choose the file again to resume. Without JavaScript, the
                form sends files under the original field name.
              </p>
            </>
          ),
        },
        {
          id: 'gallery',
          children: (
            <>
              <p>
                New photos stay in the upload list until you save the form. Save the IDs from{' '}
                <code>uploaded-photos</code> and render each stored photo in the{' '}
                <a href="/components/gallery/">gallery</a> on the next page.
              </p>
              <Snippet
                html={['story.html', storedPhotos]}
                react={['Photographs.tsx', photographs]}
              />
              <p>
                To reorder saved and new photos in{' '}
                <a href="/components/file-upload/#photo-grid">one grid</a>, use{' '}
                <code>data-layout="grid"</code> (<code>layout="grid"</code> in React). To remove a
                photo, use <code>data-part="remove"</code> (<code>onItemRemove</code> in React).
              </p>
              <p>
                The grid previews supported videos. Supply posters for saved clips. On a multiple
                upload, set <code>firstLabel="Cover"</code> and{' '}
                <code>makeFirstLabel="Make cover"</code> to let people{' '}
                <a href="/components/file-upload/#media-cover">choose a cover</a>. The form sends
                the cover first.
              </p>
            </>
          ),
        },
        {
          id: 'protocol',
          children: (
            <>
              <p>
                Use a <a href="https://tus.io/protocols/resumable-upload">tus 1.0.0</a> server with
                the creation, creation with upload and termination extensions. Each request includes{' '}
                <code>Tus-Resumable: 1.0.0</code>. File data uses{' '}
                <code>application/offset+octet-stream</code>.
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
                The form sends the final response text or, if empty, the upload URL. An empty PATCH
                at the final offset recovers a lost response.
              </p>
              <p>
                Three files upload at once, each in sequential parts. Set part size and concurrency
                with <code>data-part-size</code> and <code>data-parallel</code> (
                <code>partSize</code> and <code>parallel</code> in React).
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
                Pass a function to process two files at a time. Passing promises starts them all at
                once. <code>data-max-size</code> applies to the result. Canvas drops camera
                metadata, so read dates and locations from the original. See the{' '}
                <a href="/components/file-upload/#smaller-photographs">WebP example</a>.
              </p>
              <p>
                After 30 seconds the row warns that processing is slow. Other files continue. The
                form waits for the result or removal and never falls back to the original. Pass{' '}
                <code>signal</code> to long tasks so removal cancels them. To set a timeout, throw
                an <code>Error</code> with a message.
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
