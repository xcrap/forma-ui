import { useState } from 'react';
import { Dropdown } from '@forma-ui/react';

const accounts = [
  { value: 'all', label: 'All accounts', trailing: '€14,820.36' },
  { value: 'everyday', label: 'Everyday', trailing: '€2,406.12' },
  { value: 'savings', label: 'Savings', trailing: '€12,414.24' },
];

export default function Example() {
  const [account, setAccount] = useState('all');
  return (
    <Dropdown
      label={accounts.find(({ value }) => value === account)?.label}
      triggerProps={{ variant: 'ghost' }}
      items={accounts.map((item) => ({ ...item, kind: 'radio', checked: item.value === account }))}
      onSelect={setAccount}
    />
  );
}
