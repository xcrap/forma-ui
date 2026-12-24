import { entries, isPattern } from '../registry';
import { Gallery } from './Gallery';
import { MarkedUp } from './MarkedUp';
import { Posters } from './Showcase';

const count = entries.filter((entry) => !isPattern(entry)).length;

export function Overview() {
  return (
    <>
      <MarkedUp count={count} />
      <Gallery />
      <Posters />
    </>
  );
}
