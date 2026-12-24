import { Card, CardBody, DescriptionItem, DescriptionList } from '@forma-ui/react';

export default function Example() {
  return (
    <Card>
      <CardBody>
        <DescriptionList align="end" aria-label="Order 1042">
          <DescriptionItem term="June issue, 2 copies">€19.00</DescriptionItem>
          <DescriptionItem term="Folded map">€6.50</DescriptionItem>
          <DescriptionItem term="Shipping">€3.20</DescriptionItem>
          <DescriptionItem term="Total" total>
            €28.70
          </DescriptionItem>
        </DescriptionList>
      </CardBody>
    </Card>
  );
}
