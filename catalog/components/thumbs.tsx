import type { ReactNode } from 'react';
import type { EntryId } from '../registry';
import { actions } from './thumbs/actions';
import { data } from './thumbs/data';
import { feedback } from './thumbs/feedback';
import { forms } from './thumbs/forms';
import { layout } from './thumbs/layout';
import { navigation } from './thumbs/navigation';

/** One specimen for every component. The two patterns have pages of their own. */
const thumbs: Record<Exclude<EntryId, 'filter-bar' | 'file-picker'>, ReactNode> = {
  ...actions,
  ...forms,
  ...feedback,
  ...layout,
  ...navigation,
  ...data,
};

export default function Thumb({ id }: { id: EntryId }) {
  return thumbs[id as keyof typeof thumbs];
}
