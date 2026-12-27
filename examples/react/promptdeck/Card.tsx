import { useState } from 'react';
import { Ellipsis, Star, Trash2, Pencil, Play, RotateCcw, Paperclip, Download } from 'lucide-react';
import {
  Badge,
  Button,
  Card as Panel,
  CardBody,
  CardTitle,
  CardFooter,
  Description,
  Dropdown,
} from 'formafui/react';
import { CopyButton, KindBadge, Model, isVideo } from './ui';
import type { Prompt } from './library';

interface Props {
  prompt: Prompt;
  open: () => void;
  edit: () => void;
  favorite: () => void;
  trash: () => void;
  remove: () => void;
}

export function Card({ prompt: p, open, edit, favorite, trash, remove }: Props) {
  const cover = p.media[0];
  const [clip, setClip] = useState<{ id: string; duration: number }>();
  const duration = cover?.poster?.duration ?? (clip && clip.id === cover?.id ? clip.duration : 0);
  const [failed, setFailed] = useState('');
  const video = cover && isVideo(cover);
  const note = !cover || failed === cover.id;

  const more = (
    <Dropdown
      align="end"
      label={<Ellipsis size={18} />}
      triggerProps={{
        variant: 'ghost',
        iconOnly: true,
        size: 'sm',
        'aria-label': 'Options for ' + p.title,
        'data-indicator': 'none',
      }}
      items={
        p.trashed
          ? [
              { value: 'restore', label: 'Restore', icon: <RotateCcw size={16} /> },
              {
                value: 'remove',
                label: 'Delete forever',
                tone: 'danger',
                icon: <Trash2 size={16} />,
              },
            ]
          : [
              { value: 'edit', label: 'Edit prompt', icon: <Pencil size={16} /> },
              {
                value: 'star',
                label: p.favorite ? 'Unfavorite' : 'Add to favorites',
                icon: <Star size={16} />,
              },
              ...(cover
                ? [
                    {
                      value: 'download',
                      label: video ? 'Download video' : 'Download image',
                      icon: <Download size={16} />,
                    },
                  ]
                : []),
              {
                value: 'trash',
                label: 'Move to Trash',
                tone: 'danger',
                separator: true,
                icon: <Trash2 size={16} />,
              },
            ]
      }
      onSelect={(v) => {
        if (v === 'edit') edit();
        if (v === 'restore' || v === 'trash') trash();
        if (v === 'remove') remove();
        if (v === 'star') favorite();
        if (v === 'download' && cover) {
          const download = document.createElement('a');
          download.href = cover.src;
          download.download = cover.name;
          download.click();
        }
      }}
    />
  );
  return (
    <Panel role="article" layout="panel" fullWidth className={note ? 'card note' : 'card'}>
      <div className="preview" data-part={note ? undefined : 'cover'}>
        {note ? null : video && !cover.poster ? (
          <video
            key={cover.id}
            aria-hidden="true"
            muted
            playsInline
            src={cover.src + '#t=0.1'}
            preload="metadata"
            onLoadedMetadata={(e) =>
              setClip({ id: cover.id, duration: Math.round(e.currentTarget.duration) })
            }
            onError={() => setFailed(cover.id)}
          />
        ) : (
          <img
            loading="lazy"
            src={cover.poster?.src ?? cover.src}
            alt=""
            onError={() => setFailed(cover.id)}
          />
        )}
        <KindBadge kind={p.kind} />
        {video && failed !== cover.id && (
          <>
            <span className="play">
              <Play size={16} fill="currentColor" />
            </span>
            {Number.isFinite(duration) && duration > 0 && (
              <span className="duration">
                {Math.floor(duration / 60)}:{String(duration % 60).padStart(2, '0')}
              </span>
            )}
          </>
        )}
        {p.media.length > 1 && (
          <span className="attachments-count">
            <Paperclip size={13} />
            {p.media.length}
          </span>
        )}
      </div>

      <Button
        appearance="frameless"
        type="button"
        className="open-card"
        data-part="link"
        aria-labelledby={'title-' + p.id}
        aria-haspopup="dialog"
        onClick={open}
      />
      <CardBody className="card-body">
        <CardTitle id={'title-' + p.id} level={2} className="ellipsis">
          {p.title}
        </CardTitle>
        <Description>{p.body || p.media.map((m) => m.name).join(', ')}</Description>
        {p.labels.length > 0 && (
          <div className="note-labels">
            {p.labels.slice(0, 3).map((l) => (
              <Badge size="sm" key={l}>
                <span className="ellipsis" dir="auto">
                  #{l}
                </span>
              </Badge>
            ))}
          </div>
        )}
      </CardBody>
      <CardFooter className="card-foot">
        {p.model ? (
          <Model name={p.model} />
        ) : (
          <time className="model" dateTime={new Date(p.updated).toISOString()}>
            {new Date(p.updated).toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </time>
        )}
        <div className="actions">
          {p.trashed ? (
            <Button variant="ghost" size="sm" iconOnly aria-label="Restore" onClick={trash}>
              <RotateCcw size={17} />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              type="button"
              aria-label={(p.favorite ? 'Unfavorite ' : 'Favorite ') + p.title}
              aria-pressed={p.favorite}
              className="favorite"
              onClick={favorite}
            >
              <Star size={17} fill={p.favorite ? 'currentColor' : 'none'} />
            </Button>
          )}
          <CopyButton text={p.body} />
          {more}
        </div>
      </CardFooter>
    </Panel>
  );
}
