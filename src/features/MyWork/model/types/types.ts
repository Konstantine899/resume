// ============================================
// MyWork Feature - TypeScript Types
// ============================================

import { Project } from '@/entities/Project';
import type { Technology } from '@/entities/Technology';

export type MyWorkStatus = 'uninitialized' | 'pending' | 'fulfilled' | 'rejected';

export interface MyWorkProps {
  className?: string;
  /**
   * Design C: the vitrina never touches the store — HomePage passes the
   * projects it read from the read model. Without `content` AND `status`
   * it falls back to the entity seed, so bare renders stay store-free.
   */
  content?: Project[];
  /** E2 §4.2: query state drives first-load skeleton and error states. */
  status?: MyWorkStatus;
  /** E2 §4.1: Technology catalog for techIcons resolution (Design C). */
  technologies?: readonly Technology[];
  /** Retry callback for the error state (pages dispatches the query again). */
  onRetry?: () => void;
  onProjectClick?: (projectId: string) => void;
  'data-testid'?: string;
}

export interface MyWorkTranslations {
  myWork: string;
  builtUsing: string;
  link: string;
}

export interface MyWorkState {
  selectedProject: Project | null;
  filters: {
    category?: string;
    featured?: boolean;
  };
}
