import { Navbar } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar label="Edition links">
      <a href="/examples/html/">Desk</a>
      <a href="/examples/html/?status=draft">Drafts</a>
      <a href="/examples/html/?status=published" aria-current="page">
        Published
      </a>
    </Navbar>
  );
}
