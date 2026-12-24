'use client';
import { useState } from 'react';
import { Badge, Cluster } from '@forma-ui/react';

export default function Example() {
  const [filters, setFilters] = useState(['Travel', 'In review', 'Rui Melo']);
  return (
    <Cluster role="group" aria-label="Filters">
      {filters.map((name) => (
        <Badge
          key={name}
          appearance="soft"
          onRemove={() => setFilters(filters.filter((other) => other !== name))}
        >
          {name}
        </Badge>
      ))}
    </Cluster>
  );
}
