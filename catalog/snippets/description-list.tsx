import { Badge, DescriptionItem, DescriptionList } from '@forma-ui/react';

export default function Example() {
  return (
    <DescriptionList dividers>
      <DescriptionItem term="Story">Working the black sand</DescriptionItem>
      <DescriptionItem term="Status">
        <Badge variant="success" dot>
          Approved
        </Badge>
      </DescriptionItem>
      <DescriptionItem term="Photographer">
        <a href="/examples/html/">Rui Melo</a>
      </DescriptionItem>
      <DescriptionItem term="Edition">Atlantic, winter 2025</DescriptionItem>
      <DescriptionItem term="Length">1,840 words, 9 photographs</DescriptionItem>
    </DescriptionList>
  );
}
