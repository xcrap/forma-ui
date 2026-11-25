import { Card, CardBody, CardHeader, CardTitle, Description, FilePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardHeader>
        <CardTitle>Cover photographs</CardTitle>
        <Description>Review your selection before submitting it.</Description>
      </CardHeader>
      <CardBody>
        <FilePicker
          label="Story photos"
          hint="Select one or more image files."
          name="photos"
          accept="image/*"
          multiple
        />
      </CardBody>
    </Card>
  );
}
