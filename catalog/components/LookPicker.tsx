import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button, Card, Switch } from '@forma-ui/react';
import { loadLook, looks, type Look } from '@forma-ui/core/theme';

export const lookIds = Object.keys(looks) as Look[];

let loaded = false;
let loading: Promise<unknown> | undefined;
/** Fetches the files of all looks once. Until they are here a sample would show the wrong one. */
export function useAllLooks() {
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    if (loaded) return;
    let here = true;
    // A file that does not arrive leaves its own sample plain, and the others as they are.
    loading ??= Promise.allSettled(lookIds.map((id) => loadLook(id)));
    void loading.then(() => {
      loaded = true;
      if (here) setReady(true);
    });
    return () => {
      here = false;
    };
  }, []);
  return ready;
}

/** One sheet on the canvas of a look, made of the real components. */
function Sample({ look }: { look: Look }) {
  return (
    <div className="look-sample" data-look={look} data-density="default" inert aria-hidden="true">
      <Card>
        <div>
          <strong>Aa</strong>
          <Switch defaultChecked tabIndex={-1} />
        </div>
        <Button size="sm" tabIndex={-1}>
          Save
        </Button>
      </Card>
    </div>
  );
}

export function LookPicker({
  value,
  onChange,
  children,
}: {
  value: Look;
  onChange: (value: Look) => void;
  /** Stands across from the title. */
  children?: ReactNode;
}) {
  const name = useId();
  const ready = useAllLooks();
  return (
    <fieldset className="look-picker" data-ready={ready || undefined}>
      <legend>Look</legend>
      {children}
      <div>
        {lookIds.map((id) => (
          <div className="look-option" key={id}>
            <Sample look={id} />
            <label title={looks[id].detail}>
              <input
                type="radio"
                name={name}
                value={id}
                checked={value === id}
                onChange={() => onChange(id)}
              />
              {looks[id].label}
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
