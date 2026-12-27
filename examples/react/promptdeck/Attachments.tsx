import { useEffect, useRef, useState, type Ref } from 'react';
import { Button, ButtonLink, FileUpload, GalleryViewer } from 'formafui/react';
import { Download, Expand, Paperclip, Play } from 'lucide-react';
import { maxUpload, mediaTypes, type Media } from './library';
import { fullSize } from './store';
import { isVideo, message } from './ui';

export function Attachments({
  media,
  picker,
  changed,
}: {
  media: Media[];
  picker: Ref<HTMLInputElement>;
  changed: () => void;
}) {
  const [removed, setRemoved] = useState<string[]>([]);
  return (
    <FileUpload
      ref={picker}
      name="media"
      orderName="mediaOrder"
      layout="grid"
      fit="cover"
      aria-label="Upload attachments"
      dropLabel="Attach images or videos"
      hint="Drop files here, browse or paste"
      multiple
      sortable
      previewVideos
      firstLabel="Cover"
      makeFirstLabel="Make cover"
      maxFiles={32}
      maxSize={maxUpload}
      accept={[
        ...mediaTypes,
        '.jpg',
        '.jpeg',
        '.png',
        '.gif',
        '.webp',
        '.avif',
        '.mp4',
        '.mov',
        '.webm',
      ].join(',')}
      items={media
        .filter((file) => !removed.includes(file.id))
        .map((file) => ({
          value: file.id,
          name: file.name,
          kind: isVideo(file) ? 'video' : 'image',
          ...(isVideo(file) ? file.poster : { src: file.src || undefined }),
        }))}
      onItemRemove={(id) => {
        setRemoved((previous) => [...previous, id]);
        changed();
      }}
      onChange={changed}
      onSort={changed}
    />
  );
}

// Keep existing IDs and new files in the order chosen in FileUpload, with the cover first.
export function orderedMedia(editor: HTMLFormElement) {
  const fields = new FormData(editor);
  const files = fields
    .getAll('media')
    .filter((file): file is File => file instanceof File && !!file.name);
  if (files.reduce((sum, file) => sum + file.size, 0) > maxUpload)
    throw Error('Upload up to 256 MB at once.');
  const order = fields.getAll('mediaOrder');
  if (
    order.length !==
    editor.querySelectorAll('[data-fui="file-upload"] [data-part="files"] > li').length
  )
    throw Error('Could not read the attachment order. Try saving again.');
  const media: (File | string)[] = [];
  for (const entry of order) {
    const value = entry === 'file' ? files.shift() : entry;
    if (!value) throw Error('Could not read all attachments. Try adding them again.');
    media.push(value);
  }
  if (files.length) throw Error('Could not read the attachment order. Try adding the files again.');
  return media;
}

function DownloadFile({ file }: { file: Media }) {
  return (
    <ButtonLink
      variant="ghost"
      iconOnly
      size="sm"
      href={file.src}
      download={file.name}
      aria-label="Download"
    >
      <Download size={16} />
    </ButtonLink>
  );
}

export function MediaViewer({ media }: { media: Media[] }) {
  const [files, setFiles] = useState<Media[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    const urls: string[] = [];
    let closed = false;
    async function open() {
      const loaded: Media[] = [];
      let problem = '';
      for (const item of media) {
        let file: Media;
        try {
          file = await fullSize(item);
        } catch (e) {
          if (closed) return;
          problem = message(e);
          continue;
        }
        if (file.src.startsWith('blob:')) {
          if (closed) URL.revokeObjectURL(file.src);
          else urls.push(file.src);
        }
        if (closed) return;
        loaded.push(file);
      }
      setError(problem);
      setFiles(loaded);
    }
    void open();
    return () => {
      closed = true;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [media]);
  if (!files) return <p role="status">Loading attachments…</p>;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!!files.length && <Gallery media={files} />}
    </>
  );
}

function Gallery({ media }: { media: Media[] }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const current = media[index];
  return (
    <div>
      <GalleryViewer
        className="stage"
        ref={stage}
        viewerActions={({ index }) => <DownloadFile file={media[index]} />}
        onIndexChange={(next) => {
          if (next === null) return;
          // Only the explicit Play link starts a video. Browsing to the next slide never does.
          if (next === index && isVideo(current)) {
            const video = stage.current?.querySelector<HTMLVideoElement>('dialog[open] video');
            video?.play().catch(() => {
              /* The player still offers Play when playback is blocked. */
            });
          }
          setIndex(next);
        }}
      >
        {failed === current.id ? <p>Preview unavailable. Download the file to open it.</p> : null}
        {media.map((file, i) => (
          <a
            key={file.id}
            hidden={i !== index}
            className="expand"
            aria-label={isVideo(file) ? 'Play ' + file.name : 'Open full screen'}
            href={file.src}
            data-kind={isVideo(file) ? 'video' : 'image'}
            data-caption={file.name}
          >
            {i === index &&
              failed !== file.id &&
              (isVideo(file) && !file.poster ? (
                <video
                  muted
                  playsInline
                  preload="metadata"
                  aria-hidden="true"
                  src={file.src + '#t=0.1'}
                  onError={() => setFailed(file.id)}
                />
              ) : (
                <img
                  src={file.poster?.src ?? file.src}
                  alt={file.name}
                  onError={() => setFailed(file.id)}
                />
              ))}
            {isVideo(file) && failed !== file.id ? (
              <span className="play">
                <Play size={16} fill="currentColor" />
              </span>
            ) : (
              <Expand size={18} />
            )}
          </a>
        ))}
      </GalleryViewer>
      <div className="file-name">
        <Paperclip size={14} />
        <span className="ellipsis">{current.name}</span>
        <DownloadFile file={current} />
      </div>
      {media.length > 1 && (
        <div className="thumbnails">
          {media.map((file, i) => (
            <Button
              appearance="frameless"
              className="thumb"
              key={file.id}
              aria-label={file.name}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              {isVideo(file) && !file.poster ? (
                <video muted playsInline preload="metadata" src={file.src + '#t=0.1'} />
              ) : (
                <img alt="" src={file.poster?.src ?? file.src} />
              )}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
