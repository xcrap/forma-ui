import { useMemo } from 'react';
import { stylesFor } from '../example-styles';
import { CodeBlock } from './CodeBlock';

/** The rules of its own that a sample needs to look the same elsewhere. Most have none. */
export function LayoutStyles({ markup, name }: { markup: string; name: string }) {
  const styles = useMemo(() => stylesFor(markup), [markup]);
  if (!styles) return null;
  return (
    <details className="lab-code">
      <summary>Layout styles, for this example only</summary>
      <CodeBlock source={styles} label={name + '.css'} />
    </details>
  );
}
