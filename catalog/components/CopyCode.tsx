import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@forma-ui/react';
import { CopyStatus, useCopy } from './copying';

/** A line of code that is copied by pressing it. */
export function CopyCode({
  text,
  className,
  children = text,
}: {
  text: string;
  className: string;
  children?: ReactNode;
}) {
  const { copied, failed, copy } = useCopy();
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className={className}
        data-copied={!!copied || undefined}
        onClick={() => copy(text)}
      >
        <code>{children}</code>
        <span>
          {copied && (
            <>
              <Check aria-hidden="true" /> Copied
            </>
          )}
          {failed && 'Not copied'}
        </span>
      </Button>
      <CopyStatus copied={copied} failed={failed} />
    </>
  );
}
