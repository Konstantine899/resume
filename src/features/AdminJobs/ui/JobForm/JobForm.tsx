// ============================================
// JobForm — admin create/edit form for one job (WorkHistory CRUD WU-5)
// ============================================
//
// Stage-1 CRUD (plan §9/§7): react-hook-form + zodResolver against
// `jobFormSchema` — every inline error message IS the i18n key.
//
// Field notes:
// - period is NEVER an input (A5/R-3): the reducer recomputes it from the
//   dates + current flag on save (makeJobRecord / applyJobUpdate).
// - status (rev.5, variant A): ONE select maps onto the current/featured
//   flags — '' = standard, 'current' = still working here, 'featured' =
//   label only; mutually exclusive WITHIN a record. The select value is
//   derived from the booleans (single RHF truth), and handleSave
//   normalizes the flags from it so display and persistence never diverge.
// - current ⇄ endDate (A6): picking 'current' disables the end date input
//   and clears it; with current=false the schema requires it. The date is
//   NOT restored when leaving 'current' (parity with the old checkbox).
// - description: a per-locale bullet editor (add / remove / reorder) — a
//   textarea cannot round-trip the string[] shape (R-6).
// - technologies: a chip editor capped at 15 unique entries (§7).
// - employmentType / level: kit Select over the entity enums (R-9,
//   plan_kit_select);
// - dates: kit DatePicker (WU-4 pilot) — ISO in the form state, dd.mm.yyyy
//   display; minDate(endDate) = startDate is a UX bound, the zod schema
//   remains the only validator (A7 — no Date objects in the UI layer).
//
// Invariants: writes go through RTK Query mutations (createJob / updateJob)
// with a DTO built by the entities adapters (ISO dates, recomputed period,
// no id/timestamps); a problem keeps the form values and surfaces at form
// level along with an x-request-id log; ALL copy is i18n.

import { apiSlice, problemToastMessage } from '@/shared/api';
import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { Button, IconButton } from '@/shared/ui/Button';
import { DatePicker } from '@/shared/ui/DatePicker';
import { Form } from '@/shared/ui/Form';
import { Heading } from '@/shared/ui/Heading';
import { Icon } from '@/shared/ui/Icon';
import { Input } from '@/shared/ui/Input';
import { Label } from '@/shared/ui/Label';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Select } from '@/shared/ui/Select';
import { Tooltip } from '@/shared/ui/Tooltip';
import {
  EMPLOYMENT_TYPES,
  JOB_LEVELS,
  formatJobPeriod,
  toJobCreateDto,
  toJobUpdateDto,
  type Job,
  type JobWriteInput,
} from '@/entities/Job';
import { zodResolver } from '@hookform/resolvers/zod';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import {
  jobProblemMessage,
  logJobRequestFailure,
  sanitizeJobUpdateDto,
} from '../../model/lib/jobRequests';
import {
  emptyJobFormValues,
  jobFormSchema,
  toJobFormValues,
  type JobFormOutput,
  type JobFormValues,
} from './lib/jobFormSchema';
import styles from './JobForm.module.scss';

export interface JobFormProps {
  className?: string;
  'data-testid'?: string;
  /** Edit mode: record being edited. Absent = create mode. */
  job?: Job;
  /** Edit mode exit — the page clears its selection (key-remounts us). */
  onExitEdit?: () => void;
}

/** RHF/zod error shapes for array fields are unions — narrow without `any`. */
const arrayLevelMessage = (value: unknown): string | undefined => {
  if (!value || Array.isArray(value)) return undefined;
  return (value as { message?: string }).message;
};

const bulletMessage = (value: unknown, index: number): string | undefined => {
  if (!Array.isArray(value)) return undefined;
  const entry = value[index] as { message?: string } | undefined;
  return entry?.message;
};

export const JobForm: React.FC<JobFormProps> = ({
  className = '',
  job,
  onExitEdit,
  'data-testid': testId = 'job-form',
}) => {
  // Same-feature dispatch — legal inside AdminJobs (§8).
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();
  const [techDraft, setTechDraft] = useState('');
  // E2 §4.4: RFC 7807 failure surfaced at form level (backend has no
  // field-level problem map — see jobRequests.ts).
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<JobFormValues, unknown, JobFormOutput>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: job ? toJobFormValues(job) : emptyJobFormValues(),
  });

  // Kit/native inputs are React-controlled — feed `value` from useWatch()
  // (the TechnologyForm pattern; watch() is React Compiler-incompatible).
  const values = useWatch({ control });

  const message = (error?: { message?: string }): string | undefined =>
    error?.message ? t(error.message) : undefined;

  /** E2 §4.4: RTK Query mutation → tag invalidation refetch; surface problems. */
  const handleSave = handleSubmit(async (raw) => {
    setSaveError(null);
    // R-2 submit rule: the status select is the visible truth — a
    // both-flags record prefilled as 'current' must NOT save featured=true.
    const status = raw.current ? 'current' : raw.featured ? 'featured' : '';
    const data: JobFormOutput = {
      ...raw,
      current: status === 'current',
      featured: status === 'featured',
    };
    const writeInput: JobWriteInput = {
      company: data.company,
      position: data.position,
      period: formatJobPeriod(data.startDate, data.endDate, data.current),
      startDate: data.startDate,
      endDate: data.endDate,
      description: data.description,
      technologies: data.technologies,
      location: data.location,
      current: data.current,
      employmentType: data.employmentType,
      level: data.level,
      companyUrl: data.companyUrl ?? null,
      featured: data.featured,
    };
    try {
      if (job) {
        const body = sanitizeJobUpdateDto(toJobUpdateDto(writeInput));
        await dispatch(apiSlice.endpoints.updateJob.initiate({ id: job.id, body })).unwrap();
        reset(toJobFormValues({ ...job, ...writeInput }));
      } else {
        const body = toJobCreateDto(writeInput);
        await dispatch(apiSlice.endpoints.createJob.initiate(body)).unwrap();
        reset(emptyJobFormValues());
      }
      addToast({ message: t('adminJobSaved'), type: 'success' });
      onExitEdit?.();
    } catch (error) {
      logJobRequestFailure('job save', error);
      setSaveError(jobProblemMessage(error, t('adminJobSaveError')));
      addToast({ message: problemToastMessage(error, t('adminJobSaveError')), type: 'error' });
    }
  });

  const handleCancel = () => {
    if (onExitEdit) onExitEdit();
    else reset(emptyJobFormValues());
  };

  const toggleCurrent = (checked: boolean) => {
    setValue('current', checked, { shouldDirty: true });
    // A6: current ⇒ endDate null — clear the disabled input's value too.
    if (checked) setValue('endDate', '', { shouldDirty: true });
  };

  // rev.5 (variant A): derived select value — the booleans are the only
  // RHF state, the select is their display mapping.
  const statusValue = values.current ? 'current' : values.featured ? 'featured' : '';

  const handleStatusChange = (value: string) => {
    if (value === 'current') {
      toggleCurrent(true); // A6 parity: clears + disables endDate
      setValue('featured', false, { shouldDirty: true });
      return;
    }
    setValue('current', false, { shouldDirty: true });
    setValue('featured', value === 'featured', { shouldDirty: true });
    // '' / 'featured' leave endDate untouched (checkbox parity — a cleared
    // date is not restored; SPEC R-6).
  };

  const bullets = (locale: 'en' | 'ru'): string[] => values.description?.[locale] ?? [''];
  const setBullets = (locale: 'en' | 'ru', next: string[]) =>
    setValue(`description.${locale}`, next, { shouldDirty: true });

  const addBullet = (locale: 'en' | 'ru') => setBullets(locale, [...bullets(locale), '']);
  const removeBullet = (locale: 'en' | 'ru', index: number) =>
    setBullets(
      locale,
      bullets(locale).filter((_, i) => i !== index)
    );
  const moveBullet = (locale: 'en' | 'ru', index: number, delta: -1 | 1) => {
    const list = [...bullets(locale)];
    const target = index + delta;
    const [moved] = list.splice(index, 1);
    if (moved !== undefined && target >= 0 && target < list.length + 1) {
      list.splice(target, 0, moved);
      setBullets(locale, list);
    }
  };

  const technologies = values.technologies ?? [];
  const addTechnology = () => {
    const chip = techDraft.trim();
    if (chip === '') return;
    if (!technologies.includes(chip)) {
      setValue('technologies', [...technologies, chip], { shouldDirty: true });
    }
    setTechDraft('');
  };
  const removeTechnology = (chip: string) =>
    setValue(
      'technologies',
      technologies.filter((entry) => entry !== chip),
      { shouldDirty: true }
    );

  const renderBulletEditor = (locale: 'en' | 'ru') => {
    const list = bullets(locale);
    const blockLabel = locale === 'en' ? 'adminJobDescriptionEn' : 'adminJobDescriptionRu';
    const arrayError = arrayLevelMessage(errors.description?.[locale as 'en'] as unknown);
    return (
      <div className={styles.bulletBlock} data-testid={`job-bullets-${locale}`}>
        <Heading level={3}>{t(blockLabel)}</Heading>
        {list.map((text, index) => (
          <div className={styles.bulletRow} key={`${locale}-${index}`}>
            <Paragraph asChild size="xs" theme="primary" align="left">
              <input
                type="text"
                className={styles.bulletInput}
                maxLength={200}
                aria-label={`${t(blockLabel)}-${index + 1}`}
                value={text}
                {...register(`description.${locale}.${index}`)}
              />
            </Paragraph>
            <Tooltip content={t('adminJobBulletUp')} position="top" showDelay={0}>
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                ariaLabel={t('adminJobBulletUp')}
                disabled={index === 0}
                icon={<Icon name={ArrowUp} size={20} color="inherit" decorative />}
                onClick={() => moveBullet(locale, index, -1)}
              />
            </Tooltip>
            <Tooltip content={t('adminJobBulletDown')} position="top" showDelay={0}>
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                ariaLabel={t('adminJobBulletDown')}
                disabled={index === list.length - 1}
                icon={<Icon name={ArrowDown} size={20} color="inherit" decorative />}
                onClick={() => moveBullet(locale, index, 1)}
              />
            </Tooltip>
            <Tooltip content={t('adminJobRemoveBullet')} position="top" showDelay={0}>
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                ariaLabel={t('adminJobRemoveBullet')}
                disabled={list.length <= 1}
                icon={<Icon name={X} size={20} color="inherit" decorative />}
                onClick={() => removeBullet(locale, index)}
              />
            </Tooltip>
            {bulletMessage(errors.description?.[locale as 'en'] as unknown, index) && (
              <Paragraph asChild theme="error" size="s">
                <span role="alert">
                  {t(bulletMessage(errors.description?.[locale as 'en'] as unknown, index) ?? '')}
                </span>
              </Paragraph>
            )}
          </div>
        ))}
        {arrayError && (
          <Paragraph asChild theme="error" size="s">
            <span role="alert">{t(arrayError)}</span>
          </Paragraph>
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => addBullet(locale)}>
          {t('adminJobAddBullet')}
        </Button>
      </div>
    );
  };

  return (
    <Form
      className={classNames(styles.form, className)}
      data-testid={testId}
      gap="lg"
      onSubmit={handleSave}
    >
      {/* No own h2 (A12): the page modal header owns the dialog name. */}

      <div className={styles.field}>
        <Input
          label={t('adminJobPositionEn')}
          error={message(errors.position?.en)}
          value={values.position?.en ?? ''}
          maxLength={100}
          fullWidth
          {...register('position.en')}
        />
      </div>

      <div className={styles.field}>
        <Input
          label={t('adminJobPositionRu')}
          error={message(errors.position?.ru)}
          value={values.position?.ru ?? ''}
          maxLength={100}
          fullWidth
          {...register('position.ru')}
        />
      </div>

      <div className={styles.field}>
        <Input
          label={t('adminJobCompany')}
          error={message(errors.company)}
          value={values.company ?? ''}
          maxLength={80}
          fullWidth
          {...register('company')}
        />
      </div>

      <div className={styles.field}>
        <Input
          label={t('adminJobCompanyUrl')}
          error={message(errors.companyUrl)}
          value={values.companyUrl ?? ''}
          placeholder="https://"
          fullWidth
          {...register('companyUrl')}
        />
      </div>

      <div className={styles.field}>
        <Input
          label={t('adminJobLocation')}
          error={message(errors.location)}
          value={values.location ?? ''}
          maxLength={80}
          fullWidth
          {...register('location')}
        />
      </div>

      <div className={styles.dateRow}>
        <div className={styles.field}>
          {/* WU-4 pilot: kit DatePicker instead of a native <input type="date">.
              Boundary value stays the ISO string (plan A7/OPEN-4). */}
          <DatePicker
            label={t('adminJobStartDate')}
            value={values.startDate || null}
            onChange={(iso) => setValue('startDate', iso ?? '', { shouldDirty: true })}
            error={message(errors.startDate)}
            clearable
          />
        </div>

        <div className={styles.field}>
          <DatePicker
            label={t('adminJobEndDate')}
            value={values.endDate || null}
            onChange={(iso) => setValue('endDate', iso ?? '', { shouldDirty: true })}
            error={message(errors.endDate)}
            minDate={values.startDate || undefined}
            disabled={values.current === true}
            clearable
          />
        </div>
      </div>

      <div className={styles.field}>
        <Select
          id="job-form-status"
          label={t('adminJobStatus')}
          options={[
            { value: '', label: t('adminJobStatusNone') },
            { value: 'current', label: t('adminJobCurrent') },
            { value: 'featured', label: t('adminJobFeatured') },
          ]}
          value={statusValue}
          onChange={handleStatusChange}
        />
      </div>

      <div className={styles.editorSection}>
        <Heading level={3}>{t('adminJobDescription')}</Heading>
        {renderBulletEditor('en')}
        {renderBulletEditor('ru')}
      </div>

      <div className={styles.field}>
        <Label htmlFor="job-form-tech">{t('adminJobTechnologies')}</Label>
        <div className={styles.chipRow}>
          <input
            id="job-form-tech"
            type="text"
            className={styles.chipInput}
            value={techDraft}
            onChange={(event) => setTechDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addTechnology();
              }
            }}
          />
          <Button type="button" variant="outline" size="sm" onClick={addTechnology}>
            {t('adminJobAddTech')}
          </Button>
        </div>
        <div className={styles.chips} data-testid="job-tech-chips">
          {technologies.map((tech) => (
            <span key={tech} className={styles.chip}>
              {tech}
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`${t('adminJobRemoveTech')}-${tech}`}
                onClick={() => removeTechnology(tech)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        {arrayLevelMessage(errors.technologies) && (
          <Paragraph asChild theme="error" size="s">
            <span role="alert">{t(arrayLevelMessage(errors.technologies) ?? '')}</span>
          </Paragraph>
        )}
      </div>

      <div className={styles.selectRow}>
        <div className={styles.field}>
          <Select
            id="job-form-employment"
            label={t('adminJobEmploymentType')}
            options={EMPLOYMENT_TYPES.map((option) => ({ value: option, label: option }))}
            value={values.employmentType ?? 'full-time'}
            onChange={(value) =>
              setValue('employmentType', value as (typeof EMPLOYMENT_TYPES)[number], {
                shouldDirty: true,
              })
            }
          />
          {errors.employmentType && (
            <Paragraph asChild theme="error" size="s">
              <span role="alert">{t(message(errors.employmentType) ?? 'adminJobErrEnum')}</span>
            </Paragraph>
          )}
        </div>

        <div className={styles.field}>
          <Select
            id="job-form-level"
            label={t('adminJobLevel')}
            options={JOB_LEVELS.map((option) => ({ value: option, label: option }))}
            value={values.level ?? 'middle'}
            onChange={(value) =>
              setValue('level', value as (typeof JOB_LEVELS)[number], { shouldDirty: true })
            }
          />
          {errors.level && (
            <Paragraph asChild theme="error" size="s">
              <span role="alert">{t(message(errors.level) ?? 'adminJobErrEnum')}</span>
            </Paragraph>
          )}
        </div>
      </div>

      {saveError ? (
        <Paragraph asChild theme="error" size="s" data-testid="job-form-error">
          <span role="alert">{saveError}</span>
        </Paragraph>
      ) : null}

      <div className={styles.actions}>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={!isDirty}>
          {t('adminJobSave')}
        </Button>
        <Button type="button" variant="outline" onClick={handleCancel}>
          {t('adminJobCancel')}
        </Button>
      </div>
    </Form>
  );
};

JobForm.displayName = 'JobForm';
