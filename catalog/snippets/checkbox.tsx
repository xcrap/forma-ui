import { useId, useState } from 'react';
import { Checkbox, CheckboxGroup, CheckboxOption } from '@forma-ui/react';

const preferences = [
  { value: 'reviews', label: 'Review requests', description: 'When a teammate sends you a draft.' },
  {
    value: 'publication',
    label: 'Publication updates',
    description: 'When a scheduled story goes live.',
  },
];

function Option({
  label,
  description,
  ...input
}: React.ComponentProps<typeof Checkbox> & {
  label: string;
  description: string;
}) {
  const id = useId();
  return (
    <CheckboxOption>
      <Checkbox {...input} aria-labelledby={id} aria-describedby={id + '-hint'} />
      <span data-part="label" id={id}>
        {label}
      </span>
      <small data-part="description" id={id + '-hint'}>
        {description}
      </small>
    </CheckboxOption>
  );
}

export default function Example() {
  const [selected, setSelected] = useState(['reviews']);
  const allChecked = selected.length === preferences.length;

  return (
    <CheckboxGroup>
      <legend>Email notifications</legend>
      <Option
        label="All optional updates"
        description="Turn both editorial notifications on or off."
        checked={allChecked}
        indeterminate={selected.length > 0 && !allChecked}
        onChange={(event) =>
          setSelected(event.target.checked ? preferences.map((item) => item.value) : [])
        }
      />
      {preferences.map(({ value, label, description }) => (
        <Option
          key={value}
          name="updates"
          value={value}
          label={label}
          description={description}
          checked={selected.includes(value)}
          onChange={(event) =>
            setSelected(
              event.target.checked
                ? [...selected, value]
                : selected.filter((current) => current !== value),
            )
          }
        />
      ))}
      <Option
        label="Security notices"
        description="Required for everyone in this workspace."
        checked
        disabled
      />
    </CheckboxGroup>
  );
}
