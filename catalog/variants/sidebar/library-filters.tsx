import { useRef, useState } from 'react';
import {
  Button,
  Cluster,
  Dialog,
  DialogClose,
  Field,
  Gallery,
  Icon,
  Input,
  Popover,
  Sidebar,
} from 'formafui/react';

const library = '/examples/html/?category=';
const labels = ['Cinematic', 'Coast', 'Dawn', 'Film', 'Low light', 'Travel'];
const photos = [
  { value: 'sunset', title: 'Sunset on Pico' },
  { value: 'dawn', title: 'First light' },
  { value: 'violet', title: 'Blue hour' },
  { value: 'horizon', title: 'Two islands away' },
];
const button = { variant: 'ghost', iconOnly: true, size: 'sm' } as const;

export default function Example() {
  const [name, setName] = useState('Photography');
  const input = useRef<HTMLInputElement>(null);

  return (
    <Sidebar
      id="media-library"
      label="Library filters"
      placement="end"
      current={library + 'photos'}
      bar={<strong>Media library</strong>}
      groups={[
        {
          label: 'Categories',
          action: (
            <Popover
              id="category-help"
              label="About categories"
              trigger={<Icon name="info" />}
              triggerProps={{ ...button, 'aria-label': 'About categories' }}
            >
              Each item belongs to one category and can carry several labels.
            </Popover>
          ),
          items: [
            {
              label: name,
              href: library + 'photos',
              icon: <Icon name="image" />,
              count: photos.length,
              action: (
                <Dialog
                  id="edit-category"
                  title="Edit category"
                  trigger={<Icon name="pencil" />}
                  triggerProps={{ ...button, 'aria-label': 'Edit ' + name }}
                  onOpenChange={(open) => {
                    if (open) input.current!.value = name;
                  }}
                >
                  <form method="dialog" onSubmit={() => setName(input.current!.value.trim())}>
                    <Field>
                      <label htmlFor="category-name">Category name</label>
                      <Input
                        id="category-name"
                        ref={input}
                        defaultValue={name}
                        required
                        pattern=".*\S.*"
                      />
                    </Field>
                    <Cluster align="end">
                      <DialogClose variant="secondary">Cancel</DialogClose>
                      <Button type="submit">Save</Button>
                    </Cluster>
                  </form>
                </Dialog>
              ),
            },
            {
              label: 'Illustration',
              href: library + 'art',
              icon: <Icon name="palette" />,
              count: 8,
            },
            {
              label: 'Writing',
              href: library + 'text',
              icon: <Icon name="file-text" />,
              count: 12,
            },
          ],
        },
        {
          label: 'Labels',
          layout: 'chips',
          items: labels.map((label) => ({
            label,
            href: '/examples/html/?label=' + encodeURIComponent(label),
          })),
        },
      ]}
    >
      <Gallery
        label="Island light"
        columns={2}
        viewer
        items={photos.map(({ value, title }) => ({
          value,
          title,
          src: '/examples/html/art/' + value + '.webp',
          full: '/examples/html/art/' + value + '.webp',
          width: 1120,
          height: 747,
        }))}
      />
    </Sidebar>
  );
}
