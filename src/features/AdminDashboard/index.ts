// ============================================
// AdminDashboard - Public API (FSD slice)
// ============================================

export {
  ADMIN_METRIC_UNAVAILABLE,
  buildAdminMetrics,
  countSkillTechnologies,
} from './model/lib/buildAdminMetrics';
export type { AdminMetricsInput } from './model/lib/buildAdminMetrics';
export type { AdminMetric } from './model/types/types';
export { StatCard } from './ui/StatCard/StatCard';
export type { StatCardProps } from './ui/StatCard/StatCard';
