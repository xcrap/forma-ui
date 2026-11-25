import { Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <ul data-part="icon-size-list" aria-label="Icon sizes">
      <li>
        <Icon name="image" size="sm" />
        Small
      </li>
      <li>
        <Icon name="image" />
        Medium
      </li>
      <li>
        <Icon name="image" size="lg" />
        Large
      </li>
    </ul>
  );
}
