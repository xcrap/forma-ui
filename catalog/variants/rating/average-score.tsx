import { RatingValue } from '@forma-ui/react';

const stories = [
  { title: 'Into the caldera', score: 4.6, readers: 212 },
  { title: 'The harbor at dusk', score: 3.9, readers: 87 },
  { title: 'A vineyard on lava', score: 2.5, readers: 19 },
];

export default function Example() {
  return (
    <ul role="list" data-part="scores">
      {stories.map(({ title, score, readers }) => (
        <li key={title}>
          <span>{title}</span>
          <span>
            <RatingValue value={score} size="sm" />
            <strong aria-hidden="true">{score}</strong>
            <small>{readers} readers</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
