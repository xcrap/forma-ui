import { Carousel } from '@forma-ui/react';

const collections = [
  { id: 'field-notes', title: 'Field notes', description: 'Essays from the eastern islands.' },
  {
    id: 'archive',
    title: 'Archive selections',
    description: 'Previously unseen work from the studio.',
  },
  {
    id: 'interviews',
    title: 'In conversation',
    description: 'Interviews with independent publishers.',
  },
];

export default function Example() {
  return (
    <Carousel
      label="Editorial collections"
      slides={collections.map(({ id, title, description }, i) => ({
        id,
        label: title,
        content: (
          <article data-part="caption">
            <small>Collection 0{i + 1}</small>
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ),
      }))}
    />
  );
}
