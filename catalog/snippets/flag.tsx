import { Flag } from '@forma-ui/react';

export default function Example() {
  return (
    <ul role="list" data-part="locale-list" aria-label="Editorial bureaus">
      <li>
        <Flag country="PT" label="Portugal" /> Ponta Delgada
      </li>
      <li>
        <Flag country="CA" label="Canada" /> Toronto
      </li>
      <li>
        <Flag country="US" label="United States" /> Boston
      </li>
    </ul>
  );
}
