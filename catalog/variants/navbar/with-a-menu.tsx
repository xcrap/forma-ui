import { Brand, Dropdown, Icon, Navbar } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar
      label="Edition with a menu"
      brand={
        <Brand href="/examples/html/" mark={<Icon name="layers" />}>
          Edition
        </Brand>
      }
    >
      <a href="/examples/html/">Desk</a>
      <Dropdown id="menu-islands" label="Islands" triggerProps={{ variant: 'ghost' }}>
        <a href="/examples/html/?island=faial">Faial</a>
        <a href="/examples/html/?island=flores" aria-current="page">
          Flores
        </a>
        <a href="/examples/html/?island=pico">Pico</a>
        <a href="/examples/html/?island=sao-miguel">São Miguel</a>
      </Dropdown>
      <a href="/examples/html/?status=published">Published</a>
    </Navbar>
  );
}
