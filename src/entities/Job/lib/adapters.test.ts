import { describe, expect, it, vi } from 'vitest';
import type { PublicJobDto } from '@/shared/api';

import {
  adaptJob,
  isSafeCompanyUrl,
  toJobCreateDto,
  toJobUpdateDto,
  toSafeCompanyUrl,
} from './adapters';
import type { Job } from '../model/types/types';

const DTO: PublicJobDto = {
  id: 'j1',
  company: 'Tech Corp',
  position: { en: 'Senior Developer', ru: 'Старший разработчик' },
  period: '2022 — Present',
  startDate: '2022-03-01T00:00:00.000Z',
  endDate: null,
  description: { en: ['Led team'], ru: ['Руководил командой'] },
  technologies: ['React'],
  location: 'Remote',
  current: true,
  employmentType: 'full-time',
  level: 'senior',
  companyUrl: 'https://tech.example',
  featured: true,
};

describe('Job adapters', () => {
  it('maps ISO dates to Date and keeps a nullable endDate', () => {
    const job = adaptJob(DTO);
    expect(job.startDate).toBeInstanceOf(Date);
    expect(job.startDate.toISOString()).toBe('2022-03-01T00:00:00.000Z');
    expect(job.endDate).toBeNull();

    const finished = adaptJob({ ...DTO, current: false, endDate: '2024-01-01T00:00:00.000Z' });
    expect(finished.endDate).toBeInstanceOf(Date);
    expect(finished.endDate?.toISOString()).toBe('2024-01-01T00:00:00.000Z');
  });

  it('maps all fields and normalizes companyUrl to a trimmed value or null', () => {
    const job = adaptJob({ ...DTO, companyUrl: '  https://tech.example  ' });
    expect(job).toMatchObject({
      id: 'j1',
      company: 'Tech Corp',
      position: { en: 'Senior Developer', ru: 'Старший разработчик' },
      period: '2022 — Present',
      technologies: ['React'],
      location: 'Remote',
      current: true,
      employmentType: 'full-time',
      level: 'senior',
      companyUrl: 'https://tech.example',
      featured: true,
    });

    expect(adaptJob({ ...DTO, companyUrl: '   ' }).companyUrl).toBeNull();
    expect(adaptJob({ ...DTO, companyUrl: null }).companyUrl).toBeNull();
    const withoutUrl = { ...DTO };
    delete withoutUrl.companyUrl;
    expect(adaptJob(withoutUrl).companyUrl).toBeNull();
  });

  it('defaults unknown employmentType/level and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const job = adaptJob({ ...DTO, employmentType: 'seasonal', level: 'wizard' });

    expect(job.employmentType).toBe('full-time');
    expect(job.level).toBe('middle');
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('builds write DTOs with ISO dates and computed period; blank companyUrl omits on create and nulls on update', () => {
    const job: Job = {
      id: 'j1',
      company: 'Tech Corp',
      position: { en: 'Senior Developer', ru: 'Старший разработчик' },
      period: 'stale period',
      startDate: new Date('2022-03-01T00:00:00.000Z'),
      endDate: new Date('2024-01-01T00:00:00.000Z'),
      description: { en: ['Led team'], ru: ['Руководил командой'] },
      technologies: ['React'],
      location: 'Remote',
      current: false,
      employmentType: 'full-time',
      level: 'senior',
      companyUrl: '  ',
      featured: true,
    };

    const expected = {
      company: job.company,
      position: job.position,
      period: '2022 — 2024',
      startDate: '2022-03-01T00:00:00.000Z',
      endDate: '2024-01-01T00:00:00.000Z',
      description: job.description,
      technologies: ['React'],
      location: 'Remote',
      current: false,
      employmentType: 'full-time',
      level: 'senior',
      featured: true,
    };

    const create = toJobCreateDto(job);
    expect(create).toEqual(expected);
    expect(create).not.toHaveProperty('id');
    expect(create).not.toHaveProperty('companyUrl');
    expect(create).not.toHaveProperty('createdAt');
    expect(create).not.toHaveProperty('updatedAt');

    const update = toJobUpdateDto(job);
    expect(update).toEqual({ ...expected, companyUrl: null });
    expect(update).not.toHaveProperty('id');
    expect(update).not.toHaveProperty('createdAt');
    expect(update).not.toHaveProperty('updatedAt');
  });

  it('keeps a trimmed non-empty companyUrl on both create and update', () => {
    const job: Job = {
      id: 'j1',
      company: 'Tech Corp',
      position: { en: 'Senior Developer', ru: 'Старший разработчик' },
      period: '2022 — Present',
      startDate: new Date('2022-03-01T00:00:00.000Z'),
      endDate: null,
      description: { en: ['Led team'], ru: ['Руководил командой'] },
      technologies: ['React'],
      location: 'Remote',
      current: true,
      employmentType: 'full-time',
      level: 'senior',
      companyUrl: '  https://tech.example  ',
      featured: false,
    };

    expect(toJobCreateDto(job).companyUrl).toBe('https://tech.example');
    expect(toJobUpdateDto(job).companyUrl).toBe('https://tech.example');
  });

  it('renders an open period when endDate is null', () => {
    const job = adaptJob(DTO);
    const dto = toJobCreateDto(job);
    expect(dto.period).toBe('2022 — Present');
    expect(dto.endDate).toBeNull();
  });
});

describe('company URL safety helpers', () => {
  it('accepts http(s), mailto and tel links and trims them', () => {
    const safeValues = [
      'https://acme.example',
      'http://acme.example',
      'mailto:jobs@acme.example',
      'tel:+123456789',
      '  https://acme.example  ',
    ];

    for (const value of safeValues) {
      expect(isSafeCompanyUrl(value)).toBe(true);
      expect(toSafeCompanyUrl(value)).toBe(value.trim());
    }
  });

  it('rejects unsafe and non-string values (never returns an href)', () => {
    const unsafeValues: Array<string | null | undefined> = [
      ['java', 'script:alert(1)'].join(''),
      ['da', 'ta:text/html,hi'].join(''),
      'ftp://acme.example',
      '//acme.example',
      '',
      '   ',
      null,
      undefined,
    ];

    for (const value of unsafeValues) {
      expect(isSafeCompanyUrl(value)).toBe(false);
      expect(toSafeCompanyUrl(value)).toBeNull();
    }
  });
});
