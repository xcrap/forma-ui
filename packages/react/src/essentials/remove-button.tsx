'use client';
import type { MouseEvent } from 'react';
import { useWords } from '../words.js';
import { Icon } from '../essentials.js';

/** The cross at the end of a badge. */
export function RemoveButton({
  name,
  label,
  onRemove,
}: {
  name: string;
  label?: string | undefined;
  onRemove: () => void;
}) {
  const say = useWords('badge');
  /** The focus goes on to the next one, so several can be removed with the keys. */
  const remove = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    const badge = currentTarget.parentElement!;
    const next = badge.nextElementSibling ?? badge.previousElementSibling;
    onRemove();
    requestAnimationFrame(() => {
      if (!badge.isConnected) next?.querySelector<HTMLElement>('[data-part="remove"]')?.focus();
    });
  };
  return (
    <button
      type="button"
      data-part="remove"
      aria-label={label ?? say('removeLabel', { name }).trim()}
      onClick={remove}
    >
      <Icon name="x" />
    </button>
  );
}
