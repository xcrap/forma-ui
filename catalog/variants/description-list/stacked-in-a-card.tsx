import {
  Card,
  CardBody,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  Stack,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardBody>
        <Stack>
          <CardTitle>Original scan</CardTitle>
          <DescriptionList layout="stacked">
            <DescriptionItem term="File name">
              pico-vineyards-lajido-to-criacao-velha-2025-10-14-final-retouched.tiff
            </DescriptionItem>
            <DescriptionItem term="Checksum">
              <code>9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08</code>
            </DescriptionItem>
            <DescriptionItem term="Usage">
              One print edition and the website, until 2027.
            </DescriptionItem>
          </DescriptionList>
        </Stack>
      </CardBody>
    </Card>
  );
}
