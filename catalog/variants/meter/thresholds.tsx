import { Meter, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Meter label="Cover stock" value={82} low={20} high={50} optimum={100} valueText="82 reams" />
      <Meter
        label="Inside pages"
        value={38}
        low={20}
        high={50}
        optimum={100}
        valueText="38 reams, order soon"
      />
      <Meter
        label="Map inserts"
        value={9}
        low={20}
        high={50}
        optimum={100}
        valueText="9 reams, order today"
      />
    </Stack>
  );
}
