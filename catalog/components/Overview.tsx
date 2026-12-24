import { useEffect, useState, useTransition } from 'react';
import { entries, isPattern } from '../registry';
import { Begin } from './front/Begin';
import { Change } from './front/Change';
import { Closer } from './front/Closer';
import { Lights } from './front/Lights';
import { Made } from './front/Made';
import { Names } from './front/Names';
import { Night } from './front/Night';
import { Opening } from './front/Opening';

const count = entries.filter((entry) => !isPattern(entry)).length;

/** The start page. Its first screen is also in index.html, and its styles are in front.css. */
export function Overview() {
  const [ready, setReady] = useState(false);
  const [below, setBelow] = useState(false);
  const [, startTransition] = useTransition();
  useEffect(() => {
    // The components on the stage are at work by now: the effects of what is inside run first.
    setReady(true);
    // What lies below the window does not hold them up.
    startTransition(() => setBelow(true));
  }, []);
  return (
    <div className="front">
      <Opening count={count} ready={ready} />
      {below && (
        <>
          <Change />
          <Night />
          <Closer />
          <Lights />
          <Made />
          <Names />
          <Begin />
        </>
      )}
    </div>
  );
}
