import { useState } from 'react';
import { Cluster, Dial, Segmented, Stack, Text } from 'formafui/react';

const servers = ['Website', 'Search', 'Pictures', 'Mail'];
const periods = {
  now: { load: [38, 81, 52, 24], text: 'Search is busy. The others have room.' },
  hour: { load: [44, 93, 61, 22], text: 'Search was full for ten minutes.' },
  week: { load: [35, 58, 47, 27], text: 'All four had room.' },
};

export default function Example() {
  const [period, setPeriod] = useState<keyof typeof periods>('now');
  const { load, text } = periods[period];
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem' }}>
      <Segmented
        size="sm"
        legend="Period"
        hideLegend
        value={period}
        onValueChange={setPeriod}
        options={[
          { value: 'now', label: 'Now' },
          { value: 'hour', label: 'Last hour' },
          { value: 'week', label: 'Last week' },
        ]}
      />
      <Cluster role="group" aria-label="Load" style={{ '--fui-cluster-gap': '1.5rem 2rem' }}>
        {servers.map((server, index) => (
          <Dial
            key={server}
            size="sm"
            label={server}
            value={load[index]!}
            unit="%"
            low={70}
            high={90}
            optimum={0}
          />
        ))}
      </Cluster>
      <Text size="sm" tone="muted" role="status">
        {text}
      </Text>
    </Stack>
  );
}
