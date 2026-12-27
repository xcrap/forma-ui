import type { ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { Button } from 'formafui/react';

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
  return (
    <Button variant="ghost" size="sm" className={className} copy={text}>
      <code>{children}</code>
      <Copy aria-hidden="true" />
    </Button>
  );
}
