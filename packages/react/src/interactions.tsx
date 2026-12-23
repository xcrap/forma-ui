'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import {
  accordionBehaviors,
  dialogBehaviors,
  dropdownBehaviors,
  tabsBehaviors,
  toastBehaviors,
} from '@forma-ui/core/behaviors';
import type { NotifyTone } from '@forma-ui/core/toast';
import { MenuItems, type ActionItem } from './menu-items.js';
import { Button, type ButtonProps } from './primitives.js';
import { useBehavior } from './use-behavior.js';
import { useOpenState, type OpenStateProps } from './use-open-state.js';

export type { ActionItem } from './menu-items.js';
export type { OpenStateProps } from './use-open-state.js';

export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export type TabsProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'defaultValue'> & {
  items: readonly TabItem[];
  value?: string;
  orientation?: 'horizontal' | 'vertical';
  label: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

export function Tabs({
  items,
  label,
  value,
  orientation,
  defaultValue,
  onValueChange,
  ref,
  ...props
}: TabsProps) {
  const generatedId = useId();
  const prefix = props.id ?? generatedId;
  const root = useBehavior<HTMLDivElement>(tabsBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const [selection, setSelection] = useState(defaultValue);
  const active =
    items.find((item) => item.value === (value ?? selection) && !item.disabled) ??
    items.find((item) => !item.disabled);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    function onChange(event: Event) {
      if (event.target !== element) return;
      const { value } = (event as CustomEvent<{ value: string }>).detail;
      setSelection(value);
      onValueChange?.(value);
    }
    function beforeChange(event: Event) {
      if (event.target !== element || value === undefined) return;
      event.preventDefault();
      onValueChange?.((event as CustomEvent<{ value: string }>).detail.value);
    }
    element.addEventListener('ui:before-tab-change', beforeChange);
    element.addEventListener('ui:tab-change', onChange);
    return () => {
      element.removeEventListener('ui:before-tab-change', beforeChange);
      element.removeEventListener('ui:tab-change', onChange);
    };
  }, [root, onValueChange, value]);
  useEffect(() => {
    root.current?.dispatchEvent(new Event('ui:refresh'));
  }, [root, value, orientation]);

  return (
    <div {...props} data-ui="tabs" ref={root}>
      <div role="tablist" aria-label={label} aria-orientation={orientation}>
        {items.map((item, index) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            id={`${prefix}-tab-${index}`}
            aria-controls={`${prefix}-panel-${index}`}
            aria-selected={item === active}
            tabIndex={item === active ? 0 : -1}
            data-value={item.value}
            disabled={item.disabled}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item, index) => (
        <div
          key={item.value}
          role="tabpanel"
          id={`${prefix}-panel-${index}`}
          aria-labelledby={`${prefix}-tab-${index}`}
          tabIndex={0}
          hidden={item !== active}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}

export interface AccordionItem {
  value: string;
  title: ReactNode;
  content: ReactNode;
}

export type AccordionProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'defaultValue'> & {
  items: readonly AccordionItem[];
  defaultValue?: string;
  exclusive?: boolean;
};

export function Accordion({
  items,
  exclusive = false,
  defaultValue,
  ref,
  ...props
}: AccordionProps) {
  const generatedId = useId();
  const group = props.id ? props.id + '-group' : generatedId;
  const root = useBehavior<HTMLDivElement>(accordionBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <div {...props} data-ui="accordion" ref={root}>
      {items.map((item) => (
        <details
          key={item.value}
          name={exclusive ? group : undefined}
          open={item.value === defaultValue}
        >
          <summary>{item.title}</summary>
          <div>{item.content}</div>
        </details>
      ))}
    </div>
  );
}

export type DialogProps = Omit<ComponentPropsWithRef<'dialog'>, 'open' | 'title'> &
  OpenStateProps & {
    title: ReactNode;
    /** The label of a button that opens it. Leave it out and use `open` to open it from elsewhere. */
    trigger?: ReactNode;
    triggerProps?: Omit<ButtonProps, 'children' | 'type'>;
    closeLabel?: string;
    /** A sheet slides in from one side of the window and keeps its actions in view. */
    layout?: 'center' | 'sheet';
    /** The edge a sheet belongs to. The default is the end of the reading direction. */
    side?: 'start' | 'end' | 'bottom';
    /** Close on a click outside. Turn it off when the dialog holds unsaved input. */
    dismissible?: boolean;
  };

export function Dialog({
  title,
  trigger,
  triggerProps,
  children,
  id,
  ref,
  closeLabel = 'Close dialog',
  layout,
  side,
  dismissible = true,
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: DialogProps) {
  const generatedId = useId();
  const dialogId = id ?? generatedId;
  const titleId = `${dialogId}-title`;
  const root = useBehavior<HTMLDivElement>(dialogBehaviors);
  const dialog = useRef<HTMLDialogElement>(null);
  useImperativeHandle(ref, () => dialog.current!, []);
  useOpenState(dialog, { open, defaultOpen, onOpenChange });
  return (
    <div data-ui="dialog-group" ref={root}>
      {trigger != null && (
        <Button {...triggerProps} type="button" data-dialog-open={dialogId}>
          {trigger}
        </Button>
      )}
      <dialog
        {...(layout === 'sheet' ? { 'data-layout': 'sheet', 'data-side': side } : {})}
        {...{ closedby: dismissible ? 'any' : 'closerequest' }}
        {...props}
        ref={dialog}
        id={dialogId}
        data-ui="dialog"
        aria-labelledby={titleId}
      >
        <h1 id={titleId}>{title}</h1>
        {children}
        <DialogClose variant="ghost" data-part="dismiss" aria-label={closeLabel}>
          <span aria-hidden="true">×</span>
        </DialogClose>
      </dialog>
    </div>
  );
}

export function DialogClose(props: Omit<ButtonProps, 'type'>) {
  return <Button {...props} type="button" data-dialog-close="" />;
}

export type DropdownProps = Omit<ComponentPropsWithRef<'div'>, 'title' | 'onSelect'> &
  OpenStateProps & {
    /** The label of the button. Leave it out and use `open` to open the panel from elsewhere. */
    label?: ReactNode;
    /** Set `data-indicator` to `none` for a button without the chevron. */
    triggerProps?: Omit<ButtonProps, 'children' | 'type' | 'popoverTarget'> & {
      'data-indicator'?: 'none';
    };
    /** Render a menu with arrow keys and typeahead instead of `children`. */
    items?: readonly ActionItem[];
    /** Receives the value of the chosen item, after the menu has closed. */
    onSelect?: (value: string) => void;
    /** Names a menu that has no trigger to take its name from. */
    menuLabel?: string;
  };

export function Dropdown({
  label,
  children,
  triggerProps,
  items,
  onSelect,
  menuLabel,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: DropdownProps) {
  const generatedId = useId();
  const panelId = props.id ? props.id + '-panel' : generatedId;
  const triggerId = triggerProps?.id ?? (items && panelId + '-trigger');
  const root = useBehavior<HTMLDivElement>(dropdownBehaviors, {
    event: 'ui:dropdown-select',
    onEvent: (event) => onSelect?.(event.detail.value),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  useOpenState(root, { open, defaultOpen, onOpenChange });
  return (
    <div {...props} data-ui="dropdown" ref={root}>
      {label != null && (
        <Button
          {...triggerProps}
          id={triggerId}
          type="button"
          popoverTarget={panelId}
          aria-haspopup={items && 'menu'}
        >
          {label}
        </Button>
      )}
      <div
        id={panelId}
        // The browser closes an auto popover on its own, which would overrule `open`.
        popover={open === undefined ? 'auto' : 'manual'}
        data-part="panel"
        {...(items && {
          role: 'menu',
          'aria-label': menuLabel,
          'aria-labelledby': menuLabel || label == null ? undefined : triggerId,
        })}
      >
        {items ? <MenuItems id={panelId} items={items} /> : children}
      </div>
    </div>
  );
}

export function ToastRegion(props: Omit<ComponentPropsWithRef<'div'>, 'children'>) {
  return <div {...props} data-ui="toast-region" role="status" aria-atomic="true" />;
}

export function ToastTrigger({
  targetId,
  message,
  tone,
  description,
  duration,
  children,
  ref,
  ...props
}: ButtonProps & {
  targetId: string;
  message: string;
  tone?: NotifyTone;
  description?: string;
  /** Milliseconds on screen. Zero keeps the message until it is dismissed. */
  duration?: number;
}) {
  const button = useBehavior<HTMLButtonElement>(toastBehaviors);
  useImperativeHandle(ref, () => button.current!, [button]);
  return (
    <Button
      {...props}
      ref={button}
      data-toast-target={targetId}
      data-message={message}
      data-tone={tone}
      data-description={description}
      data-duration={duration}
    >
      {children}
    </Button>
  );
}
