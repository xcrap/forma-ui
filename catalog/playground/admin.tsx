import { ActionBar, Button, Card, CardBody, FormField, Input, Stack } from '@forma-ui/react';
import { choice, defineLab, unless, type Lab } from './model';

const sizes = { Small: 'sm', Medium: undefined, Large: 'lg' } as const;

export const adminLabs = {
  'action-bar': defineLab(
    [
      choice('Width', ['Full', 'Floating']),
      choice('Colors', ['Page', 'Inverted']),
      choice('Size', ['Small', 'Medium', 'Large'], 'Medium'),
      choice('Second line', ['Hidden', 'Visible']),
      choice('Close button', ['Hidden', 'Visible']),
    ],
    ([width, colors, size, detail, close]) => (
      <form style={{ inlineSize: '36rem', maxInlineSize: '100%' }}>
        <Card layout="panel" fullWidth>
          <CardBody>
            <Stack>
              <FormField label="Title">
                <Input name="title" defaultValue="Working the black sand" />
              </FormField>
              <FormField label="Photographer">
                <Input name="photographer" defaultValue="Rui Melo" />
              </FormField>
            </Stack>
          </CardBody>
        </Card>
        <ActionBar
          layout={unless('Full', width)}
          theme={colors === 'Inverted' ? 'invert' : undefined}
          size={sizes[size as keyof typeof sizes]}
          aria-label="Unsaved changes"
          message="Unsaved changes"
          dismissLabel={close === 'Visible' ? 'Close' : undefined}
          detail={detail === 'Visible' ? 'Last saved at 14:05' : undefined}
          style={{ marginBlockStart: '1rem' }}
        >
          <Button type="reset" variant="ghost">
            Discard
          </Button>
          <Button>Save story</Button>
        </ActionBar>
      </form>
    ),
  ),
} satisfies Record<string, Lab>;
