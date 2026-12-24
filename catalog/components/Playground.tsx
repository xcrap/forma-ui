import { useId, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getLab } from '../playground';
import type { EntryId } from '../registry';
import { htmlCode, reactCode } from '../playground/source';
import { NativePreview } from './NativePreview';
import { CodeBlock } from './CodeBlock';
import { LayoutStyles } from './LayoutStyles';

export default function Playground({
  id,
  name,
  dark,
  mode,
}: {
  id: EntryId;
  name: string;
  dark: boolean;
  mode: 'html' | 'react';
}) {
  const lab = getLab(id);
  const uid = useId();
  const defaults = useMemo(() => lab.choices.map((c) => c.initial), [lab]);
  const [values, setValues] = useState<readonly string[]>(defaults);
  const element = useMemo(() => lab.render(values), [lab, values]);
  const markup = useMemo(() => htmlCode(element, lab.nativeScript), [element, lab]);
  const code = useMemo(
    () => (mode === 'html' ? markup : reactCode(element)),
    [element, markup, mode],
  );
  const dirty = values.some((v, i) => v !== defaults[i]);
  function change(index: number, value: string) {
    setValues((current) => current.map((old, i) => (i === index ? value : old)));
  }
  return (
    <div className="lab-frame" data-playground={id}>
      <div className="detail-stage lab-stage" data-example={id}>
        {mode === 'html' ? (
          <NativePreview title={name + ' configured HTML example'} source={code} dark={dark} />
        ) : (
          <div className="react-example">
            <div key={JSON.stringify(values)} data-preview-content="">
              {element}
            </div>
          </div>
        )}
      </div>
      <div className="lab-controls">
        <div className="lab-fields">
          {lab.choices.map((field, i) => (
            <fieldset key={field.label} data-control={field.label}>
              <legend>{field.label}</legend>
              <div className="lab-values">
                {field.values.map((value) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name={uid + '-' + i}
                      value={value}
                      checked={values[i] === value}
                      onChange={() => change(i, value)}
                    />
                    <span>{value}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <button
          type="button"
          className="lab-reset"
          disabled={!dirty}
          onClick={() => setValues(defaults)}
        >
          <RotateCcw aria-hidden="true" />
          Reset
        </button>
      </div>
      <details className="lab-code" open>
        <summary>{mode === 'html' ? 'HTML' : 'React'} code</summary>
        <CodeBlock label={id + (mode === 'html' ? '.html' : '.tsx')} source={code} live />
      </details>
      <LayoutStyles markup={markup} name={id} />
    </div>
  );
}
