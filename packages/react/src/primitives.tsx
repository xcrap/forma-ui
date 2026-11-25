import type { ComponentPropsWithRef } from 'react';

export type ComponentSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export type ButtonProps = ComponentPropsWithRef<'button'> & {
  size?: ComponentSize;
  variant?: ButtonVariant;
};

export function Button({ size, variant, type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} data-ui="button" data-size={size} data-variant={variant} />;
}

export type BadgeProps = ComponentPropsWithRef<'span'> & { variant?: BadgeVariant };

export function Badge({ variant, ...props }: BadgeProps) {
  return <span {...props} data-ui="badge" data-variant={variant} />;
}

export function Card(props: ComponentPropsWithRef<'div'>) {
  return <div {...props} data-ui="card" />;
}

export function Field(props: ComponentPropsWithRef<'div'>) {
  return <div {...props} data-ui="field" />;
}

export function Input(props: ComponentPropsWithRef<'input'>) {
  return <input {...props} data-ui="input" />;
}

export function Select(props: ComponentPropsWithRef<'select'>) {
  return <select {...props} data-ui="select" />;
}

export function Textarea(props: ComponentPropsWithRef<'textarea'>) {
  return <textarea {...props} data-ui="textarea" />;
}

type CheckableProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'>;

export function Switch(props: CheckableProps) {
  return <input {...props} {...{ switch: '' }} type="checkbox" role="switch" data-ui="switch" />;
}

export { Checkbox, type CheckboxProps } from './checkbox.js';

export function CheckboxGroup(props: ComponentPropsWithRef<'fieldset'>) {
  return <fieldset {...props} data-ui="checkbox-group" />;
}

export function CheckboxOption(props: ComponentPropsWithRef<'label'>) {
  return <label {...props} data-part="option" />;
}

export function Progress(props: ComponentPropsWithRef<'progress'>) {
  return <progress {...props} data-ui="progress" />;
}

export type AvatarProps = ComponentPropsWithRef<'span'> & { size?: ComponentSize };

export function Avatar({ size, ...props }: AvatarProps) {
  return <span {...props} data-ui="avatar" data-size={size} />;
}

export function Separator(props: ComponentPropsWithRef<'hr'>) {
  return <hr {...props} data-ui="separator" />;
}

export function Table(props: ComponentPropsWithRef<'table'>) {
  return <table {...props} data-ui="table" />;
}
