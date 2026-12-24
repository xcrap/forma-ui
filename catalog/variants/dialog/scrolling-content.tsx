import {
  DescriptionItem,
  DescriptionList,
  Dialog,
  DialogBody,
  DialogClose,
  DialogFooter,
} from '@forma-ui/react';

const credits = [
  ['Cover, harbor at dawn', 'Ana Freitas'],
  ['Pages 4 to 9, vineyards of Pico', 'Rui Melo'],
  ['Page 12, the ferry in fog', 'Marta Rocha'],
  ['Pages 14 to 17, bread ovens', 'Leonor Melo'],
  ['Page 20, tide table', 'João Costa'],
  ['Pages 22 to 25, the highlands of Flores', 'Ana Freitas'],
  ['Page 28, hydrangeas', 'Rui Melo'],
  ['Pages 30 to 33, whaling station', 'Marta Rocha'],
  ['Page 36, school in Corvo', 'Leonor Melo'],
  ['Pages 38 to 41, June bands', 'João Costa'],
  ['Page 44, map of the walls', 'Ana Freitas'],
  ['Back cover, black sand', 'Rui Melo'],
];

export default function Example() {
  return (
    <Dialog
      id="photo-credits"
      title="Photo credits"
      description="Twelve pictures in issue 12, in page order."
      trigger="Check the credits"
      triggerProps={{ variant: 'secondary' }}
    >
      <DialogBody>
        <DescriptionList>
          {credits.map(([picture, name]) => (
            <DescriptionItem key={picture} term={picture}>
              {name}
            </DescriptionItem>
          ))}
        </DescriptionList>
      </DialogBody>
      <DialogFooter>
        <DialogClose variant="secondary">Not yet</DialogClose>
        <DialogClose value="approve">Approve credits</DialogClose>
      </DialogFooter>
    </Dialog>
  );
}
