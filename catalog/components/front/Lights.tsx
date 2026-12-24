import { useId, useRef, useState } from 'react';
import { Button, Card, Chart, FormField, Input, Slider, Stat, Switch } from '@forma-ui/react';
import { loadLook, looks, type Look } from '@forma-ui/core/theme';
import { useThemeState } from '../theme-store';
import { water } from './water';

const names = Object.keys(looks) as Look[];
const loadAll = () => void Promise.all(names.map((name) => loadLook(name))).catch(() => {});

/** One screen in the four looks. The section wears the look, so its ground changes with it. */
export function Lights() {
  const id = useId();
  const { theme } = useThemeState();
  const [chosen, setChosen] = useState<Look>();
  const wanted = useRef<Look>(undefined);
  const look = chosen ?? theme.look;

  async function wear(next: Look) {
    wanted.current = next;
    await loadLook(next).catch(() => {});
    // Another one was pressed while the file was on its way.
    if (wanted.current === next) setChosen(next);
  }

  return (
    <section
      className="front-lights"
      aria-labelledby="front-lights"
      data-ui="theme"
      data-look={look}
      onPointerEnter={loadAll}
      onFocus={loadAll}
    >
      <h2 id="front-lights">One family, four lights.</h2>
      <fieldset>
        <legend className="visually-hidden">Look</legend>
        {names.map((name) => (
          <label key={name}>
            <input
              type="radio"
              name={id}
              data-lamp={name}
              checked={look === name}
              onChange={() => wear(name)}
            />
            {looks[name].label}
          </label>
        ))}
      </fieldset>
      <div className="front-board">
        <Card className="front-card">
          <div className="front-figures">
            <Stat label="Water now" value="1.3" unit="m" />
            <Stat label="High water" value="16:17" />
            <Stat label="Range" value="1.0" unit="m" />
          </div>
          <Chart
            title="Water at Horta"
            variant="area"
            data={water}
            labelHeading="Hour"
            valueHeading="Meters"
            format={{ minimumFractionDigits: 1 }}
          />
        </Card>
        <Card className="front-card">
          <h3>Notice of high water</h3>
          <FormField label="Send to">
            <Input type="email" defaultValue="quay@example.com" />
          </FormField>
          <Slider label="Only from" min={1} max={1.6} step={0.1} defaultValue={1.3} unit=" m" />
          <label className="front-row">
            Every day
            <Switch defaultChecked />
          </label>
          <div className="front-row">
            <Button>Save notice</Button>
            <Button variant="ghost">Cancel</Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
