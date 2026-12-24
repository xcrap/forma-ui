import { useState } from 'react';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Cluster,
  Description,
  FilePicker,
  FormField,
  Input,
  Stack,
  Text,
  Textarea,
} from '@forma-ui/react';

const limit = 5_000_000;

export default function PhotoForm() {
  const [message, setMessage] = useState('');
  return (
    <Card layout="panel" fullWidth>
      <CardHeader>
        <CardTitle>Send photos</CardTitle>
        <Description>For the story about the tide gauge.</Description>
      </CardHeader>
      <CardBody>
        <form
          onChange={() => setMessage('')}
          onReset={() => setMessage('')}
          onSubmit={(event) => {
            event.preventDefault();
            // The files are in the form data, next to the text.
            const photos = new FormData(event.currentTarget).getAll('photos');
            setMessage(photos.length === 1 ? '1 photo sent.' : photos.length + ' photos sent.');
          }}
        >
          <Stack>
            <FilePicker
              label="Photos"
              name="photos"
              hint="WebP or JPEG, up to 5 MB each."
              accept="image/webp,image/jpeg"
              multiple
              required
              data-error-required="Choose at least one photo."
              onChange={({ currentTarget }) => {
                const large = [...(currentTarget.files ?? [])].find(({ size }) => size > limit);
                // The form is not sent while the field has a message of its own.
                currentTarget.setCustomValidity(large ? `${large.name} is over 5 MB.` : '');
              }}
            />
            <FormField label="Photographer">
              <Input name="credit" defaultValue="Marta Rocha" autoComplete="name" />
            </FormField>
            <FormField label="Caption">
              <Textarea
                name="caption"
                rows={3}
                defaultValue="The tide gauge at Horta, read by hand twice a day."
              />
            </FormField>
            <Cluster>
              <Button type="submit">Send photos</Button>
              <Text size="sm" tone="muted" role="status">
                {message}
              </Text>
            </Cluster>
          </Stack>
        </form>
      </CardBody>
    </Card>
  );
}
