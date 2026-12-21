import type { Job } from '@/entities/Job';

/** E2 §4.4 query lifecycle states the HomePage maps from `getJobs`. */
export type WorkHistoryStatus = 'uninitialized' | 'pending' | 'fulfilled' | 'rejected';

export interface WorkHistoryProps {
  className?: string;

  /**
   * E2 §4.4 Design C: HomePage owns the sole useSelector and feeds the
   * getJobs read model + query status through props; a bare render keeps the
   * seed fallback (nullish `??`, never length-based — an explicit [] must
   * render the empty state, not the seed).
   */
  content?: Job[];
  /**
   * Query lifecycle state: first-load skeleton, error placeholder with retry
   * and empty placeholder (the section always renders).
   */
  status?: WorkHistoryStatus;
  /** Retry callback for the error placeholder (wired by HomePage). */
  onRetry?: () => void;

  'data-testid'?: string;
}

export interface WorkHistoryTranslations {
  workHistory: string;
  present: string;
}
