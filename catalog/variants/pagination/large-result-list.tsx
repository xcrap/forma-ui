import { useState } from 'react';
import { Pagination } from '@forma-ui/react';

const total = 312;

export default function Example() {
  const [page, setPage] = useState(3);
  const [size, setSize] = useState(24);
  const last = Math.min(page * size, total);
  return (
    <Pagination
      label="Photographs"
      count={Math.ceil(total / size)}
      current={page}
      href={(to) => '/examples/html/?page=' + to}
      onPageChange={setPage}
      summary={`${(page - 1) * size + 1}–${last} of ${total}`}
      pageSize={size}
      pageSizes={[24, 48, 96]}
      onPageSizeChange={(next) => {
        setSize(next);
        setPage(1);
      }}
    />
  );
}
