'use client';
import {
  Fragment,
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { resizableBehaviors } from 'formafui/behaviors';
import { styleOptions } from '../essentials/options.js';
import { join, type PartProps, type Parts } from '../parts.js';
import { useBehavior } from '../use-behavior.js';

export interface ResizablePanel {
  /**
   * Identifies the panel, and becomes part of its id. Give every panel one when panels come and go,
   * so the others keep their content.
   */
  value?: string | undefined;
  /** Names the separator after this panel, so use the name of the panel. */
  label: string;
  content: ReactNode;
  /** Share of the whole, from 0 to 100. Panels without one divide what is left, and 0 is closed. */
  defaultSize?: number | undefined;
  min?: number | undefined;
  max?: number | undefined;
  /** Lets Enter, or a drag past half of `min`, close the panel. */
  collapsible?: boolean | undefined;
  collapsed?: boolean | undefined;
  defaultCollapsed?: boolean | undefined;
  /** Called before the separator opens or closes this panel. */
  onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  /** Attributes for this panel alone, such as `className`. */
  props?: PartProps<'div'> | undefined;
}

export type ResizableProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  panels: readonly ResizablePanel[];
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** Below 40rem of its own width a horizontal group stacks its panels. `never` keeps them side by side. */
  stack?: 'auto' | 'never' | undefined;
  /** `framed` draws the panels as one bordered surface. */
  variant?: 'plain' | 'framed' | undefined;
  /** One line around the panels, without a ground of its own. */
  appearance?: 'outline' | undefined;
  /** Set it to put back a layout that you saved. Whole numbers that add up to 100. */
  sizes?: readonly number[] | undefined;
  /** Called on every step of a drag or key press with whole numbers that follow `panels`. */
  onSizesChange?: ((sizes: number[]) => void) | undefined;
  /** The `children` of `grip` go inside the mark on each line. */
  parts?: Parts<{ panel: 'div'; handle: 'div'; grip: 'span' }, 'grip'> | undefined;
};

function Panel({
  defaultSize,
  collapsed,
  style,
  ...props
}: ComponentPropsWithRef<'div'> & { defaultSize: number | undefined; collapsed: boolean }) {
  // Only the first one counts. The script writes the size after that, and a new one from here would
  // move this panel without the others and the line.
  const [start] = useState(defaultSize);
  // A saved 0 says nothing about the size of a panel that is open now.
  const size = collapsed ? start : start || undefined;
  return (
    <div
      {...props}
      style={{ ...style, ...(size !== undefined && { '--fui-panel-size': size }) } as CSSProperties}
    />
  );
}

export function Resizable({
  panels,
  orientation,
  stack,
  variant,
  appearance,
  sizes,
  onSizesChange,
  parts,
  ref,
  ...props
}: ResizableProps) {
  const generated = useId();
  const prefix = props.id ?? generated;
  const names = panels.map((panel, index) => panel.value ?? String(index));
  const root = useBehavior<HTMLDivElement>(resizableBehaviors, {
    event: 'fui:resize',
    onEvent: (event) => onSizesChange?.(event.detail.sizes),
    structure: [orientation, ...names].join(),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    function changed(event: Event) {
      if (event.target !== element) return;
      const { index, collapsed } = (event as CustomEvent<{ index: number; collapsed: boolean }>)
        .detail;
      if (panels[index].collapsed !== undefined) event.preventDefault();
      panels[index].onCollapsedChange?.(collapsed);
    }
    element.addEventListener('fui:panel-change', changed);
    return () => element.removeEventListener('fui:panel-change', changed);
  }, [panels, root]);
  const wanted = sizes?.join();
  const present = names.join();
  useEffect(() => {
    if (wanted)
      root.current?.dispatchEvent(
        new CustomEvent('fui:set-sizes', { detail: { sizes: wanted.split(',').map(Number) } }),
      );
    // Also when other panels take a place, because the sizes go by place.
  }, [root, wanted, present]);
  return (
    <div
      {...props}
      {...styleOptions({ orientation, stack, variant, appearance })}
      data-fui="resizable"
      ref={root}
    >
      {panels.map((panel, index) => {
        const collapsed = panel.collapsed ?? (panel.defaultCollapsed || panel.defaultSize === 0);
        const id = `${prefix}-panel-${names[index]}`;
        return (
          <Fragment key={names[index]}>
            <Panel
              {...join(parts?.panel, panel.props)}
              data-part="panel"
              id={id}
              {...styleOptions({
                min: panel.min,
                max: panel.max,
                collapsible: panel.collapsible,
                collapsed,
              })}
              defaultSize={panel.defaultSize}
              collapsed={collapsed}
              style={{ ...parts?.panel?.style, ...panel.props?.style }}
            >
              {panel.content}
            </Panel>
            {index < panels.length - 1 && (
              <div
                {...parts?.handle}
                data-part="handle"
                role="separator"
                aria-label={panel.label}
                aria-controls={id}
                aria-orientation={orientation === 'vertical' ? 'horizontal' : 'vertical'}
              >
                <span {...parts?.grip} data-part="grip" />
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
