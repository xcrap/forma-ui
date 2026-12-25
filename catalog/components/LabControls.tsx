import { useId, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Switch, Tabs } from 'formafui/react';
import { isIdle, type Choice } from '../playground/model';
import { StyleKnobs, type StyleKnobsProps } from './StyleKnobs';
import { ValueMenu } from './ValueMenu';

const isOn = (value: string) => value === 'Visible' || value === 'Shown';
/** Something that is there or not is a switch. Any other choice says more in its own words. */
const isSwitch = ({ values }: Choice) =>
  values.length === 2 && values.includes('Hidden') && values.some(isOn);

/**
 * What the component can be told, as names and values: its options, and the variables of its style
 * behind a second tab. Every row is built the same way, whatever it changes.
 */
export function LabControls({
  choices,
  options,
  onOption,
  style,
  changed,
  onReset,
}: {
  choices: readonly Choice[];
  /** What is chosen, in the order of the choices. */
  options: readonly string[];
  onOption: (index: number, value: string) => void;
  style: StyleKnobsProps;
  /** Something differs from how the component comes. */
  changed: boolean;
  onReset: () => void;
}) {
  const id = useId();
  // A link that only changes the style opens on the style.
  const [first] = useState(() =>
    Object.keys(style.values).length && choices.every(({ initial }, i) => options[i] === initial)
      ? 'style'
      : 'options',
  );
  const fields = (
    <div className="lab-fields">
      {choices.map((choice, i) => (
        <div
          key={choice.label}
          className="lab-row"
          data-control={choice.label}
          data-set={options[i] === choice.initial ? undefined : ''}
          data-idle={isIdle(choice, choices, options) || undefined}
        >
          {isSwitch(choice) ? (
            <>
              <label htmlFor={id + i}>{choice.label}</label>
              <Switch
                id={id + i}
                size="sm"
                disabled={isIdle(choice, choices, options)}
                checked={isOn(options[i])}
                onChange={({ currentTarget: { checked } }) =>
                  onOption(
                    i,
                    choice.values.find((value) => isOn(value) === checked)!,
                  )
                }
              />
            </>
          ) : (
            <>
              <span aria-hidden="true">{choice.label}</span>
              <ValueMenu
                name={choice.label}
                values={choice.values.map((value) => ({ value, label: value }))}
                value={options[i]}
                disabled={isIdle(choice, choices, options)}
                onChange={(value) => onOption(i, value)}
              />
            </>
          )}
        </div>
      ))}
    </div>
  );
  return (
    <div className="lab-controls">
      <Tabs
        label="Settings of the component"
        appearance="underline"
        size="sm"
        defaultValue={first}
        items={[
          { value: 'options', label: 'Options', content: fields },
          { value: 'style', label: 'Style', content: <StyleKnobs {...style} /> },
        ]}
      />
      <Button
        variant="ghost"
        size="sm"
        className="lab-reset"
        disabled={!changed}
        onClick={({ currentTarget }) => {
          // The button turns itself off, and would take the focus with it.
          currentTarget
            .parentElement!.querySelector<HTMLElement>('[aria-selected="true"]')
            ?.focus();
          onReset();
        }}
      >
        <RotateCcw aria-hidden="true" />
        Reset
      </Button>
    </div>
  );
}
