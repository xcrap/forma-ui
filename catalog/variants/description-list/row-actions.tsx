import { Badge, Button, DescriptionItem, DescriptionList } from '@forma-ui/react';

export default function Example() {
  return (
    <DescriptionList dividers>
      <DescriptionItem
        term="Preview link"
        action={
          <Button size="sm" variant="ghost" copyFrom="preview-link">
            Copy
          </Button>
        }
      >
        <code id="preview-link">https://preview.edition.example/tide-tables</code>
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
