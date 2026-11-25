import { Skeleton } from '@forma-ui/react';

export default function Example() {
  return (
    <div data-part="skeleton-profile" role="status" aria-label="Loading contributor">
      <Skeleton shape="avatar" />
      <div>
        <Skeleton />
        <Skeleton />
      </div>
    </div>
  );
}
