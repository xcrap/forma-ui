import { entries, isPattern } from '../registry';
import { Begin } from './front/Begin';
import { Closer } from './front/Closer';
import { Forming } from './front/Forming';
import { Lights } from './front/Lights';
import { Made } from './front/Made';
import { Names } from './front/Names';
import { Night } from './front/Night';
import { Opening } from './front/Opening';

const count = entries.filter((entry) => !isPattern(entry)).length;

/** The start page. Its first screen is also in index.html, and its styles are in front.css. */
export function Overview() {
  return (
    <div className="front">
      <Opening count={count} />
      <Forming />
      <Night />
      <Closer />
      <Lights />
      <Made />
      <Names />
      <Begin />
    </div>
  );
}
