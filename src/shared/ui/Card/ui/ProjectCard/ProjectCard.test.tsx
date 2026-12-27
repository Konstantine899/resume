import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProjectCard } from './ProjectCard';

describe('ProjectCard coverage bridge', () => {
  it('renders tech icons with basename fallback and handles onClick', () => {
    const onClick = vi.fn();
    render(
      <ProjectCard
        title="P"
        description="d"
        techIcons={[{ name: '', url: 'https://example.com/react.svg', invertInDark: true }]}
        onClick={onClick}
      />
    );
    expect(screen.getByAltText('react.svg')).toBeInTheDocument();
    const card = screen.getByText('P').closest('div') as HTMLElement;
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });
});

describe('ProjectCard interactions and keys', () => {
  it('keeps the link independently accessible when link and onClick are provided', () => {
    const onClick = vi.fn();
    const { container } = render(
      <ProjectCard title="Linked" link="https://example.com" onClick={onClick} />
    );
    const root = container.firstChild as HTMLElement;

    expect(root).not.toHaveAttribute('role', 'button');
    expect(root).not.toHaveAttribute('tabindex');

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link.closest('[role="button"]')).toBeNull();

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('tabindex', '0');
    expect(button).toContainElement(screen.getByText('Linked'));
    expect(button).not.toContainElement(link);

    expect(fireEvent.click(link)).toBe(true);
    fireEvent.keyDown(link, { key: 'Enter' });
    fireEvent.keyDown(link, { key: ' ' });
    expect(onClick).not.toHaveBeenCalled();

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(button, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('activates a clickable card once per Enter/Space and ignores nested interactive events', () => {
    const onClick = vi.fn();
    const { container } = render(
      <ProjectCard title="Keyboard" link="https://example.com" onClick={onClick} />
    );
    const root = container.firstChild as HTMLElement;
    expect(root).not.toHaveAttribute('role');

    const splitButton = screen.getByRole('button');
    fireEvent.keyDown(splitButton, { key: 'Enter' });
    fireEvent.keyDown(splitButton, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(2);

    const keyboardCard = render(<ProjectCard title="No link" onClick={onClick} />);
    const clickableRoot = keyboardCard.container.firstChild as HTMLElement;
    expect(clickableRoot).toHaveAttribute('role', 'button');
    expect(clickableRoot).toHaveAttribute('tabindex', '0');

    fireEvent.keyDown(clickableRoot, { key: 'Enter' });
    fireEvent.keyDown(clickableRoot, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(4);

    const link = screen.getByRole('link');
    fireEvent.click(link);
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(4);
  });

  it('renders duplicate metrics and tech icon urls without duplicate-key errors', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <ProjectCard
          title="Keys"
          description="d"
          metrics={['Same', 'Same']}
          techIcons={[
            { name: 'A', url: 'https://example.com/a.svg' },
            { name: 'B', url: 'https://example.com/a.svg' },
          ]}
        />
      );
      expect(screen.getAllByText('Same')).toHaveLength(2);
      expect(screen.getByAltText('A')).toBeInTheDocument();
      expect(screen.getByAltText('B')).toBeInTheDocument();
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('escapes background image urls before interpolating into CSS url()', () => {
    const { container } = render(
      <ProjectCard title="Bg" backgroundImage={"https://example.com/a'b\\c\r\n.jpg"} />
    );
    const background = container.querySelector('[class*="backgroundImage"]') as HTMLElement;
    expect(background).toBeInTheDocument();
    expect(background.style.backgroundImage).not.toContain('\n');
    expect(background.style.backgroundImage).not.toContain('\r');
    expect(background.style.backgroundImage).toContain('https://example.com/a');
    expect(background.style.backgroundImage).toContain('.jpg');
  });
});
