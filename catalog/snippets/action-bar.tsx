import { ActionBar, Button, Checkbox, FormField, Input, Select } from '@forma-ui/react';

export default function Example() {
  return (
    <form
      method="post"
      action="/examples/html/"
      data-fui="stack"
      style={{ inlineSize: '24rem', maxInlineSize: '100%' }}
    >
      <FormField label="Title">
        <Input name="title" defaultValue="Working the black sand" />
      </FormField>
      <FormField label="Section">
        <Select name="section">
          <option>Field notes</option>
          <option>Dispatches</option>
          <option>Culture</option>
        </Select>
      </FormField>
      <label>
        <Checkbox name="cover" /> Use it on the cover
      </label>
      <ActionBar show="changes" aria-label="Unsaved changes" message="Unsaved changes">
        <Button type="reset" variant="ghost">
          Discard
        </Button>
        <Button type="submit">Save story</Button>
      </ActionBar>
    </form>
  );
}
