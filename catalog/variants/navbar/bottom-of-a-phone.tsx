import { Icon, Navbar } from '@forma-ui/react';

export default function Example() {
  return (
    <Navbar label="Bank" placement="bottom">
      <a href="/examples/html/saldo/" aria-current="page">
        <Icon name="house" />
        Overview
      </a>
      <a href="/examples/html/saldo/payments/">
        <Icon name="list" />
        Payments
      </a>
      <a href="/examples/html/saldo/cards/">
        <Icon name="credit-card" />
        Cards
      </a>
      <a href="/examples/html/saldo/goals/">
        <Icon name="flag" />
        Goals
      </a>
    </Navbar>
  );
}
