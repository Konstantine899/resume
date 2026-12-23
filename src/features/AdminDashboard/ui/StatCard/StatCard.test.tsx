// ============================================
// StatCard — dashboard metric card
// ============================================
//
// Identity i18n (t(key) => key): assertions prove the metric's labelKey is
// resolved through t(), never a hardcoded string (i18n-first). The Card is
// MOCKED with a marker element so the test pins the "stat card sits on the
// shared kit Card" criterion structurally, independent of CSS-module hashes.

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { AdminMetric } from '../../model/types/types';
import { StatCard } from './StatCard';

const PROJECTS_METRIC: AdminMetric = {
  id: 'projects',
  labelKey: 'adminMetricProjects',
  value: 4,
};

const SKILLS_METRIC: AdminMetric = {
  id: 'skills',
  labelKey: 'adminMetricSkills',
  value: 12,
};

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    language: 'en',
    setLanguage: vi.fn(),
    toggleLanguage: vi.fn(),
    t: (key: string) => key,
    isTransitioning: false,
  }),
}));

vi.mock('@/shared/ui/Card', () => ({
  Card: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="kit-card">{children}</div>
  ),
}));

describe('StatCard', () => {
  it('renders the metric label as an i18n KEY and the raw value', () => {
    render(<StatCard metric={PROJECTS_METRIC} />);

    expect(screen.getByText(PROJECTS_METRIC.labelKey)).toBeInTheDocument();
    expect(screen.getByText(String(PROJECTS_METRIC.value))).toBeInTheDocument();
  });

  it('sits on the shared kit Card', () => {
    render(<StatCard metric={SKILLS_METRIC} />);

    const card = screen.getByTestId('kit-card');
    expect(card).toContainElement(screen.getByText(SKILLS_METRIC.labelKey));
    expect(card).toContainElement(screen.getByText(String(SKILLS_METRIC.value)));
  });
});
