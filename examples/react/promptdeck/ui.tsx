import { type ReactNode, type CSSProperties } from 'react';
import { Badge, Button, Dialog } from 'formafui/react';
import { Box, Copy } from 'lucide-react';
import type { Kind, Media } from './library';

import { TypeIcon } from './TypeIcon';
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
export const isVideo = (m: Media) => m.mime.startsWith('video/');
export const swatch = (color: string) => ({ '--_swatch': color }) as CSSProperties;

const icons = import.meta.glob<string>('./logos/*.svg', {
  import: 'default',
  query: '?no-inline',
  eager: true,
});

const logos: [RegExp, string][] = [
  [/midjourney/i, 'midjourney'],
  [/claude|anthropic/i, 'claude-color'],
  [/gemini|veo|imagen|nano banana/i, 'gemini-color'],
  [/gpt|openai|dall.e|sora|^o[134]/i, 'openai'],
  [/runway/i, 'runway'],
  [/flux/i, 'flux'],
  [/kling/i, 'kling-color'],
  [/deepseek/i, 'deepseek-color'],
  [/grok/i, 'grok'],
];
export function modelLogo(name: string) {
  const logo = logos.find(([match]) => match.test(name))?.[1];
  return logo ? icons['./logos/' + logo + '.svg'] : undefined;
}
export function Model({ name }: { name: string }) {
  const logo = modelLogo(name);
  return (
    <span className="model">
      {logo ? (
        <img alt="" className={logo.includes('-color') ? '' : 'mono'} src={logo} />
      ) : (
        <Box size={15} />
      )}
      <span className="ellipsis">{name || 'No model'}</span>
    </span>
  );
}

export function KindBadge({ kind }: { kind: Kind }) {
  return (
    <Badge className="kind-badge" appearance="soft">
      <TypeIcon kind={kind} />
      {kind}
    </Badge>
  );
}
export function CopyButton({ text, full = false }: { text: string; full?: boolean }) {
  return text ? (
    <Button
      iconOnly={!full}
      size={full ? 'md' : 'sm'}
      variant={full ? 'primary' : 'ghost'}
      copy={text}
      aria-label="Copy prompt"
    >
      <Copy size={16} />
      {full && 'Copy prompt'}
    </Button>
  ) : null;
}
export function Modal({
  title,
  children,
  close,
  className = '',
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  className?: string;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      className={className}
      title={title}
    >
      {children}
    </Dialog>
  );
}
