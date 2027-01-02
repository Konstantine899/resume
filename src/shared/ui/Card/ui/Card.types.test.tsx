// ============================================
// Card Component - Compile-time Type Probes
// ============================================

import { describe, it } from 'vitest';
import { Card } from './Card';
import type { CardProps } from '../index';

describe('Card compile-time type probes', () => {
  it('accepts specialized project props including localized role and click handler', () => {
    <Card variant="project" role="Senior Engineer" title="x" onClick={() => {}} />;
  });

  it('keeps standard HTML title on the about variant', () => {
    <Card variant="about" title="tooltip">
      About
    </Card>;
  });

  it('rejects polymorphic component on specialized variants', () => {
    // @ts-expect-error — specialized variants always render a div
    <Card variant="project" component="section" title="x" />;
    // @ts-expect-error — specialized variants always render a div
    <Card variant="workHistory" component="section" title="x" />;
    // @ts-expect-error — specialized variants always render a div
    <Card variant="contact" component="section" title="Contacts" />;
  });

  it('rejects fullWidth and hoverable on specialized variants', () => {
    // @ts-expect-error — fullWidth is not supported on specialized variants
    <Card variant="project" title="x" fullWidth />;
    // @ts-expect-error — hoverable is not supported on specialized variants
    <Card variant="project" title="x" hoverable={false} />;
    // @ts-expect-error — fullWidth is not supported on specialized variants
    <Card variant="workHistory" title="x" fullWidth />;
    // @ts-expect-error — hoverable is not supported on specialized variants
    <Card variant="workHistory" title="x" hoverable={false} />;
    // @ts-expect-error — fullWidth is not supported on specialized variants
    <Card variant="contact" title="Contacts" fullWidth />;
    // @ts-expect-error — hoverable is not supported on specialized variants
    <Card variant="contact" title="Contacts" hoverable={false} />;
  });

  it('rejects about-only icon on the about variant', () => {
    // @ts-expect-error — AboutCardProps fields are not exposed on Card
    <Card variant="about" icon={<span />}>
      About
    </Card>;
  });

  it('rejects wrong prop type on default variant', () => {
    // @ts-expect-error — size must be a CardSize
    <Card size="huge">Card</Card>;
  });

  it('exposes CardProps from the public barrel', () => {
    const props: CardProps = { variant: 'about', title: 'tooltip' };
    void props;
  });
});
