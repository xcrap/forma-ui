import { Dropdown } from 'formafui/react';

/** The value of a row is the button, and the button opens the other values. */
export function ValueMenu({
  name,
  values,
  value,
  describedBy,
  disabled,
  onChange,
}: {
  name: string;
  values: readonly { value: string; label: string }[];
  /** Nothing when the value is none of these. */
  value?: string;
  describedBy?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const label = values.find((one) => one.value === value)?.label ?? 'Default';
  return (
    <Dropdown
      className="lab-value"
      size="sm"
      align="end"
      label={label}
      triggerProps={{
        variant: 'ghost',
        disabled,
        'aria-label': name + ': ' + label,
        'aria-describedby': describedBy,
      }}
      menuLabel={name}
      items={values.map((one) => ({ ...one, kind: 'radio', checked: one.value === value }))}
      onSelect={onChange}
    />
  );
}
