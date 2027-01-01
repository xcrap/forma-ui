import { Icon, Navbar } from 'formafui/react';

const days = {
  Today: [
    ['Café Aurora', 'Coffee and a roll', '−€3.80'],
    ['Marta Rocha', 'Half of the boat', '+€120.00'],
    ['Mercado 31', 'Groceries', '−€42.15'],
  ],
  Yesterday: [
    ['Rail pass', 'Monthly', '−€40.00'],
    ['Livraria Sá', 'Two books', '−€31.90'],
    ['Interest', 'Savings', '+€6.24'],
  ],
  Monday: [
    ['Nova Studio', 'Salary', '+€2,480.00'],
    ['Rent', 'Rua das Flores 8', '−€840.00'],
    ['Water', 'April', '−€18.60'],
  ],
};

export default function Example() {
  return (
    <div data-part="screen" tabIndex={0} role="region" aria-label="Account">
      <section id="balance" aria-labelledby="balance-title">
        <p data-part="above">Saldo</p>
        <h2 id="balance-title">€4,218.40</h2>
        {Object.entries(days).map(([day, payments]) => (
          <div key={day}>
            <h3>{day}</h3>
            <div data-part="rows">
              {payments.map(([name, detail, amount]) => (
                <p key={name}>
                  <span>
                    {name} <small>{detail}</small>
                  </span>
                  <b>{amount}</b>
                </p>
              ))}
            </div>
          </div>
        ))}
      </section>
      <Navbar label="Saldo" placement="bottom" appearance="floating">
        <a href="#balance" aria-current="page">
          <Icon name="house" />
          <span data-part="label">Overview</span>
        </a>
        <a href="/examples/html/saldo/payments/">
          <Icon name="list" />
          <span data-part="label">Payments</span>
        </a>
        <a href="/examples/html/saldo/cards/">
          <Icon name="credit-card" />
          <span data-part="label">Cards</span>
        </a>
        <a href="/examples/html/saldo/goals/">
          <Icon name="flag" />
          <span data-part="label">Goals</span>
        </a>
      </Navbar>
    </div>
  );
}
