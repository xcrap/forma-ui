import {
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  HoldButton,
} from 'formafui/react';

// Stands in for a request to your server.
const pay = () => new Promise((resolve) => setTimeout(resolve, 1200));

export default function Example() {
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Your order</CardTitle>
      </CardHeader>
      <CardBody>
        <DescriptionList>
          <DescriptionItem term="Caldera, signed print">€9.90</DescriptionItem>
          <DescriptionItem term="Postage">€2.50</DescriptionItem>
        </DescriptionList>
      </CardBody>
      <CardFooter>
        <HoldButton
          appearance="solid"
          size="lg"
          fullWidth
          doneTick="stay"
          doneLabel="Paid"
          onClick={pay}
        >
          Hold to pay €12.40
        </HoldButton>
      </CardFooter>
    </Card>
  );
}
