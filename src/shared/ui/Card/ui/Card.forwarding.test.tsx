import { createRef } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Card, ContactCard, ProjectCard, WorkHistoryCard } from '../index';

describe('Card ref forwarding', () => {
  it('forwards ref to the base div card', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Card ref={ref}>Base content</Card>);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current).toBe(screen.getByText('Base content'));
  });

  it('forwards ref to a polymorphic element', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Card component="section" ref={ref}>
        Section content
      </Card>
    );
    expect(ref.current).toBeInstanceOf(HTMLElement);
    expect(ref.current?.tagName).toBe('SECTION');
  });

  it('forwards ref to ProjectCard root', () => {
    const ref = createRef<HTMLDivElement>();
    render(<ProjectCard title="Project" ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current).toContainElement(screen.getByText('Project'));
  });

  it('forwards ref to WorkHistoryCard root', () => {
    const ref = createRef<HTMLDivElement>();
    render(<WorkHistoryCard title="Role" company="Company" ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current).toContainElement(screen.getByText('Role'));
  });

  it('forwards ref to ContactCard root', () => {
    const ref = createRef<HTMLDivElement>();
    render(<ContactCard title="Contacts" ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current).toContainElement(screen.getByText('Contacts'));
  });

  it('forwards ref through Card specialized variant dispatch', () => {
    const projectRef = createRef<HTMLDivElement>();
    const { unmount } = render(<Card variant="project" title="Project" ref={projectRef} />);
    expect(projectRef.current).toBeInstanceOf(HTMLDivElement);
    expect(projectRef.current).toContainElement(screen.getByText('Project'));
    unmount();

    const workHistoryRef = createRef<HTMLDivElement>();
    const { unmount: unmountWork } = render(
      <Card variant="workHistory" title="Role" ref={workHistoryRef} />
    );
    expect(workHistoryRef.current).toBeInstanceOf(HTMLDivElement);
    expect(workHistoryRef.current).toContainElement(screen.getByText('Role'));
    unmountWork();

    const contactRef = createRef<HTMLDivElement>();
    render(<Card variant="contact" title="Contacts" ref={contactRef} />);
    expect(contactRef.current).toBeInstanceOf(HTMLDivElement);
    expect(contactRef.current).toContainElement(screen.getByText('Contacts'));
  });
});

describe('Specialized card attribute and children forwarding', () => {
  it('forwards HTML attributes and children to ProjectCard', () => {
    render(
      <ProjectCard title="Project" data-testid="project-card" id="project-id">
        Project child
      </ProjectCard>
    );
    const root = screen.getByTestId('project-card');
    expect(root).toHaveAttribute('id', 'project-id');
    expect(screen.getByText('Project child')).toBeInTheDocument();
  });

  it('forwards HTML attributes and children to WorkHistoryCard', () => {
    render(
      <WorkHistoryCard title="Role" data-testid="work-card" id="work-id">
        Work child
      </WorkHistoryCard>
    );
    const root = screen.getByTestId('work-card');
    expect(root).toHaveAttribute('id', 'work-id');
    expect(screen.getByText('Work child')).toBeInTheDocument();
  });

  it('forwards HTML attributes and children to ContactCard', () => {
    render(
      <ContactCard title="Contacts" data-testid="contact-card" id="contact-id">
        Contact child
      </ContactCard>
    );
    const root = screen.getByTestId('contact-card');
    expect(root).toHaveAttribute('id', 'contact-id');
    expect(screen.getByText('Contact child')).toBeInTheDocument();
  });

  it('forwards rest props and children through Card project variant', () => {
    render(
      <Card
        variant="project"
        title="Variant project"
        data-testid="variant-project"
        id="variant-project-id"
      >
        Variant project child
      </Card>
    );
    const root = screen.getByTestId('variant-project');
    expect(root).toHaveAttribute('id', 'variant-project-id');
    expect(screen.getByText('Variant project child')).toBeInTheDocument();
  });

  it('forwards rest props and children through Card workHistory variant', () => {
    render(
      <Card
        variant="workHistory"
        title="Variant role"
        data-testid="variant-work"
        id="variant-work-id"
      >
        Variant work child
      </Card>
    );
    const root = screen.getByTestId('variant-work');
    expect(root).toHaveAttribute('id', 'variant-work-id');
    expect(screen.getByText('Variant work child')).toBeInTheDocument();
  });

  it('forwards rest props and children through Card contact variant', () => {
    render(
      <Card
        variant="contact"
        title="Variant contacts"
        data-testid="variant-contact"
        id="variant-contact-id"
      >
        Variant contact child
      </Card>
    );
    const root = screen.getByTestId('variant-contact');
    expect(root).toHaveAttribute('id', 'variant-contact-id');
    expect(screen.getByText('Variant contact child')).toBeInTheDocument();
  });
});

describe('Synthetic interaction semantics', () => {
  it('adds synthetic button semantics to a clickable anchor without href', () => {
    const onClick = vi.fn();
    const { container } = render(
      <Card component="a" onClick={onClick}>
        Anchor without href
      </Card>
    );
    const anchor = container.querySelector('a') as HTMLElement;
    expect(anchor).toHaveAttribute('role', 'button');
    expect(anchor).toHaveAttribute('tabindex', '0');

    fireEvent.click(anchor);
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(anchor, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('leaves a clickable anchor with href untouched', () => {
    const onClick = vi.fn();
    const { container } = render(
      <Card component="a" href="/target" onClick={onClick}>
        Anchor with href
      </Card>
    );
    const anchor = container.querySelector('a') as HTMLElement;
    expect(anchor).not.toHaveAttribute('role');
    expect(anchor).not.toHaveAttribute('tabindex');

    fireEvent.click(anchor);
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(anchor, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('passes clickable custom components through without synthetic semantics', () => {
    const onClick = vi.fn();
    let captured: ComponentPropsWithoutRef<'div'> | undefined;
    const CustomComponent = (props: ComponentPropsWithoutRef<'div'>) => {
      captured = props;
      return <div data-testid="custom-card" {...props} />;
    };
    render(
      <Card component={CustomComponent} onClick={onClick}>
        Custom card
      </Card>
    );
    const root = screen.getByTestId('custom-card');

    expect(captured).not.toHaveProperty('role');
    expect(captured?.role).not.toBe('button');
    expect(captured?.tabIndex).toBeUndefined();
    expect(captured?.onKeyDown).toBeUndefined();
    expect(captured?.onClick).toBe(onClick);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(root, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('normalizes uppercase string tags for native div and interactive semantics', () => {
    const onClick = vi.fn();
    const { container, unmount } = render(
      <Card component={'BUTTON' as unknown as 'button'} onClick={onClick}>
        Uppercase button
      </Card>
    );
    const button = container.querySelector('button') as HTMLElement;
    expect(button).not.toHaveAttribute('role');
    expect(button).not.toHaveAttribute('tabindex');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(1);
    unmount();

    const divResult = render(<Card component={'DIV' as unknown as 'div'}>Uppercase div</Card>);
    const div = divResult.container.firstChild as HTMLElement;
    expect(div).toHaveAttribute('role', 'group');
  });
});
