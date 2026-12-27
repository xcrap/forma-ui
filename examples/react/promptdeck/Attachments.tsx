import { useEffect, useRef, useState, type Ref } from 'react';
import { Button, ButtonLink, FileUpload, GalleryViewer } from 'formafui/react';
import { Download, Expand, Paperclip, Play } from 'lucide-react';
import { maxUpload, mediaTypes, type Media } from './library';
import { isVideo } from './ui';

type Poster = { src: string; duration: number };

// Forma generates posters for new files. Seek the stored clips one at a time
// so reopening an editor doesn't need a full download or a second media store.
function usePosters(media: Media[]) {
  const [posters, setPosters] = useState<Record<string, Poster>>({});
  useEffect(() => {
    const queue = media.filter((file) => isVideo(file) && !file.poster);
    if (!queue.length) return;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    let timer: ReturnType<typeof setTimeout>;
    function reset() {
      clearTimeout(timer);
      video.onerror = video.onloadedmetadata = video.onseeked = null;
      video.removeAttribute('src');
      video.load();
    }
    function next() {
      reset();
      const file = queue.shift();
      if (!file) return;
      timer = setTimeout(next, 8000);
      video.onerror = next;
      video.onloadedmetadata = () => {
        video.currentTime = Math.min(0.1, video.duration / 2) || 0;
      };
      video.onseeked = () => {
        const canvas = document.createElement('canvas');
        if (!video.videoWidth || !video.videoHeight) return next();
        const scale = Math.min(1, 360 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = video.videoWidth * scale;
        canvas.height = video.videoHeight * scale;
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
        const poster = { src: canvas.toDataURL('image/jpeg', 0.8), duration: video.duration };
        setPosters((prev) => ({ ...prev, [file.id]: poster }));
        next();
      };
      video.src = file.src;
    }
    next();
    return reset;
  }, [media]);
  return posters;
}

export function Attachments({
  media,
  picker,
  changed,
}: {
  media: Media[];
  picker: Ref<HTMLInputElement>;
  changed: () => void;
}) {
  const [stored, setStored] = useState(media);
  const posters = usePosters(media);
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
      items={stored.map((file) => ({
        value: file.id,
        name: file.name,
        kind: isVideo(file) ? 'video' : 'image',
        ...(isVideo(file) ? (file.poster ?? posters[file.id]) : { src: file.src }),
      }))}
      onItemRemove={(id) => {
        setStored((files) => files.filter((file) => file.id !== id));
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
