import { describe, expect, it, vi } from 'vitest';
import type { PublicJobDto } from '@/shared/api';

import { adaptJob, toJobCreateDto, toJobUpdateDto } from './adapters';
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

  it('maps all fields and drops an empty companyUrl', () => {
    const job = adaptJob({ ...DTO, companyUrl: '   ' });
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
      featured: true,
    });
    expect(job).not.toHaveProperty('companyUrl');
  });

  it('defaults unknown employmentType/level and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const job = adaptJob({ ...DTO, employmentType: 'seasonal', level: 'wizard' });

    expect(job.employmentType).toBe('full-time');
    expect(job.level).toBe('middle');
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('builds write DTOs with ISO dates and computed period', () => {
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

    const create = toJobCreateDto(job);
    expect(create).toEqual({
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
    });
    expect(create).not.toHaveProperty('id');
    expect(create).not.toHaveProperty('companyUrl');
    expect(toJobUpdateDto(job)).toEqual(create);
  });

  it('renders an open period when endDate is null', () => {
    const job = adaptJob(DTO);
    const dto = toJobCreateDto(job);
    expect(dto.period).toBe('2022 — Present');
    expect(dto.endDate).toBeNull();
  });
});
