import { describe, expect, it, vi } from 'vitest';
import type { PublicProjectDto } from '@/shared/api';

import {
  adaptProject,
  isSafeProjectLink,
  toProjectCreateDto,
  toProjectUpdateDto,
  toSafeProjectLink,
} from './adapters';
import type { ProjectFormData } from '../model/schemes/schema';

const DTO: PublicProjectDto = {
  id: 'p1',
  title: 'Dragonfly',
  description: { en: 'An ecommerce platform.', ru: 'Интернет-платформа.' },
  techIcons: ['react', 'nextjs'],
  link: 'https://dragonflyprocessing.com',
  image: '/images/projects/dragonfly.webp',
  category: 'ecommerce',
  status: 'completed',
  featured: true,
  role: { en: 'Frontend Developer', ru: 'Фронтенд-разработчик' },
  metrics: ['1M+ users'],
  year: 2023,
};

const FORM: ProjectFormData = {
  title: 'Dragonfly',
  description: { en: 'An ecommerce platform.', ru: 'Интернет-платформа.' },
  techIcons: ['react'],
  link: 'https://dragonflyprocessing.com',
  image: '/images/projects/dragonfly.webp',
  category: 'ecommerce',
  status: 'completed',
  featured: true,
  role: { en: 'Frontend Developer', ru: 'Фронтенд-разработчик' },
  metrics: ['1M+ users'],
  year: 2023,
};

describe('Project adapters', () => {
  it('maps a public DTO to a Project', () => {
    expect(adaptProject(DTO)).toEqual({
      id: 'p1',
      title: 'Dragonfly',
      description: { en: 'An ecommerce platform.', ru: 'Интернет-платформа.' },
      techIcons: ['react', 'nextjs'],
      link: 'https://dragonflyprocessing.com',
      image: '/images/projects/dragonfly.webp',
      category: 'ecommerce',
      status: 'completed',
      featured: true,
      role: { en: 'Frontend Developer', ru: 'Фронтенд-разработчик' },
      metrics: ['1M+ users'],
      year: 2023,
    });
  });

  it('omits unknown category/status and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const project = adaptProject({ ...DTO, category: 'mainframe', status: 'paused' });

    expect(project).not.toHaveProperty('category');
    expect(project).not.toHaveProperty('status');
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('keeps image as-is and adds no timestamps', () => {
    const project = adaptProject({ ...DTO, image: '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp' });
    expect(project.image).toBe('2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp');
    expect(project).not.toHaveProperty('createdAt');
    expect(project).not.toHaveProperty('updatedAt');
  });

  it('builds create/update DTOs without id or timestamps', () => {
    const create = toProjectCreateDto(FORM);
    const update = toProjectUpdateDto(FORM);

    expect(create).toEqual({
      title: FORM.title,
      description: FORM.description,
      techIcons: ['react'],
      link: FORM.link,
      image: FORM.image,
      category: 'ecommerce',
      status: 'completed',
      featured: true,
      role: FORM.role,
      metrics: ['1M+ users'],
      year: 2023,
    });
    expect(update).toEqual(create);
    expect(create).not.toHaveProperty('id');
    expect(create).not.toHaveProperty('createdAt');
    expect(create).not.toHaveProperty('updatedAt');
  });

  it('omits optional fields when absent', () => {
    const { category: _c, status: _s, role: _r, metrics: _m, year: _y, ...minimal } = FORM;
    void _c;
    void _s;
    void _r;
    void _m;
    void _y;
    const dto = toProjectCreateDto({ ...minimal, link: null });
    expect(dto).toEqual({
      title: FORM.title,
      description: FORM.description,
      techIcons: ['react'],
      link: null,
      image: FORM.image,
      featured: true,
    });
  });

  it('allows only http(s), mailto and tel links', () => {
    const scriptUrl = `java${'script:alert(1)'}`;
    expect(isSafeProjectLink('https://example.com')).toBe(true);
    expect(isSafeProjectLink('http://example.com')).toBe(true);
    expect(isSafeProjectLink('mailto:a@b.c')).toBe(true);
    expect(isSafeProjectLink('tel:+15551234')).toBe(true);
    expect(isSafeProjectLink('/internal')).toBe(false);
    expect(isSafeProjectLink(scriptUrl)).toBe(false);
    expect(isSafeProjectLink('ftp://x')).toBe(false);
    expect(isSafeProjectLink(null)).toBe(false);
    expect(toSafeProjectLink(' https://example.com ')).toBe('https://example.com');
    expect(toSafeProjectLink(scriptUrl)).toBeNull();
  });

  it('sanitizes an unsafe link to null in write DTOs', () => {
    const dto = toProjectCreateDto({ ...FORM, link: '/internal' });
    expect(dto.link).toBeNull();
  });
});
