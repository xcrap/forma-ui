import { useMemo } from 'react';
import { stylesFor } from '../example-styles';
import { SourceFold } from './SourceFold';

/** The rules of its own that a sample needs to look the same elsewhere. Most have none. */
export const useStylesFor = (markup: string) => useMemo(() => stylesFor(markup), [markup]);

export function LayoutStyles({
  styles,
  name,
  copied,
}: {
  styles: string;
  name: string;
  /** Whether the button at the code above takes these along. It cannot do that in React. */
  copied: boolean;
}) {
  if (!styles) return null;
  return (
    <SourceFold
      title={copied ? 'Layout styles, copied with the HTML' : 'It also needs these layout styles'}
      label={name + '.css'}
      source={styles}
    />
  );
}
