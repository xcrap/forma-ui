import { Meter } from '@forma-ui/react';

export default function Example() {
  return (
    <div data-fui="cluster" style={{ gap: 'var(--fui-space-6) var(--fui-space-8)' }}>
      <Meter
        variant="ring"
        label="Pages sold"
        value={27}
        max={36}
        valueText="75%"
        help="27 of 36 advertising pages"
      />
      <Meter
        variant="ring"
        label="Freelance budget"
        value={4600}
        max={5000}
        low={4000}
        high={4800}
        optimum={0}
        valueText="92%"
        help="€400 left until January"
      />
    </div>
  );
}
