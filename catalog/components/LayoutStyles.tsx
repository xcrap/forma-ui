import { useMemo } from 'react';
import { stylesFor } from '../example-styles';
import { SourceFold } from './SourceFold';

/** The rules of its own that a sample needs to look the same elsewhere. Most have none. */
export function LayoutStyles({ markup, name }: { markup: string; name: string }) {
  const styles = useMemo(() => stylesFor(markup), [markup]);
  if (!styles) return null;
  return (
    <SourceFold
      title="Layout styles, for this example only"
      label={name + '.css'}
      source={styles}
    />
  );
}
