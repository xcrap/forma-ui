import { Carousel } from '@forma-ui/react';
const chapters = [
  {
    id: 'location',
    title: 'Choose the location',
    body: 'Scout the foreground and record the bearing of the sunrise.',
  },
  {
    id: 'exposure',
    title: 'Set the exposure',
    body: 'Meter for the brightest cloud and check the histogram.',
  },
  {
    id: 'sequence',
    title: 'Build the sequence',
    body: 'Shoot a wide frame, a detail and a quiet closing image.',
  },
];
export default function Example() {
  return (
    <Carousel
      label="Field photography handbook"
      indicators
      slides={chapters.map((chapter, i) => ({
        id: chapter.id,
        label: chapter.title,
        content: (
          <article data-part="caption">
            <small>Chapter {i + 1}</small>
            <h3>{chapter.title}</h3>
            <p>{chapter.body}</p>
          </article>
        ),
      }))}
    />
  );
}
