import { useRef, useState } from 'react';
import { Badge, Button, DescriptionItem, DescriptionList } from '@forma-ui/react';

export default function Example() {
  const link = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link.current!.textContent);
      setCopied(true);
    } catch {
      // Without permission to copy, leave the link selected for the keyboard.
      getSelection()?.selectAllChildren(link.current!);
    }
  }
  return (
    <DescriptionList dividers>
      <DescriptionItem
        term="Preview link"
        action={
          <Button size="sm" variant="ghost" data-copy="" onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        }
      >
        <code ref={link}>https://preview.edition.example/tide-tables</code>
      </DescriptionItem>
      <DescriptionItem
        term="Release"
        action={
          <Button size="sm" variant="ghost" aria-label="Change release">
            Change
          </Button>
        }
      >
        Friday, December 12, 07:00
      </DescriptionItem>
      <DescriptionItem
        term="Access"
        action={
          <Button size="sm" variant="ghost" aria-label="Change access">
            Change
          </Button>
        }
      >
        Subscribers <Badge>Print and digital</Badge>
      </DescriptionItem>
    </DescriptionList>
  );
}
