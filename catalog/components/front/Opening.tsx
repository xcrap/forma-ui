import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import {
  Avatar,
  AvatarGroup,
  Button,
  ButtonLink,
  Calendar,
  Card,
  Chart,
  FormField,
  Icon,
  Input,
  Meter,
  NumberInput,
  Progress,
  Radio,
  Segmented,
  Slider,
  Switch,
  Textarea,
} from '@forma-ui/react';
import { periods, type Period } from './revenue';

/** True while the window is at least this wide. */
function useWidth(rem: number) {
  const query = `(width >= ${rem}rem)`;
  return useSyncExternalStore(
    (changed) => {
      const list = matchMedia(query);
      list.addEventListener('change', changed);
      return () => list.removeEventListener('change', changed);
    },
    () => matchMedia(query).matches,
  );
}

/**
 * One column of the stage. The columns stand in the shape of the hat over the o of the logo, and
 * scrolling levels them. One that the window cuts off is only a picture, so nobody tabs into it.
 */
function Column({ step, whole, children }: { step: number; whole: boolean; children: ReactNode }) {
  return (
    <div className="front-column" style={{ '--step': step } as CSSProperties} inert={!whole}>
      <div>{children}</div>
    </div>
  );
}

/** The largest card: one figure, one line, and the choice between three periods. */
function Revenue() {
  const [period, setPeriod] = useState<Period>('month');
  const { total, change, data } = periods[period];
  return (
    <Card className="front-card front-revenue">
      <header>
        <h2>Revenue</h2>
        <Segmented
          legend="Period"
          hideLegend
          size="sm"
          name="front-period"
          value={period}
          onValueChange={(value) => setPeriod(value as Period)}
          options={Object.entries(periods).map(([value, { label }]) => ({ value, label }))}
        />
        <p>{total}</p>
        <small>{change}</small>
      </header>
      <Chart
        title="Revenue"
        variant="area"
        data={data}
        labelHeading="Day"
        valueHeading="Revenue"
        values="none"
        format={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
      />
    </Card>
  );
}

export function Opening({ count, ready }: { count: number; ready: boolean }) {
  const three = useWidth(75);
  const five = useWidth(116);
  return (
    <section className="front-opening" aria-labelledby="front-title">
      {/* index.html has the same words and classes, for the time before the script. */}
      <header className="front-headline">
        <h1 id="front-title">HTML, in its best form.</h1>
        <p>
          {count} components made from native elements. Write them in any page, or import them in
          React.
        </p>
        <div className="front-links">
          <ButtonLink href="/guides/installation/">Get started</ButtonLink>
          <ButtonLink href="/components/" variant="secondary">
            See the components
          </ButtonLink>
        </div>
      </header>
      <div
        className="front-stage"
        role="group"
        aria-label="Components at work"
        data-ready={ready || undefined}
      >
        <Column step={2} whole={five}>
          <Card className="front-card">
            <FormField label="Name">
              <Input defaultValue="Leonor Melo" autoComplete="off" />
            </FormField>
            <FormField label="Email">
              <Input type="email" defaultValue="leonor@example.com" autoComplete="off" />
            </FormField>
            <FormField label="Note">
              <Textarea rows={3} defaultValue="Please call before the delivery." />
            </FormField>
          </Card>
        </Column>
        <Column step={1} whole={three}>
          <Card className="front-card">
            <h2>Notifications</h2>
            <label className="front-row">
              New orders
              <Switch defaultChecked />
            </label>
            <label className="front-row">
              Low stock
              <Switch defaultChecked />
            </label>
            <label className="front-row">
              Weekly summary
              <Switch />
            </label>
            <Slider label="Volume" min={0} max={100} defaultValue={64} unit="%" />
          </Card>
          <Card className="front-card">
            <div className="front-people">
              <h2>On this order</h2>
              <AvatarGroup aria-label="Ana, Marta and João">
                <Avatar aria-hidden="true">AF</Avatar>
                <Avatar aria-hidden="true">MR</Avatar>
                <Avatar aria-hidden="true">JC</Avatar>
              </AvatarGroup>
            </div>
            <Progress aria-label="Packed" max={100} value={72} />
            <div className="front-row">
              <small>18 of 25 packed</small>
              <Button size="sm" variant="secondary">
                Open
              </Button>
            </div>
          </Card>
        </Column>
        <Column step={0} whole>
          <Revenue />
          <div className="front-card front-booked">
            <Icon name="check" />
            <div>
              <h2>Payment received</h2>
              <p>€1,240 from Freya Lind</p>
            </div>
          </div>
        </Column>
        <Column step={1} whole={three}>
          <Card className="front-card front-calendar">
            <Calendar
              name="from"
              label="From"
              defaultValue="2027-03-09"
              end={{ name: 'to', label: 'To', defaultValue: '2027-03-18' }}
            />
          </Card>
          <Card className="front-card">
            <Meter label="Storage" value={41.6} max={50} valueText="41.6 of 50 GB" />
          </Card>
        </Column>
        <Column step={2} whole={five}>
          <Card className="front-card" role="radiogroup" aria-labelledby="front-delivery">
            <h2 id="front-delivery">Delivery</h2>
            {['Tomorrow', 'Within three days', 'Pick up in the shop'].map((way, index) => (
              <label className="front-choice" key={way}>
                <Radio name="front-delivery" defaultChecked={index === 0} />
                {way}
              </label>
            ))}
            <label className="front-row">
              Parcels
              <NumberInput min={1} max={9} defaultValue={2} />
            </label>
            <Button>Place order</Button>
          </Card>
        </Column>
      </div>
    </section>
  );
}
