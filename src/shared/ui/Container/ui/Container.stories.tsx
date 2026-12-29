// src/shared/ui/Container/ui/Container.stories.tsx

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { resolveCssModuleKey } from '@/shared/lib/utils';
import { CONTAINER_CONSTANTS } from '../model/constants';
import { Container } from './Container';
import containerStyles from './Container.module.scss';

/** Fail loudly on missing CSS-module keys so class assertions can never be vacuous. */
const cls = (key: string): string => {
  const resolved = resolveCssModuleKey(containerStyles, key);
  if (!resolved) {
    throw new Error(`Missing CSS-module class for key "${key}"`);
  }
  return resolved;
};

/** Resolve the nearest Container root; throw when absent instead of using a cast. */
const getContainerRoot = (text: HTMLElement): HTMLElement => {
  const root = text.closest<HTMLElement>('[data-size]');
  if (!root) {
    throw new Error('Container root element with [data-size] was not found');
  }
  return root;
};

const SIZES = CONTAINER_CONSTANTS.VALID_SIZES;
const PADDINGS = CONTAINER_CONSTANTS.VALID_PADDING;

const meta = {
  title: 'Shared/Container',
  component: Container,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  argTypes: {
    size: {
      control: 'select',
      options: [...SIZES],
      description: 'Max-width scale (default lg); ignored when fullWidth is true',
    },
    padding: {
      control: 'select',
      options: [...PADDINGS],
      description: 'Horizontal padding scale (default md); applies with fullWidth too',
    },
    centered: {
      control: 'boolean',
      description: 'Apply horizontal auto margins (default true)',
    },
    fullWidth: {
      control: 'boolean',
      description: 'Force max-width: 100% and ignore the size class',
    },
    component: {
      control: 'select',
      options: ['div', 'section', 'article', 'main', 'a'],
      description: 'Semantic root element (default div)',
    },
  },
  args: {
    // Fixture text, not translations: Container owns no i18n.
    children: <p>Container content with the default lg width and md padding.</p>,
  },
} satisfies Meta<typeof Container>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Default `<div>` with size="lg", padding="md" and centered=true. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvas.getByText('Container content with the default lg width and md padding.');
    const container = getContainerRoot(text);
    await expect(container).toBeInTheDocument();
    await expect(container.tagName).toBe('DIV');
    await expect(container).toHaveAttribute('data-size', 'lg');
    await expect(container).toHaveAttribute('data-padding', 'md');
    await expect(container).toHaveClass(cls('container'));
    await expect(container).toHaveClass(cls('lg'));
    await expect(container).toHaveClass(cls('padding-md'));
    await expect(container).toHaveClass(cls('centered'));
  },
};

/** All max-width sizes side by side. */
export const Sizes: Story = {
  render: () => (
    <div>
      {SIZES.map((size) => (
        <Container key={size} size={size} padding="sm" data-testid={`container-${size}`}>
          Container size {size}
        </Container>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const size of SIZES) {
      const container = canvas.getByTestId(`container-${size}`);
      await expect(container).toHaveAttribute('data-size', size);
      await expect(container).toHaveClass(cls('container'));
      await expect(container).toHaveClass(cls(size));
      await expect(container).toHaveClass(cls('padding-sm'));
      await expect(container).toHaveTextContent(`Container size ${size}`);
    }
  },
};

/** All horizontal padding sizes. */
export const Paddings: Story = {
  render: () => (
    <div>
      {PADDINGS.map((padding) => (
        <Container key={padding} padding={padding} data-testid={`container-padding-${padding}`}>
          Container padding {padding}
        </Container>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const padding of PADDINGS) {
      const container = canvas.getByTestId(`container-padding-${padding}`);
      await expect(container).toHaveAttribute('data-padding', padding);
      await expect(container).toHaveClass(cls(`padding-${padding}`));
      await expect(container).toHaveTextContent(`Container padding ${padding}`);
    }
  },
};

/** centered={false} removes the auto-margin centering class. */
export const CenteredFalse: Story = {
  args: {
    centered: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvas.getByText('Container content with the default lg width and md padding.');
    const container = getContainerRoot(text);
    await expect(container).toHaveClass(cls('container'));
    await expect(container).toHaveAttribute('data-size', 'lg');
    await expect(container).not.toHaveClass(cls('centered'));
  },
};

/** fullWidth forces max-width: 100%, ignores size, and keeps padding + user className. */
export const FullWidth: Story = {
  args: {
    fullWidth: true,
    size: 'sm',
    padding: 'lg',
    className: 'custom-full-width',
    children: <p>Full-width container keeps padding and ignores the size class.</p>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvas.getByText('Full-width container keeps padding and ignores the size class.');
    const container = getContainerRoot(text);
    await expect(container).toHaveAttribute('data-size', 'sm');
    await expect(container).toHaveAttribute('data-padding', 'lg');
    await expect(container).toHaveClass(cls('full-width'));
    await expect(container).not.toHaveClass(cls('sm'));
    await expect(container).toHaveClass(cls('padding-lg'));
    await expect(container).toHaveClass('custom-full-width');
  },
};

/** Semantic `<section>` root via component="section" with an accessible name. */
export const SemanticSection: Story = {
  render: () => (
    <Container component="section" aria-label="Example section" padding="lg">
      <p>Semantic section container rendered with component="section".</p>
    </Container>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const section = canvas.getByRole('region', { name: 'Example section' });
    await expect(section.tagName).toBe('SECTION');
    await expect(section).toHaveAttribute('data-size', 'lg');
    await expect(section).toHaveAttribute('data-padding', 'lg');
    await expect(section).toHaveClass(cls('container'));
    await expect(section).toHaveClass(cls('lg'));
    await expect(section).toHaveClass(cls('padding-lg'));
  },
};

/** Anchor root via component="a"; block-level `.container` keeps width/max-width. */
export const AnchorRoot: Story = {
  render: () => (
    <Container component="a" href="#anchor-root" padding="sm" data-testid="anchor-root">
      Anchor root container
    </Container>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const anchor = canvas.getByTestId('anchor-root');
    await expect(anchor.tagName).toBe('A');
    await expect(anchor).toHaveAttribute('href', '#anchor-root');
    await expect(anchor).toHaveAttribute('data-size', 'lg');
    await expect(anchor).toHaveAttribute('data-padding', 'sm');
    await expect(anchor).toHaveClass(cls('container'));
    await expect(anchor).toHaveClass(cls('lg'));
    await expect(anchor).toHaveClass(cls('padding-sm'));
    await expect(anchor).toHaveClass(cls('centered'));
    // `.container` must keep non-div roots block-level so width/max-width apply.
    await expect(getComputedStyle(anchor).display).toBe('block');
  },
};
