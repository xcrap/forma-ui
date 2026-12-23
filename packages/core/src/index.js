import { essentialBehaviors } from './essentials/index.js';
import { richBehaviors } from './rich/index.js';
import { advancedFormBehaviors } from './advanced-forms/index.js';
import { enhanceFilePicker } from '../admin/file-picker.js';
import { enhanceAccordion } from './accordion.js';
import { enhanceDialogClose, enhanceDialogDismiss, enhanceDialogTrigger } from './dialog.js';
import { enhanceDropdown } from './dropdown.js';
import { enhanceTabs } from './tabs.js';
import { enhanceToastTrigger } from './toast.js';
export { notify } from './toast.js';

const behaviors = [
  ...advancedFormBehaviors,
  ...richBehaviors,
  ['button[data-toast-target]', enhanceToastTrigger],
  ...essentialBehaviors,
  ['[data-ui="tabs"]', enhanceTabs],
  ['[data-ui="accordion"]', enhanceAccordion],
  ['[data-ui="dropdown"]', enhanceDropdown],
  ['[data-ui="file-picker"]', enhanceFilePicker],
  ['button[data-dialog-open]', enhanceDialogTrigger],
  ['button[data-dialog-close]', enhanceDialogClose],
  ['dialog[data-ui="dialog"][closedby="any"]', enhanceDialogDismiss],
];
const selector = behaviors.map(([pattern]) => pattern).join(',');
const mounted = new WeakMap();

function acquire(element) {
  let instance = mounted.get(element);
  if (!instance) {
    const [, mount] = behaviors.find(([pattern]) => element.matches(pattern));
    instance = { users: 0, dispose: mount(element) };
    mounted.set(element, instance);
  }
  instance.users++;
}

function release(element) {
  const instance = mounted.get(element);
  if (--instance.users === 0) {
    instance.dispose();
    mounted.delete(element);
  }
}

/**
 * Enhance current and future components under a Document, ShadowRoot or Element.
 * Every caller owns its own cleanup; overlapping roots share mounted behaviors.
 */
export function enhance(root = document) {
  const owned = new Set();
  function attach(element) {
    if (owned.has(element)) return;
    acquire(element);
    owned.add(element);
  }

  function visit(node) {
    if (node.matches?.(selector)) attach(node);
    node.querySelectorAll?.(selector).forEach(attach);
  }

  visit(root);
  const observer = new MutationObserver((changes) => {
    let removed = false;
    for (const change of changes) {
      removed ||= change.removedNodes.length > 0;
      for (const node of change.addedNodes) {
        if (root.contains(node)) visit(node);
      }
    }
    if (removed) {
      for (const element of owned) {
        if (!root.contains(element)) {
          release(element);
          owned.delete(element);
        }
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    owned.forEach(release);
    owned.clear();
  };
}
