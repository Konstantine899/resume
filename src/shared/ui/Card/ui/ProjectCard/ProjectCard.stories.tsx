import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ProjectCard } from './ProjectCard';

// Inline SVG data URIs keep stories deterministic and fully offline.
const LOCAL_BACKGROUND_IMAGE =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22400%22%20height%3D%22300%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%232b5875%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23121a2b%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22400%22%20height%3D%22300%22%20fill%3D%22url(%23g)%22%2F%3E%3C%2Fsvg%3E';

const LOCAL_TECH_ICON =
  'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%2210%22%20fill%3D%22%2361dafb%22%2F%3E%3C%2Fsvg%3E';

const meta = {
  title: 'Shared/Card/ProjectCard',
  component: ProjectCard,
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
    title: { control: 'text', description: 'Project title' },
    description: { control: 'text', description: 'Project description' },
    backgroundImage: { control: 'text', description: 'Background image URL' },
    link: { control: 'text', description: 'External project link' },
    linkLabel: { control: 'text', description: 'Link label' },
    builtUsingLabel: { control: 'text', description: 'Tech section label' },
  },
} satisfies Meta<typeof ProjectCard>;

export default meta;
type Story = StoryObj<typeof ProjectCard>;

export const WithBackgroundImage: Story = {
  args: {
    title: 'Dragonfly',
    description:
      'A fully vertically integrated cannabis production company with a focus on quality and sustainability.',
    backgroundImage: LOCAL_BACKGROUND_IMAGE,
    techIcons: [
      { name: 'React', url: LOCAL_TECH_ICON },
      { name: 'Next.js', url: LOCAL_TECH_ICON },
      { name: 'Tailwind CSS', url: LOCAL_TECH_ICON },
      { name: 'Framer Motion', url: LOCAL_TECH_ICON },
    ],
    link: 'https://dragonflyprocessing.com',
    builtUsingLabel: 'Built Using',
    linkLabel: 'Visit Site',
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText('Dragonfly')).toBeInTheDocument();
    expect(canvas.getByText(/vertically integrated/i)).toBeInTheDocument();
    const background = canvasElement.querySelector(
      '[class*="backgroundImage"]'
    ) as HTMLElement | null;
    expect(background).toBeInTheDocument();
    expect(background?.style.backgroundImage).toContain('data:image/svg+xml');
    const link = canvas.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://dragonflyprocessing.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(canvas.getByText('Built Using')).toBeInTheDocument();
    expect(canvas.getByText('Visit Site')).toBeInTheDocument();
    const techIcons = canvasElement.querySelectorAll('img[class*="techIcon"]');
    expect(techIcons).toHaveLength(4);
    expect(canvas.getByAltText('React')).toBeInTheDocument();
    expect(canvas.getByAltText('Framer Motion')).toBeInTheDocument();
  },
};

export const ManyTechIcons: Story = {
  args: {
    title: 'Central Valley Foods',
    description:
      'An ecommerce site for farm products, utilizing online shopping features like a cart, order form, and credit card checkout.',
    backgroundImage: LOCAL_BACKGROUND_IMAGE,
    techIcons: [
      { name: 'React', url: LOCAL_TECH_ICON },
      { name: 'JavaScript', url: LOCAL_TECH_ICON },
      { name: 'Node.js', url: LOCAL_TECH_ICON },
      { name: 'Redux', url: LOCAL_TECH_ICON },
      { name: 'CSS3', url: LOCAL_TECH_ICON },
    ],
    link: 'https://centralvalleyfoods.net',
    builtUsingLabel: 'Built Using',
    linkLabel: 'Visit Site',
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText('Central Valley Foods')).toBeInTheDocument();
    expect(canvas.getByText(/ecommerce site for farm products/i)).toBeInTheDocument();
    const background = canvasElement.querySelector(
      '[class*="backgroundImage"]'
    ) as HTMLElement | null;
    expect(background).toBeInTheDocument();
    expect(background?.style.backgroundImage).toContain('data:image/svg+xml');
    const link = canvas.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://centralvalleyfoods.net');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const techIcons = canvasElement.querySelectorAll('img[class*="techIcon"]');
    expect(techIcons).toHaveLength(5);
    expect(canvas.getByAltText('React')).toBeInTheDocument();
    expect(canvas.getByAltText('Redux')).toBeInTheDocument();
    expect(canvas.getByText('Built Using')).toBeInTheDocument();
    expect(canvas.getByText('Visit Site')).toBeInTheDocument();
  },
};
