import { useEffect, useState, type ReactNode } from 'react';
import { Button, Card, RadioGroup, Switch } from '@forma-ui/react';
import { loadLook, looks, type Look } from '@forma-ui/core/theme';

export const lookIds = Object.keys(looks) as Look[];

let loaded = false;
let loading: Promise<unknown> | undefined;
/** Fetches the files of all looks once. One that does not arrive leaves its own sample plain. */
export function loadAllLooks() {
  loading ??= Promise.allSettled(lookIds.map((id) => loadLook(id))).then(() => {
    loaded = true;
  });
  return loading;
}
/** Until all looks are here a sample would show the wrong one. */
export function useAllLooks() {
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    if (loaded) return;
    let here = true;
    void loadAllLooks().then(() => here && setReady(true));
    return () => {
      here = false;
    };
  }, []);
  return ready;
}

/** One sheet on the canvas of a look, made of the real components. */
function Sample({ look }: { look: Look }) {
  return (
    <div className="look-sample" data-look={look} data-density="default">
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
  hideLegend,
  children,
}: {
  value: Look;
  onChange: (value: Look) => void;
  /** Where a title around it says the same. */
  hideLegend?: boolean;
  /** Stands across from the title. */
  children?: ReactNode;
}) {
  const ready = useAllLooks();
  return (
    <div className="look-picker" data-ready={ready || undefined}>
      {children}
      <RadioGroup
        legend="Look"
        hideLegend={hideLegend}
        layout="tiles"
        options={lookIds.map((id) => ({
          value: id,
          label: looks[id].label,
          picture: <Sample look={id} />,
        }))}
        value={value}
        onValueChange={(look) => onChange(look as Look)}
      />
    </div>
  );
}
