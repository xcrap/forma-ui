import type { ReactNode } from 'react';
import { Badge, Button, Checkbox, Input, Select, Switch } from '@forma-ui/react';
import { densities, dimensions, looks, type Dimension } from '@forma-ui/core/theme';
import { lookIds, useAllLooks } from './LookPicker';

const measures: [Dimension, string][] = [
  ['radius', 'corner'],
  ['line', 'line'],
  ['spacing', 'space'],
  ['height', 'height'],
  ['type', 'text'],
  ['motion', 'motion'],
];

/** Every look as one strip of the same controls, with the measures it sets. */
export function LookStrips({ mark }: { mark: (text: string) => ReactNode }) {
  const ready = useAllLooks();
  return (
    <ul role="list" className="look-strips" data-ready={ready || undefined}>
      {lookIds.map((id) => (
        <li key={id}>
          <div className="look-strip-name">
            {mark(`data-look="${id}"`)}
            <p>{looks[id].detail}</p>
          </div>
          <div className="look-strip" data-look={id} inert aria-hidden="true">
            <Button tabIndex={-1}>Publish</Button>
            <Button variant="secondary" tabIndex={-1}>
              Preview
            </Button>
            <Input defaultValue="Tide tables" tabIndex={-1} />
            <Badge variant="success" dot>
              Live
            </Badge>
            <Checkbox defaultChecked tabIndex={-1} />
            <Switch defaultChecked tabIndex={-1} />
          </div>
          <dl>
            {measures.map(([key, name]) => (
              <div key={key}>
                <dt>{name}</dt>
                <dd>
                  {looks[id][key]} {dimensions[key].unit}
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}

const rows = ['Tide tables', 'A walking map', 'Harbor notes'];

/** The same small form and list in the three densities, in the look that is set. */
export function DensityColumns({ mark }: { mark: (text: string) => ReactNode }) {
  return (
    <div className="density-columns">
      {densities.map((density) => (
        <div key={density}>
          <div className="density-sample" data-density={density} inert aria-hidden="true">
            <div>
              <Select defaultValue="all" tabIndex={-1}>
                <option value="all">All stories</option>
              </Select>
              <Button tabIndex={-1}>New story</Button>
            </div>
            <ul role="list">
              {rows.map((row, index) => (
                <li key={row}>
                  <Checkbox defaultChecked={index === 0} tabIndex={-1} />
                  {row}
                </li>
              ))}
            </ul>
          </div>
          {mark(`data-density="${density}"`)}
        </div>
      ))}
    </div>
  );
}
