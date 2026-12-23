import { Avatar, Brand, Description, Icon, Profile, Sidebar, Stack, Text } from '@forma-ui/react';

const library = '/examples/html/?library=';
const photographs = [
  { id: 'harbour', title: 'Harbor at first light', detail: 'Rui Melo, Faial' },
  { id: 'vineyard', title: 'Pico vineyards', detail: 'Ana Freitas, Pico' },
  { id: 'flores', title: 'The highlands', detail: 'Rui Melo, Flores' },
];

export default function Example() {
  return (
    <Sidebar
      id="photo-library"
      variant="inset"
      label="Photo library"
      current={library + 'recent'}
      header={
        <Brand href="/examples/html/?library=home" mark={<Icon name="image" />}>
          Photo library
        </Brand>
      }
      footer={<Profile name="Rui Melo" detail="Photographer" avatar={<Avatar>RM</Avatar>} />}
      groups={[
        {
          items: [
            { label: 'Recent', href: library + 'recent', icon: <Icon name="clock" /> },
            {
              label: 'Selected',
              href: library + 'selected',
              icon: <Icon name="star" />,
              count: 24,
            },
            {
              label: 'Missing credits',
              href: library + 'credits',
              icon: <Icon name="circle-alert" />,
              count: 3,
            },
          ],
        },
        {
          label: 'Islands',
          items: [
            { label: 'Faial', href: library + 'faial', icon: <Icon name="folder" />, count: 86 },
            { label: 'Flores', href: library + 'flores', icon: <Icon name="folder" />, count: 41 },
            { label: 'Pico', href: library + 'pico', icon: <Icon name="folder" />, count: 112 },
          ],
        },
      ]}
      bar={<strong>Recent</strong>}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(9rem, 1fr))',
          gap: '1.25rem 1rem',
        }}
      >
        {photographs.map(({ id, title, detail }) => (
          <Stack key={id} style={{ gap: '0.25rem' }}>
            <img
              src={'/examples/html/art/' + id + '.webp'}
              alt=""
              width={560}
              height={340}
              loading="lazy"
              style={{
                inlineSize: '100%',
                blockSize: 'auto',
                aspectRatio: '4 / 3',
                objectFit: 'cover',
                borderRadius: 'var(--ui-radius)',
                marginBlockEnd: '0.375rem',
              }}
            />
            <Text size="sm">
              <a href={library + id}>{title}</a>
            </Text>
            <Description>{detail}</Description>
          </Stack>
        ))}
      </div>
    </Sidebar>
  );
}
