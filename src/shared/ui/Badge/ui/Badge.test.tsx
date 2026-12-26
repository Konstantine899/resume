import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { BADGE_SIZES, BADGE_VARIANTS, STATUS_VARIANTS } from '../model/constants';
import { Badge } from './Badge';
import badgeStyles from './Badge.module.scss';

describe('Badge', () => {
  // ============================================
  // Rendering
  // ============================================
  describe('Rendering', () => {
    it('renders with basic props', () => {
      render(<Badge>12</Badge>);

      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('12')).toHaveClass(resolveCssModuleKey(badgeStyles, 'badge'));
    });

    it('applies custom className', () => {
      render(<Badge className="custom-class">Badge</Badge>);

      expect(screen.getByText('Badge')).toHaveClass('custom-class');
    });

    it('renders children', () => {
      render(<Badge>Badge text</Badge>);

      expect(screen.getByText('Badge text')).toBeInTheDocument();
    });

    it('has role="status" by default for success/warning/error', () => {
      render(<Badge variant="success">Active</Badge>);

      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('does not have role="status" for default/accent/outline', () => {
      (['default', 'accent', 'outline'] as const).forEach((variant) => {
        const { unmount } = render(<Badge variant={variant}>{variant}</Badge>);

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        unmount();
      });
    });

    it('passes through id, title, style, data-testid and event handlers', () => {
      const onClick = vi.fn();
      render(
        <Badge
          id="badge-id"
          title="Badge title"
          data-testid="badge-test"
          style={{ marginTop: 4 }}
          onClick={onClick}
        >
          Clickable
        </Badge>
      );

      const badge = screen.getByTestId('badge-test');
      expect(badge).toHaveAttribute('id', 'badge-id');
      expect(badge).toHaveAttribute('title', 'Badge title');
      expect(badge).toHaveStyle({ marginTop: '4px' });

      fireEvent.click(badge);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('does not let rest props override internal state and accessibility attributes', () => {
      const overrides = {
        'aria-disabled': 'false' as const,
        'data-variant': 'outline',
        'data-size': 'lg',
        'data-disabled': 'false',
      };

      render(
        <Badge variant="success" size="sm" disabled {...overrides}>
          Locked
        </Badge>
      );

      const badge = screen.getByText('Locked');
      expect(badge).toHaveAttribute('aria-disabled', 'true');
      expect(badge).toHaveAttribute('data-variant', 'success');
      expect(badge).toHaveAttribute('data-size', 'sm');
      expect(badge).toHaveAttribute('data-disabled', 'true');
    });

    it('keeps disabled=false and variant/size authoritative over conflicting rest props', () => {
      const overrides = {
        'aria-disabled': 'true' as const,
        'data-disabled': 'true',
        'data-variant': 'outline',
        'data-size': 'lg',
      };

      render(
        <Badge variant="success" size="sm" disabled={false} {...overrides}>
          Enabled
        </Badge>
      );

      const badge = screen.getByText('Enabled');
      expect(badge).not.toHaveAttribute('aria-disabled');
      expect(badge).not.toHaveAttribute('data-disabled');
      expect(badge).toHaveAttribute('data-variant', 'success');
      expect(badge).toHaveAttribute('data-size', 'sm');
    });
  });

  // ============================================
  // Variants
  // ============================================
  describe('Variants', () => {
    BADGE_VARIANTS.forEach((variant) => {
      it(`renders with variant="${variant}"`, () => {
        render(<Badge variant={variant}>Badge</Badge>);

        expect(screen.getByText('Badge')).toHaveClass(resolveCssModuleKey(badgeStyles, variant));
      });
    });

    it('variant="outline" applies outline class and not default class', () => {
      render(<Badge variant="outline">Outline</Badge>);

      const badge = screen.getByText('Outline');
      expect(badge).toHaveClass(resolveCssModuleKey(badgeStyles, 'outline'));
      expect(badge).not.toHaveClass(resolveCssModuleKey(badgeStyles, 'default'));
    });
  });

  // ============================================
  // Sizes
  // ============================================
  describe('Sizes', () => {
    BADGE_SIZES.forEach((size) => {
      it(`renders with size="${size}"`, () => {
        render(<Badge size={size}>Badge</Badge>);

        expect(screen.getByText('Badge')).toHaveClass(resolveCssModuleKey(badgeStyles, size));
      });
    });
  });

  // ============================================
  // States
  // ============================================
  describe('States', () => {
    it('is disabled when disabled=true', () => {
      render(<Badge disabled>Disabled</Badge>);

      const badge = screen.getByText('Disabled');
      expect(badge).toHaveAttribute('aria-disabled', 'true');
      expect(badge).toHaveAttribute('data-disabled', 'true');
    });

    it('is not disabled by default', () => {
      render(<Badge>Enabled</Badge>);

      const badge = screen.getByText('Enabled');
      expect(badge).not.toHaveAttribute('aria-disabled');
      expect(badge).not.toHaveAttribute('data-disabled');
    });
  });

  // ============================================
  // Accessibility
  // ============================================
  describe('Accessibility', () => {
    it('has role="status" for variant="success"', () => {
      render(<Badge variant="success">Active</Badge>);

      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('has role="status" for variant="warning"', () => {
      render(<Badge variant="warning">Pending</Badge>);

      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('has role="status" for variant="error"', () => {
      render(<Badge variant="error">Error</Badge>);

      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('does not have role="status" for variant="default"', () => {
      render(<Badge variant="default">Default</Badge>);

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('accepts custom aria-label', () => {
      render(
        <Badge variant="success" aria-label="User status">
          Online
        </Badge>
      );

      expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'User status');
    });

    STATUS_VARIANTS.forEach((variant) => {
      it(`exposes visible text under role="status" without automatic aria-label for "${variant}"`, () => {
        render(<Badge variant={variant}>Status text</Badge>);

        const badge = screen.getByRole('status');
        expect(badge).toHaveTextContent('Status text');
        expect(badge).not.toHaveAttribute('aria-label');
      });
    });

    it('accepts a custom role for a status variant', () => {
      render(
        <Badge variant="warning" role="note">
          Pending
        </Badge>
      );

      const badge = screen.getByRole('note');
      expect(badge).toHaveTextContent('Pending');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it.each(['presentation', 'none'] as const)(
      'treats role="%s" as presentational, suppressing automatic role and aria-disabled',
      (role) => {
        render(
          <Badge variant="error" role={role} disabled aria-label="Decorative badge">
            Decorative
          </Badge>
        );

        const badge = screen.getByText('Decorative');
        expect(badge).toHaveAttribute('role', role);
        expect(badge).not.toHaveAttribute('aria-label');
        expect(badge).not.toHaveAttribute('aria-disabled');
        expect(badge).toHaveAttribute('data-disabled', 'true');
        expect(badge).toHaveAttribute('data-variant', 'error');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
      }
    );

    it('sets aria-disabled when disabled', () => {
      render(<Badge disabled>Disabled</Badge>);

      expect(screen.getByText('Disabled')).toHaveAttribute('aria-disabled', 'true');
    });

    it('does not set aria-disabled when not disabled', () => {
      render(<Badge>Enabled</Badge>);

      expect(screen.getByText('Enabled')).not.toHaveAttribute('aria-disabled');
    });
  });
});
