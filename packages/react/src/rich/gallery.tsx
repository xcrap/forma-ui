'use client';
import { galleryBehaviors } from 'formafui/behaviors';
import { isLate } from 'formafui/hydrated';
import { mediaTime } from 'formafui/words';
import {
  createContext,
  use,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ElementType,
  type ReactNode,
  type RefObject,
} from 'react';
import { atOnce } from '../at-once.js';
import { Icon, Skeleton } from '../essentials.js';
import { styleOptions } from '../essentials/options.js';
import { join, type PartProps, type Parts } from '../parts.js';
import { Checkbox, type ComponentSize } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useEvents } from '../use-events.js';
import { useWords } from '../words.js';

/** The picture that the viewer shows. */
export interface ViewedPicture {
  /** Its place among the pictures, counted from zero. */
  index: number;
  /** The `value` of its item, the id of its link or its number. */
  value: string;
  href: string;
}

export interface ViewerOptions {
  /** The open picture, counted from zero, and `null` while the viewer is closed. */
  index?: number | null | undefined;
  /** Open this picture from the start, and let the viewer keep its own state. */
  defaultIndex?: number | null | undefined;
  /** Another picture is open, or none any more. The second argument says which one. */
  onIndexChange?: ((index: number | null, picture: ViewedPicture | undefined) => void) | undefined;
  /** A button that saves the picture. An item can name another file in its own `download`. */
  download?: boolean | undefined;
  /**
   * The address of the page names the open picture, so it can be sent to somebody and the Back
   * button closes the viewer. `address="photo"` makes `#photo=sunset`.
   */
  address?: boolean | string | undefined;
  /** Buttons at the top of the viewer, for the picture that is open. */
  viewerActions?: ((picture: ViewedPicture) => ReactNode) | undefined;
}

export interface GalleryEntry {
  /** What a form sends for this item, and what events and the address call it. */
  value: string;
  /** Set this for video URLs that do not end in a recognizable file extension. */
  kind?: 'image' | 'video' | undefined;
  /** The length of the clip in seconds, for the badge over the poster. */
  duration?: number | undefined;
  /** A larger poster to show when the viewer opens. */
  poster?: string | undefined;
  /** Text tracks for the video player. */
  tracks?:
    | readonly {
        src: string;
        srcLang: string;
        label: string;
        kind?: 'captions' | 'subtitles' | undefined;
      }[]
    | undefined;
  /** The picture or video poster in the grid. */
  src?: string | undefined;
  srcSet?: string | undefined;
  sizes?: string | undefined;
  /** What the picture shows. Leave it empty when the title says the same. */
  alt?: string | undefined;
  /** The size of the picture, so its place is there before it comes. */
  width?: number | undefined;
  height?: number | undefined;
  /** In place of the picture that `src` makes, such as the image component of a framework. */
  picture?: ReactNode;
  /** The picture at full size or the video file, which the viewer opens. */
  full?: string | undefined;
  /** The size of that file. A small one is then not drawn larger than it is while it loads. */
  fullWidth?: number | undefined;
  fullHeight?: number | undefined;
  /** What the viewer writes under the picture, in place of the title. */
  caption?: string | undefined;
  /** Another file for the download button, such as the original. */
  download?: string | undefined;
  /** Labels over the picture, such as a `Badge`. */
  over?: ReactNode;
  /** Buttons or a menu over the picture. */
  actions?: ReactNode;
  title?: ReactNode;
  /** A line under the title. */
  description?: ReactNode;
  /** Under the line, such as a `Badge` with a `dot`. */
  status?: ReactNode;
  /** Makes the whole item a link, by its title. Its buttons go on working. */
  href?: string | undefined;
  /** The box of this item cannot be checked. */
  locked?: boolean | undefined;
}

type ItemParts = Parts<{
  picture: 'a';
  play: 'span';
  duration: 'span';
  over: 'div';
  actions: 'div';
  select: 'label';
  body: 'div';
  title: 'strong';
  link: 'a';
}>;

export type GalleryItemProps = Omit<
  ComponentPropsWithRef<'li'>,
  'title' | 'value' | keyof GalleryEntry
> &
  GalleryEntry & {
    parts?: ItemParts | undefined;
    /** What stands under the picture, in place of `title`, `description` and `status`. */
    children?: ReactNode;
  };

interface Shared {
  ownRatio?: boolean | undefined;
  selectName?: string | undefined;
  selectable?: boolean | undefined;
  chosen?: readonly string[] | undefined;
  linkAs?: ElementType | undefined;
  parts?: ItemParts | undefined;
}
const GalleryContext = createContext<Shared>({});

/** `false` as well, for the badge that only some items have. */
const given = (node: ReactNode) => node != null && node !== false && node !== '';

const fields = (
  'value kind duration poster tracks src srcSet sizes alt width height picture full fullWidth fullHeight caption download ' +
  'over actions title description status href locked'
).split(' ') as (keyof GalleryEntry)[];
/** What an item shows of a record. All else in it must not end up in the page. */
const entryOf = (item: GalleryEntry) =>
  Object.fromEntries(fields.map((name) => [name, item[name]])) as unknown as GalleryEntry;

/** One item. `Gallery` makes them from its `items`, or they are its children. */
export function GalleryItem({
  value,
  kind,
  duration,
  poster,
  tracks,
  src,
  srcSet,
  sizes,
  alt = '',
  width,
  height,
  picture,
  full,
  fullWidth,
  fullHeight,
  caption,
  download,
  over,
  actions,
  title,
  description,
  status,
  href,
  locked,
  parts: own,
  children,
  style,
  ...props
}: GalleryItemProps) {
  const say = useWords('gallery');
  const { ownRatio, selectable, selectName, chosen, linkAs, parts: all } = use(GalleryContext);
  const Link = linkAs ?? 'a';
  const part = <Name extends keyof ItemParts>(name: Name) =>
    join<object>(all?.[name], own?.[name]) as object;
  const name = alt || (typeof title === 'string' ? title : value);
  const video = kind
    ? kind === 'video'
    : /\.(?:mp4|m4v|mov|webm|ogv)$/i.test(full?.split(/[?#]/, 1)[0] ?? '');
  const timed = duration !== undefined && Number.isFinite(duration) && duration >= 0;
  const image =
    picture ??
    (src !== undefined && (
      <img
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={full ? name : alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
      />
    ));
  const words = given(children) ? (
    children
  ) : (
    <>
      {given(title) && (
        <strong {...part('title')} data-part="title">
          {href ? (
            <Link {...part('link')} href={href} data-part="link">
              {title}
            </Link>
          ) : (
            title
          )}
        </strong>
      )}
      {given(description) && <p>{description}</p>}
      {status}
    </>
  );
  const ratio = ownRatio && width && height ? { '--fui-gallery-ratio': width / height } : undefined;
  return (
    <li
      {...props}
      style={ratio ? ({ ...ratio, ...style } as CSSProperties) : style}
      data-part="item"
      data-value={value}
    >
      {full ? (
        <a
          aria-label={video && (!image || !timed) ? name + ', ' + say('videoLabel') : undefined}
          {...part('picture')}
          href={full}
          data-part="picture"
          {...styleOptions({
            caption,
            download,
            width: fullWidth,
            height: fullHeight,
            kind: video ? 'video' : kind,
            poster,
          })}
        >
          {image}
          {video && (
            <>
              <span {...part('play')} data-part="play" aria-hidden="true">
                <Icon name={image ? 'play' : 'video'} />
              </span>
              {timed && (
                <span
                  {...part('duration')}
                  data-part="duration"
                  role="img"
                  aria-label={say('durationLabel', { count: Math.floor(duration) })}
                >
                  {mediaTime(duration)}
                </span>
              )}
              {tracks?.length ? (
                <template
                  data-part="media"
                  // Template children live in a separate fragment. React cannot hydrate them.
                  ref={(template) => {
                    if (!template) return;
                    template.content.replaceChildren(
                      ...tracks.map(({ src, srcLang, label, kind = 'captions' }) => {
                        const track = template.ownerDocument.createElement('track');
                        track.setAttribute('src', src);
                        return Object.assign(track, { srclang: srcLang, label, kind });
                      }),
                    );
                  }}
                />
              ) : null}
            </>
          )}
        </a>
      ) : (
        <div {...part('picture')} data-part="picture">
          {image}
        </div>
      )}
      {given(over) && (
        <div {...part('over')} data-part="over">
          {over}
        </div>
      )}
      {selectable && (
        <label {...part('select')} data-part="select">
          <Checkbox
            name={selectName}
            value={value}
            disabled={locked}
            defaultChecked={chosen?.includes(value)}
            aria-label={say('selectLabel', { name })}
          />
        </label>
      )}
      {given(actions) && (
        <div {...part('actions')} data-part="actions">
          {actions}
        </div>
      )}
      {[children, title, description, status].some(given) && (
        <div {...part('body')} data-part="body">
          {words}
        </div>
      )}
    </li>
  );
}

/** What a viewer needs from React: the open picture as a prop, and the buttons of the page in it. */
function useViewer(
  root: RefObject<HTMLElement | null>,
  { index, defaultIndex, onIndexChange, viewerActions }: ViewerOptions,
  on: boolean,
) {
  const say = useWords('gallery');
  const [shown, setShown] = useState<ViewedPicture>();
  const [round, recheck] = useReducer((count: number) => count + 1, 0);
  // React can put a page away and show it again. The viewer is then as it was left, and nobody hears
  // that it was gone for a while.
  const left = useRef(defaultIndex);
  const away = useRef(false);
  useLayoutEffect(() => {
    away.current = false;
    return () => void (away.current = true);
  }, []);
  useEvents(root, {
    'fui:view-change': ({ detail }) => {
      if (away.current) return;
      left.current = detail.index;
      const picture = detail.index === null ? undefined : (detail as ViewedPicture);
      setShown(picture);
      // The parent knows of a picture that it has opened itself.
      if (detail.index !== index) onIndexChange?.(detail.index, picture);
      // The viewer has moved already. Put it back unless the parent agrees.
      recheck();
    },
  });
  const show = (next: number | null) =>
    root.current?.dispatchEvent(new CustomEvent('fui:set-view', { detail: { index: next } }));
  useEffect(() => {
    if (on && index === undefined && left.current != null) show(left.current);
  }, []);
  useEffect(() => {
    if (on && index !== undefined) show(index);
  }, [on, index, round]);
  if (!on || !viewerActions) return null;
  // The script adds the rest of the viewer to this.
  return (
    <dialog
      data-fui="dialog"
      data-part="viewer"
      data-theme="dark"
      tabIndex={-1}
      aria-label={say('viewerLabel')}
    >
      <div data-part="actions">{shown && viewerActions(shown)}</div>
    </dialog>
  );
}

const viewerAttributes = ({ download, address }: ViewerOptions) =>
  styleOptions({ viewer: true, download, address });

export type GalleryProps<Item extends GalleryEntry = GalleryEntry> = Omit<
  ComponentPropsWithRef<'div'>,
  'defaultValue'
> &
  ViewerOptions & {
    /** What the list is called, such as the name of the album. */
    label: string;
    items?: readonly Item[] | undefined;
    /** Items that the gallery keeps in order by itself once somebody has moved one. */
    defaultItems?: readonly Item[] | undefined;
    /** The most columns there are. By default as many as there is room for. */
    columns?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | undefined;
    /** Of every picture, 4 to 3 by default. `auto` is their own, in rows of one height. */
    ratio?: 'square' | 'portrait' | 'wide' | 'auto' | undefined;
    /** `contain` shows all of a picture that has another ratio, where `cover` fills its place. */
    fit?: 'cover' | 'contain' | undefined;
    /** How large an item is, and how much room there is between them. */
    size?: ComponentSize | undefined;
    /** `framed` puts each item on a surface. */
    appearance?: 'framed' | undefined;
    /** Opens the `full` picture of each item over the page. */
    viewer?: boolean | undefined;
    /** People put the items in order: with the mouse, a finger, the keys or a menu. */
    sortable?: boolean | undefined;
    /** The form sends the values in their order under this name. */
    orderName?: string | undefined;
    onItemsChange?: ((items: Item[]) => void) | undefined;
    /** The values in their new order. Render the items in that order to accept it. */
    onOrderChange?: ((order: string[]) => void) | undefined;
    /** A box on each item, for something to do with several at once. */
    selectable?: boolean | undefined;
    /** The form sends the checked values under this name. */
    selectName?: string | undefined;
    selected?: readonly string[] | undefined;
    defaultSelected?: readonly string[] | undefined;
    onSelectedChange?: ((values: string[]) => void) | undefined;
    /** Shown while items are checked: an `ActionBar` with `selection`. */
    selection?: ReactNode;
    /** Shown while there are no items. */
    empty?: ReactNode;
    /** Places for items that are on their way: how many, after those that are there. */
    loading?: boolean | number | undefined;
    /** How many lines of text there will be under each picture. */
    loadingLines?: number | undefined;
    /** What lies over the picture, in place of the `over` of an item. */
    renderOver?: ((item: Item) => ReactNode) | undefined;
    /** What stands under it, in place of `title`, `description` and `status`. */
    renderBody?: ((item: Item) => ReactNode) | undefined;
    renderActions?: ((item: Item) => ReactNode) | undefined;
    /** The link component of your router, for items with an `href`. */
    linkAs?: ElementType | undefined;
    parts?: (ItemParts & Parts<{ items: 'ul'; item: 'li'; empty: 'div' }>) | undefined;
  };

/**
 * A grid of pictures, or of records that have one. Its items are data, or `GalleryItem` as children.
 */
export function Gallery<Item extends GalleryEntry = GalleryEntry>({
  label,
  items,
  defaultItems,
  columns,
  ratio,
  fit,
  size,
  appearance,
  viewer = false,
  index,
  defaultIndex,
  onIndexChange,
  download,
  address,
  viewerActions,
  sortable,
  orderName,
  onItemsChange,
  onOrderChange,
  selectable,
  selectName,
  selected,
  defaultSelected,
  onSelectedChange,
  selection,
  empty,
  loading,
  loadingLines = 0,
  renderOver,
  renderBody,
  renderActions,
  linkAs,
  parts,
  children,
  ref,
  ...props
}: GalleryProps<Item>) {
  const [local, setLocal] = useState(defaultItems);
  const current = items ?? local;
  // Only what the boxes start with. After that the effect below says which are checked.
  const [chosen] = useState(selected ?? defaultSelected);
  const [, recheck] = useReducer((count: number) => count + 1, 0);
  const root = useBehavior<HTMLDivElement>(galleryBehaviors, {
    structure: [viewer, sortable, orderName, selectable].join(),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  const list = () => root.current?.querySelector('[data-part="items"]');
  useEvents(root, {
    'fui:sort': ({ detail, defaultPrevented }) => {
      if (defaultPrevented) return;
      const { order, from, to } = detail as { order: string[]; from: number; to: number };
      const rows = list()?.children;
      const moved = rows?.[to];
      // Back to where React has put it. It moves by itself when the page agrees.
      if (moved) moved.parentNode?.insertBefore(moved, rows[from < to ? from : from + 1] ?? null);
      atOnce(() => {
        if (current) {
          const next = order.flatMap((value) => current.find((item) => item.value === value) ?? []);
          if (!items) setLocal(next);
          onItemsChange?.(next);
        }
        onOrderChange?.(order);
      });
    },
    'fui:gallery-select': ({ detail }) => {
      onSelectedChange?.(detail.values);
      // The boxes have changed already. Put them back unless the parent agrees.
      recheck();
    },
  });
  // At once, because the behavior counts the boxes again soon after a form is reset.
  useLayoutEffect(() => {
    if (!selected) return;
    const wanted = new Set(selected);
    const boxes = list()?.querySelectorAll<HTMLInputElement>('[data-part="select"] > input');
    for (const box of boxes ?? [])
      // The default as well, so that a form reset leaves the items to the page.
      if (!isLate(box)) box.defaultChecked = box.checked = wanted.has(box.value);
    root.current?.dispatchEvent(new Event('fui:refresh'));
  });
  const dialog = useViewer(
    root,
    { index, defaultIndex, onIndexChange, viewerActions },
    Boolean(viewer),
  );
  const places = loading === true ? 8 : loading || 0;
  return (
    <div
      {...props}
      ref={root}
      {...styleOptions({
        columns,
        ratio,
        fit,
        size,
        appearance,
        sortable,
        'order-name': orderName,
      })}
      {...(viewer ? viewerAttributes({ download, address }) : undefined)}
      data-fui="gallery"
    >
      <GalleryContext
        value={{
          ownRatio: ratio === 'auto',
          selectable,
          selectName,
          chosen,
          linkAs,
          parts,
        }}
      >
        <ul
          aria-label={label}
          aria-busy={places > 0 || undefined}
          {...parts?.items}
          role="list"
          data-part="items"
        >
          {current?.map((item) => (
            <GalleryItem
              {...(parts?.item as PartProps<'li'>)}
              key={item.value}
              {...entryOf(item)}
              over={renderOver ? renderOver(item) : item.over}
              actions={renderActions ? renderActions(item) : item.actions}
            >
              {renderBody?.(item)}
            </GalleryItem>
          ))}
          {children}
          {Array.from({ length: places }, (_, place) => (
            <li key={'place ' + place} data-part="item" data-placeholder="" aria-hidden="true">
              <div data-part="picture">
                <Skeleton shape="block" />
              </div>
              {loadingLines > 0 && (
                <div data-part="body">
                  <Skeleton lines={loadingLines} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </GalleryContext>
      {given(empty) && (
        <div {...parts?.empty} data-part="empty">
          {empty}
        </div>
      )}
      {selection}
      {dialog}
    </div>
  );
}

/** The number of checked items, kept up to date by the gallery. */
export function GalleryCount(props: Omit<ComponentPropsWithRef<'span'>, 'children'>) {
  // The behavior writes the number, so React must not have an opinion about it.
  return (
    <span
      {...props}
      data-part="count"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: '0' }}
    />
  );
}

export type GalleryViewerProps = ComponentPropsWithRef<'div'> & ViewerOptions;

/** The viewer alone, around anything that has links to pictures, such as an article. */
export function GalleryViewer({
  index,
  defaultIndex,
  onIndexChange,
  download,
  address,
  viewerActions,
  children,
  ref,
  ...props
}: GalleryViewerProps) {
  const root = useBehavior<HTMLDivElement>(galleryBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const dialog = useViewer(root, { index, defaultIndex, onIndexChange, viewerActions }, true);
  return (
    <div {...props} ref={root} {...viewerAttributes({ download, address })}>
      {children}
      {dialog}
    </div>
  );
}
