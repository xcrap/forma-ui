import type { ReactNode } from 'react';
import {
  Brand,
  Breadcrumbs,
  Carousel,
  ContentsRail,
  Icon,
  Link,
  Navbar,
  Pagination,
  Sidebar,
  Stack,
  Stepper,
  Tabs,
} from 'formafui/react';
import '../../styles/preview.css';
import dusk from '../../../examples/html/art/dusk.webp';
import horizon from '../../../examples/html/art/horizon.webp';
import sunset from '../../../examples/html/art/sunset.webp';

export const navigation = {
  navbar: (
    <Navbar
      label="Desk"
      brand={
        <Brand href="/components/navbar/" mark={<Icon name="layers" />}>
          Edition
        </Brand>
      }
    >
      {['Stories', 'Issues'].map((name, index) => (
        <a key={name} href="/components/navbar/" aria-current={index ? undefined : 'page'}>
          {name}
        </a>
      ))}
    </Navbar>
  ),
  breadcrumbs: (
    <Breadcrumbs
      items={[
        { label: 'Desk', href: '/components/breadcrumbs/' },
        { label: 'Published', href: '/components/breadcrumbs/' },
        { label: 'Island guide' },
      ]}
    />
  ),
  link: (
    <Link href="/components/link/">
      Read the story
      <Icon name="arrow-right" />
    </Link>
  ),
  brand: (
    <Brand href="/components/brand/" mark={<Icon name="layers" />}>
      Edition
    </Brand>
  ),
  sidebar: (
    <Sidebar
      label="Desk"
      variant="inset"
      className="specimen-shell"
      current="/components/sidebar/?view=stories"
      groups={[
        {
          items: (
            [
              ['Inbox', 'inbox', 3],
              ['Stories', 'file-text'],
              ['Photos', 'image'],
              ['People', 'users'],
            ] as const
          ).map(([label, icon, count]) => ({
            label,
            count,
            href: '/components/sidebar/?view=' + label.toLowerCase(),
            icon: <Icon name={icon} />,
          })),
        },
      ]}
      bar={<strong>Stories</strong>}
    >
      <Stack className="specimen-rows">
        {[
          ['Black sand', 'Ana Freitas'],
          ['Tide tables', 'Rui Melo'],
        ].map(([title, author]) => (
          <p key={title}>
            {title}
            <span>{author}</span>
          </p>
        ))}
      </Stack>
    </Sidebar>
  ),
  carousel: (
    <Carousel
      label="Collections"
      slides={[
        { id: 'dusk', image: dusk, title: 'Dusk over Flores', detail: 'Walking maps' },
        { id: 'pico', image: sunset, title: 'Sunset on Pico', detail: 'Field notes' },
        { id: 'horta', image: horizon, title: 'The sea at first light', detail: 'Dispatches' },
      ].map(({ id, image, title, detail }) => ({
        id,
        label: title,
        content: (
          <figure data-part="photograph">
            <img src={image} alt="" width={560} height={340} loading="lazy" />
            <figcaption>
              <strong>{title}</strong>
              <small>{detail}</small>
            </figcaption>
          </figure>
        ),
      }))}
    />
  ),
  'contents-rail': (
    // A box of its own, so the page around it does not move the lines.
    <div style={{ inlineSize: '13rem', blockSize: '10.5rem', overflow: 'auto' }}>
      <ContentsRail
        layout="list"
        label="Tide tables"
        items={['The moon', 'Four numbers', 'The wind', 'A walk'].map((label, index) => ({
          label,
          href: '#thumb-tides-' + index,
        }))}
      />
      {[0, 1, 2, 3].map((index) => (
        <div key={index} id={'thumb-tides-' + index} />
      ))}
    </div>
  ),
  stepper: (
    <Stepper
      label="Publish a story"
      current="Review"
      steps={['Write', 'Review', 'Publish'].map((name) => ({ value: name, label: name }))}
    />
  ),
  tabs: (
    <Tabs
      label="Story"
      items={[
        ['Details', 'Approved for issue 12.'],
        ['History', 'Four versions since Monday.'],
        ['Team', 'Ana, Marta and João.'],
      ].map(([label, content]) => ({ value: label, label, content }))}
    />
  ),
  pagination: (
    <Pagination
      current={2}
      previousLabel={<Icon name="chevron-left" label="Previous page" />}
      nextLabel={<Icon name="chevron-right" label="Next page" />}
      pages={[1, 2, 3].map((number) => ({ href: '/components/pagination/?page=' + number }))}
    />
  ),
} satisfies Record<string, ReactNode>;
