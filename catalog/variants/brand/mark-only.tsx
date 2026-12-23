import { Brand, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Brand
      href="/examples/html/"
      display="mark"
      aria-label="Edition home"
      mark={<Icon name="layers" />}
    >
      Edition
    </Brand>
  );
}
