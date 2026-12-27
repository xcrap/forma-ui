'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type ComponentProps,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { actionBarBehaviors, filterBarBehaviors } from 'formafui/behaviors';
import { enhanceFilePicker } from 'formafui/file-picker';
import { Icon } from './essentials.js';
import { styleOptions, takeLooks, type FieldLooks } from './essentials/options.js';
import { join, type Parts } from './parts.js';
import { Button, type ComponentSize } from './primitives.js';
import { Popover, type PopoverProps } from './rich.js';
import { useBehavior, useSpoken } from './use-behavior.js';
import { useWords } from './words.js';

export type FilterChange = {
  /** What the form asks for, without the empty filters. */
  params: URLSearchParams;
  /** How many filters are in use. */
  count: number;
};

export type FilterBarProps = ComponentProps<'form'> & {
  /** `toolbar` keeps every filter as wide as its words, in one row over a list. */
  layout?: 'toolbar' | undefined;
  /**
   * Apply each filter as it is chosen, and a search after a short pause. With `choices` a text waits
   * for Enter, for a list that comes with a new page.
   */
  autoSubmit?: boolean | 'choices' | undefined;
  size?: ComponentSize | undefined;
  /** Called before the form is sent. Call `preventDefault()` to filter in the page. */
  onFilterChange?: ((event: CustomEvent<FilterChange>) => void) | undefined;
};

export function FilterBar({
  children,
  layout,
  autoSubmit,
  size,
  onFilterChange,
  ref,
  ...props
}: FilterBarProps) {
  const root = useBehavior<HTMLFormElement>(filterBarBehaviors, {
    event: 'fui:filter-change',
    onEvent: onFilterChange,
  });
  useImperativeHandle(ref, () => root.current!, []);
  return (
    <search aria-label={props['aria-label']} aria-labelledby={props['aria-labelledby']}>
      <form
        // React sends the form itself when its action is a function, and wants no other way.
        method={typeof props.action === 'function' ? undefined : 'get'}
        {...props}
        {...styleOptions({ layout, size, 'auto-submit': autoSubmit })}
        ref={root}
        data-fui="filter-bar"
      >
        {children}
      </form>
    </search>
  );
}

export type MoreFiltersProps = Omit<
  PopoverProps,
  'trigger' | 'triggerAsChild' | 'modal' | 'hover'
> & {
  /** The words on the button. How many of the filters are in use stands after them. */
  trigger?: ReactNode;
  applyLabel?: ReactNode;
  clearLabel?: ReactNode;
};

/**
 * The filters that few people need, in a panel of a `FilterBar`. They are applied together, and go
 * back to what they were when the panel closes without that.
 */
export function MoreFilters({
  trigger,
  applyLabel,
  clearLabel,
  label,
  children,
  ...props
}: MoreFiltersProps) {
  const say = useWords('filter-bar');
  return (
    <Popover
      {...props}
      label={label ?? say('moreLabel')}
      trigger={
        <>
          {trigger ?? say('moreLabel')} <span data-part="count" hidden />
        </>
      }
      data-part="more"
    >
      {children}
      <div data-part="footer">
        <Button variant="ghost" data-part="clear" hidden>
          {clearLabel ?? say('clearLabel')}
        </Button>
        <Button type="submit">{applyLabel ?? say('applyLabel')}</Button>
      </div>
    </Popover>
  );
}

export type ActionBarProps = ComponentPropsWithRef<'div'> & {
  /** What the bar is about, such as "Unsaved changes" or "12 selected". */
  message?: ReactNode;
  /** One line under the message. */
  detail?: ReactNode;
  /** `floating` is as wide as its content and stands in the middle. */
  layout?: 'floating' | undefined;
  size?: ComponentSize | undefined;
  /** `invert` turns light into dark and back, so the bar stands out from the page. */
  theme?: 'invert' | 'light' | 'dark' | undefined;
  /** Show it while the form around it has unsaved changes. */
  show?: 'changes' | undefined;
  /** With `show`: ask before the reader leaves the page with unsaved changes. */
  confirmLeave?: boolean | undefined;
  /**
   * With `show`: the form starts with changes that are not saved, such as an answer of the server
   * with what it has refused. A number says how many fields, and 0 is none.
   */
  changed?: boolean | number | undefined;
  /** For the rows of a `TableFrame`: shown while some are checked. */
  selection?: boolean | undefined;
  /** Decide yourself whether it shows. */
  hidden?: boolean | undefined;
  /** The name of a button at the end that closes the bar. With `selection` it unchecks the rows. */
  dismissLabel?: string | undefined;
  onDismiss?: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined;
  onChanges?: ((event: CustomEvent<{ count: number; changed: boolean }>) => void) | undefined;
  parts?: Parts<{ message: 'p'; actions: 'div'; dismiss: 'button' }> | undefined;
};

/** Its children are the buttons, the main one last. */
export function ActionBar({
  message,
  detail,
  layout,
  size,
  theme,
  show,
  confirmLeave,
  changed,
  selection,
  dismissLabel,
  onDismiss,
  onChanges,
  parts,
  children,
  ref,
  ...props
}: ActionBarProps) {
  const root = useBehavior<HTMLDivElement>(actionBarBehaviors, {
    event: 'fui:changes',
    onEvent: onChanges,
    structure: show,
  });
  useImperativeHandle(ref, () => root.current!, []);
  return (
    <div
      role="group"
      {...props}
      {...styleOptions({
        layout,
        size,
        theme,
        show,
        'confirm-leave': confirmLeave,
        changed,
        part: selection && 'selection',
      })}
      ref={root}
      data-fui="action-bar"
    >
      {(message != null || detail != null) && (
        <p {...parts?.message} data-part="message">
          {message}
          {detail != null && <small>{detail}</small>}
        </p>
      )}
      <div {...parts?.actions} data-part="actions">
        {children}
      </div>
      {dismissLabel && (
        <Button
          variant="ghost"
          iconOnly
          aria-label={dismissLabel}
          {...join(parts?.dismiss, { onClick: onDismiss })}
          data-part="dismiss"
          data-select={selection ? 'none' : undefined}
        >
          <Icon name="x" />
        </Button>
      )}
    </div>
  );
}

/** `className` and `style` go to the outer element, and everything else goes to the input. */
export type FilePickerProps = Omit<
  ComponentProps<'input'>,
  'type' | 'size' | 'children' | 'value' | 'defaultValue'
> &
  Omit<FieldLooks, 'fullWidth'> & {
    label: ReactNode;
    hint?: ReactNode;
    /** The words on the button. They follow `multiple` by default. */
    browseLabel?: string | undefined;
    /** Stands beside the button until a file is chosen. */
    emptyLabel?: string | undefined;
    parts?:
      | Parts<{ root: 'div'; label: 'label'; input: 'input'; hint: 'small'; files: 'ul' }>
      | undefined;
  };

export function FilePicker({
  id,
  label,
  hint,
  browseLabel,
  emptyLabel,
  form,
  required,
  className,
  style,
  parts,
  'aria-describedby': describedBy,
  ...props
}: FilePickerProps) {
  const [looks, input] = takeLooks(props);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint != null ? `${inputId}-hint` : undefined;
  const description = [describedBy, hintId].filter(Boolean).join(' ') || undefined;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (root.current) return enhanceFilePicker(root.current);
  }, [form]);
  // The field is drawn from the props of the input, which can change, and in the language of the page.
  useSpoken();
  useEffect(() => {
    root.current?.dispatchEvent(new Event('fui:refresh'));
  });

  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      {...looks}
      data-fui="file-picker"
      data-browse-label={browseLabel}
      data-empty-label={emptyLabel}
      ref={root}
    >
      <label {...parts?.label} htmlFor={inputId}>
        {label}
        {required && ' '}
        {required && (
          <span data-part="required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <input
        {...join(parts?.input, input)}
        type="file"
        id={inputId}
        form={form}
        required={required}
        aria-describedby={description}
      />
      {hintId && (
        <small {...parts?.hint} id={hintId}>
          {hint}
        </small>
      )}
      <ul role="list" {...parts?.files} data-file-list="" />
    </div>
  );
}
