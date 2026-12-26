import { useState } from 'react';
import { Button, Cluster, FileUpload, Stack, Text } from 'formafui/react';

export default function Example() {
  const [saved, setSaved] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // Every photograph is on the server by now, and the form has only what it calls them.
        const photos = new FormData(event.currentTarget).getAll('uploaded-photos');
        setSaved(`In the shop, with ${photos.length} photographs.`);
      }}
    >
      <Stack>
        <FileUpload
          id="form-that-waits-files"
          label="Photographs of the bowl"
          name="photos"
          layout="grid"
          fit="cover"
          multiple
          previewImages
          maxFiles={6}
          uploadUrl="/uploads"
          resumable
          sortable
          firstLabel="Cover"
          accept="image/jpeg,image/png,image/webp"
          dropLabel="Add photographs"
          hint="Up to 6. The first one is the cover."
        />
        <Cluster>
          <Button type="submit">Add to the shop</Button>
          <Text size="sm" tone="muted" role="status">
            {saved}
          </Text>
        </Cluster>
      </Stack>
    </form>
  );
}
