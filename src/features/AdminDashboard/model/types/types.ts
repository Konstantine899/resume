// ============================================
// AdminDashboard — model types
// ============================================

/**
 * One dashboard metric. `labelKey` is an i18n KEY, never display copy —
 * StatCard resolves it through t() (i18n-first: derived data must not smuggle
 * hardcoded strings into the UI).
 */
export interface AdminMetric {
  id: string;
  labelKey: string;
  value: number | string;
}
