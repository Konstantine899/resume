// ============================================
// Contact Feature Types
// ============================================

import type { ContactContent } from '@/entities/ContactContent';

export type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

export type ContactStatus = 'uninitialized' | 'pending' | 'fulfilled' | 'rejected';

export interface ContactFormData {
  name: string;
  email: string;
  message: string;
}

export interface ContactProps {
  /**
   * Store-fed document (Design C): pages is the ONLY layer reading the slice
   * — this feature stays store-free. `null` is an explicit "nothing loaded
   * yet" state, `undefined` keeps the bare-render legacy fallback only when
   * `status` is omitted too.
   */
  content?: ContactContent | null;
  /** E2 §4.5: public query state drives first-load skeleton and error states. */
  status?: ContactStatus;
  /** Retry callback for the error state (pages dispatches the query again). */
  onRetry?: () => void;
}
