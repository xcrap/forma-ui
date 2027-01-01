import { Button, Dialog, DialogFooter, Signature } from 'formafui/react';

export default function Example() {
  return (
    <Dialog
      id="sign-sheet"
      layout="sheet"
      side="bottom"
      title="Sign for the parcel"
      description="2 kg from Horta, in good condition."
      trigger="Sign for the parcel"
      triggerProps={{ variant: 'secondary' }}
    >
      <form id="sign-sheet-form" method="dialog">
        <Signature
          name="signature"
          aria-label="Your signature"
          required
          style={{ '--fui-signature-width': '100%' }}
        />
      </form>
      <DialogFooter>
        <Button type="submit" form="sign-sheet-form">
          Hand over
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
