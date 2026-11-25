import { Skeleton } from '@forma-ui/react';

export default function Example() {
  return (
    <div data-part="skeleton-article" role="status" aria-label="Loading article preview">
      <Skeleton shape="block" />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
