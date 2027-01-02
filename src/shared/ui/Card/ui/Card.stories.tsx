import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Card } from './Card';

// Inline SVG data URI keeps stories deterministic and fully offline.
const LOCAL_CARD_IMAGE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22400%22%20height%3D%22240%22%20viewBox%3D%220%200%20400%20240%22%3E%3Crect%20width%3D%22400%22%20height%3D%22240%22%20fill%3D%22%23222c44%22%2F%3E%3Ctext%20x%3D%22200%22%20y%3D%22125%22%20fill%3D%22%23ffffff%22%20font-family%3D%22sans-serif%22%20font-size%3D%2220%22%20text-anchor%3D%22middle%22%3ECard%20image%3C%2Ftext%3E%3C%2Fsvg%3E';

const meta = {
  title: 'Shared/Card/Card',
  component: Card,
  parameters: {
    layout: 'centered',
    a11y: {
      config: {
        rules: [
          { id: 'color-contrast', enabled: true },
          { id: 'aria-required-attr', enabled: true },
        ],
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'codeBlock', 'skill', 'about'],
      description: 'Card visual variant',
    },
    size: {
      control: 'select',
      options: ['compact', 'default', 'large'],
      description: 'Card size modifier',
    },
    radius: {
      control: 'select',
      options: ['rounded', 'roundedXl', 'rounded2xl'],
      description: 'Card corner radius modifier',
    },
    fullWidth: { control: 'boolean', description: 'Stretch card to full width' },
    hoverable: { control: 'boolean', description: 'Enable hover feedback' },
    children: { control: 'text', description: 'Card content' },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: 'Base card content',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole('group');
    expect(card).toHaveAttribute('data-variant', 'default');
    expect(card).toHaveAttribute('data-size', 'default');
    expect(card).toHaveAttribute('data-radius', 'rounded');
    expect(canvas.getByText('Base card content')).toBeInTheDocument();
  },
};

export const LargeRounded: Story = {
  args: {
    size: 'large',
    radius: 'rounded2xl',
    children: 'Large rounded card',
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole('group');
    expect(card).toHaveAttribute('data-size', 'large');
    expect(card).toHaveAttribute('data-radius', 'rounded2xl');
  },
};

export const Clickable: Story = {
  args: {
    children: 'Clickable card',
    onClick: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole('button');
    expect(card).toHaveAttribute('tabindex', '0');
    await userEvent.click(card);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

export const AsSection: Story = {
  args: {
    component: 'section',
    children: 'Section card',
  },
  play: async ({ canvasElement }) => {
    const section = canvasElement.querySelector('section');
    expect(section).toBeInTheDocument();
    expect(section).toHaveAttribute('data-variant', 'default');
  },
};

export const WithHeaderBodyFooter: Story = {
  render: () => (
    <Card>
      <Card.Header withBorder>Card header</Card.Header>
      <Card.Body>Card body content</Card.Body>
      <Card.Footer withBorder>Card footer</Card.Footer>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText('Card header')).toBeInTheDocument();
    expect(canvas.getByText('Card body content')).toBeInTheDocument();
    expect(canvas.getByText('Card footer')).toBeInTheDocument();
  },
};

export const WithTitleAndDescription: Story = {
  render: () => (
    <Card>
      <Card.Title as="h2">Card title</Card.Title>
      <Card.Description>Card description text</Card.Description>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByRole('heading', { level: 2, name: 'Card title' })).toBeInTheDocument();
    expect(canvas.getByText('Card description text')).toBeInTheDocument();
  },
};

export const WithMeta: Story = {
  render: () => (
    <Card>
      <Card.Meta>Meta info</Card.Meta>
      <Card.Body>Body after meta</Card.Body>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText('Meta info')).toBeInTheDocument();
    expect(canvas.getByText('Body after meta')).toBeInTheDocument();
  },
};

export const WithActions: Story = {
  render: () => (
    <Card>
      <Card.Body>Body before actions</Card.Body>
      <Card.Actions align="end">
        <button type="button">Action</button>
      </Card.Actions>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText('Body before actions')).toBeInTheDocument();
    expect(canvas.getByRole('button', { name: 'Action' })).toBeInTheDocument();
  },
};

export const WithImage: Story = {
  render: () => (
    <Card>
      <Card.Image src={LOCAL_CARD_IMAGE} alt="Local card image" width={320} height={180} />
      <Card.Body>Body below image</Card.Body>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByAltText('Local card image')).toBeInTheDocument();
    expect(canvas.getByText('Body below image')).toBeInTheDocument();
  },
};

export const WithGrid: Story = {
  render: () => (
    <Card.Grid columns={2} gap="lg">
      <Card>
        <Card.Body>Grid item one</Card.Body>
      </Card>
      <Card>
        <Card.Body>Grid item two</Card.Body>
      </Card>
    </Card.Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText('Grid item one')).toBeInTheDocument();
    expect(canvas.getByText('Grid item two')).toBeInTheDocument();
    expect(canvasElement.querySelector('[class*="cols2"]')).toBeInTheDocument();
  },
};

export const CompleteCard: Story = {
  render: () => (
    <Card>
      <Card.Header withBorder>
        <Card.Title as="h3">Complete card</Card.Title>
      </Card.Header>
      <Card.Image src={LOCAL_CARD_IMAGE} alt="Complete card illustration" />
      <Card.Body>
        <Card.Description>Everything composed together.</Card.Description>
      </Card.Body>
      <Card.Footer withBorder>
        <Card.Meta>Footer meta</Card.Meta>
      </Card.Footer>
      <Card.Actions align="end">
        <button type="button">Confirm</button>
      </Card.Actions>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByRole('heading', { level: 3, name: 'Complete card' })).toBeInTheDocument();
    expect(canvas.getByAltText('Complete card illustration')).toBeInTheDocument();
    expect(canvas.getByText('Everything composed together.')).toBeInTheDocument();
    expect(canvas.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
  },
};
