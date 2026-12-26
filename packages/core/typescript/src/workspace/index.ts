import type { BehaviorList } from '../enhance.js';
export * from './common.js';
import { treeBehaviors as tree } from '../on-demand/tree.js';

// Constants of this file and not `export *`. An app can load a part on demand as well, and then esbuild
// without code splitting leaves out what this file only passes on.
export const treeBehaviors: BehaviorList = tree;
