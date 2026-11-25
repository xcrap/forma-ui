import type { LucideIcon } from 'lucide-react';

export type Category = 'Actions' | 'Forms' | 'Feedback' | 'Layout' | 'Navigation' | 'Data display';

export interface ReferenceRow {
  html: string;
  react: string;
  detail: string;
}

export interface ComponentDoc {
  id: string;
  name: string;
  category: Category;
  icon: LucideIcon;
  description: string;
  api: readonly ReferenceRow[];
}
