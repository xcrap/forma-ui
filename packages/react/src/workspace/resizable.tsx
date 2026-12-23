'use client';
import {
  Fragment,
  useEffect,
  useId,
  useImperativeHandle,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { resizableBehaviors } from '@forma-ui/core/behaviors';
import { styleOptions } from '../essentials/options.js';
import { useBehavior } from '../use-behavior.js';

export interface ResizablePanel {
  /**
   * Identifies the panel, and becomes part of its id. Give every panel one when panels come and go,
   * so the others keep their content.
   */
  value?: string;
  /** Names the separator after this panel, so use the name of the panel. */
  label: string;
  content: ReactNode;
  /** Share of the whole, from 0 to 100. Panels without one divide what is left, and 0 is closed. */
  defaultSize?: number;
  min?: number;
  max?: number;
  /** Lets Enter, or a drag past half of `min`, close the panel. */
  collapsible?: boolean;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  /** Called before the separator opens or closes this panel. */
  onCollapsedChange?: (collapsed: boolean) => void;
}

export type ResizableProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  panels: readonly ResizablePanel[];
  orientation?: 'horizontal' | 'vertical';
  /** Below 40rem of its own width a horizontal group stacks its panels. `never` keeps them side by side. */
  stack?: 'auto' | 'never';
  /** `framed` draws the panels as one bordered surface. */
  variant?: 'plain' | 'framed';
  /** Called on every step of a drag or key press with whole numbers that follow `panels`. */
  onSizesChange?: (sizes: number[]) => void;
};

export function Resizable({
  panels,
  orientation,
  stack,
  variant,
  onSizesChange,
  ref,
  ...props
}: ResizableProps) {
  const generated = useId();
  const prefix = props.id ?? generated;
  const names = panels.map((panel, index) => panel.value ?? String(index));
  const root = useBehavior<HTMLDivElement>(resizableBehaviors, {
    event: 'ui:resize',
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
    element.addEventListener('ui:panel-change', changed);
    return () => element.removeEventListener('ui:panel-change', changed);
  }, [panels, root]);
  return (
    <div
      {...props}
      {...styleOptions({ orientation, stack, variant })}
      data-ui="resizable"
      ref={root}
    >
      {panels.map((panel, index) => {
        const collapsed = panel.collapsed ?? (panel.defaultCollapsed || panel.defaultSize === 0);
        // A saved 0 says nothing about the size of a panel that is open now.
        const size = collapsed ? panel.defaultSize : panel.defaultSize || undefined;
        const id = `${prefix}-panel-${names[index]}`;
        return (
          <Fragment key={names[index]}>
            <div
              data-part="panel"
              id={id}
              {...styleOptions({
                min: panel.min,
                max: panel.max,
                collapsible: panel.collapsible,
                collapsed,
              })}
              style={
                size === undefined ? undefined : ({ '--ui-panel-size': size } as CSSProperties)
              }
            >
              {panel.content}
            </div>
            {index < panels.length - 1 && (
              <div
                data-part="handle"
                role="separator"
                aria-label={panel.label}
                aria-controls={id}
                aria-orientation={orientation === 'vertical' ? 'horizontal' : 'vertical'}
              >
                <span data-part="grip" />
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
