import { Button, Cluster, Gallery } from 'formafui/react';

const sheet = [
  { value: 'horizon', alt: 'The outline of an island at first light' },
  { value: 'dawn', alt: 'A calm sea under a pale sky' },
  { value: 'sunset', alt: 'Red clouds over a dark mountain' },
  { value: 'dusk', alt: 'Pink clouds in a blue sky' },
  { value: 'violet', alt: 'A violet sky after sunset' },
  { value: 'night', alt: 'The channel at night' },
];

export default function Example() {
  return (
    <form
      method="post"
      action="/examples/html/"
      data-fui="stack"
      style={{ inlineSize: '26rem', maxInlineSize: '100%' }}
    >
      <Gallery
        label="The order of the photo essay"
        sortable
        orderName="order"
        size="sm"
        ratio="square"
        columns={3}
        defaultItems={sheet.map(({ value, alt }) => ({
          value,
          alt,
          src: '/examples/html/art/' + value + '.webp',
          width: 1120,
          height: 747,
        }))}
      />
      <Cluster>
        <Button type="submit">Save the order</Button>
      </Cluster>
    </form>
  );
}
