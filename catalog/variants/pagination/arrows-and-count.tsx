import { Pagination } from '@forma-ui/react';

export default function Example() {
  return (
    <Pagination
      label="Proof pages"
      layout="compact"
      appearance="outline"
      count={13}
      current={3}
      href={(page) => '/examples/html/?page=' + page}
    />
  );
}
