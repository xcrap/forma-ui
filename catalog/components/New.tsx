import { Badge } from 'formafui/react';
import { isNew } from '../additions';

/** Stands beside the name of a component in its first month. */
export function New({ id }: { id: string }) {
  if (!isNew(id)) return null;
  return (
    <Badge tone="info" size="sm">
      New
    </Badge>
  );
}
