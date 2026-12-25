import { Skeleton } from 'formafui/react';

export default function Example() {
  return (
    <div data-part="skeleton-article" role="status" aria-label="Loading article preview">
      <Skeleton shape="block" />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
