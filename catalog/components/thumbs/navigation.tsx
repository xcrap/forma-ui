import type { ReactNode } from 'react';
import { Brand, Breadcrumbs, Carousel, Icon, Tabs } from '@forma-ui/react';
import flores from '../../../examples/html/art/flores.webp';
import harbour from '../../../examples/html/art/harbour.webp';
import vineyard from '../../../examples/html/art/vineyard.webp';
import { LiveNavbar, LivePagination, LiveSidebar, LiveStepper, page } from './live';

export const navigation = {
  navbar: <LiveNavbar />,
  breadcrumbs: (
    <Breadcrumbs
      items={[
        { label: 'Desk', href: page('breadcrumbs') },
        { label: 'Published', href: page('breadcrumbs') },
        { label: 'Island guide' },
      ]}
    />
  ),
  brand: (
    <Brand href={page('brand')} mark={<Icon name="layers" />}>
      Edition
    </Brand>
  ),
  sidebar: <LiveSidebar />,
  carousel: (
    <Carousel
      label="Collections"
      slides={[
        { id: 'flores', image: flores, title: 'The highlands of Flores', detail: 'Walking maps' },
        { id: 'pico', image: vineyard, title: 'Pico vineyards', detail: 'Field notes' },
        { id: 'horta', image: harbour, title: 'Harbor at first light', detail: 'Dispatches' },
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
  stepper: <LiveStepper />,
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
  pagination: <LivePagination />,
} satisfies Record<string, ReactNode>;
