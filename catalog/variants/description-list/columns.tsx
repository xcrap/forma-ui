import { Badge, DescriptionItem, DescriptionList } from '@forma-ui/react';

export default function Example() {
  return (
    <DescriptionList layout="grid" dividers>
      <DescriptionItem term="Edition">Atlantic, winter 2025</DescriptionItem>
      <DescriptionItem term="Editor">Ana Freitas</DescriptionItem>
      <DescriptionItem term="Printer">Gráfica do Faial</DescriptionItem>
      <DescriptionItem term="Print run">12,000 copies</DescriptionItem>
      <DescriptionItem term="Paper">Uncoated, 120 g</DescriptionItem>
      <DescriptionItem term="Proofs">
        <Badge variant="info" dot>
          Second round
        </Badge>
      </DescriptionItem>
    </DescriptionList>
  );
}
