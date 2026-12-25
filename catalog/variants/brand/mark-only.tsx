import { Brand, Icon } from 'formafui/react';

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
