// ============================================
// TechnologyForm — add/edit a skill technology (E2 §4.3)
// ============================================
//
// Skills are name-backed: the form picks a technology from the catalog
// (`selectAllTechnologies`) and persists ONLY `name` (derived from
// `picked.name ?? picked.key`), `iconSvg` (the catalog url when
// server-writable) and `invertInDark`. `selectedTechKey` is form-local and
// never sent to the server.
//
// The whole category is PUT via `upsertSkillCategory` because the endpoint
// replaces the category document; the current category is rebuilt from the
// `all` snapshot (append in create mode, replace the original `keyOf` in
// edit mode). Failures keep the form/modal open with the RFC 7807 problem
// message and log `x-request-id`; success toasts, resets and exits.

import { zodResolver } from '@hookform/resolvers/zod';
import { apiSlice, problemToastMessage } from '@/shared/api';
import { mediaUrl, isMediaKey } from '@/shared/lib/media';
import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { Button } from '@/shared/ui/Button';
import { Form } from '@/shared/ui/Form';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Select } from '@/shared/ui/Select';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';

import {
  findUnwritableSkillIcon,
  keyOf,
  resolveIconSvg,
  toSkillCategoryUpsertDto,
  type SkillCategoryData,
  type SkillTechnology,
} from '@/entities/Skill';
import { selectAllTechnologies } from '@/entities/Technology';
import { logSkillRequestFailure, skillProblemMessage } from '../../model/lib/skillRequests';
import { selectAllSkillsData } from '../../model/selectors/selectors';
import {
  emptyTechnologyFormValues,
  makeTechnologyFormSchema,
  toTechnologyFormValues,
  type TechnologyFormOutput,
  type TechnologyFormValues,
} from '../lib/technologyFormSchema';
import styles from './TechnologyForm.module.scss';

/** Safe preview source: media/http go through mediaUrl; render-ready values through resolveIconSvg. */
const previewIconSrc = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (isMediaKey(trimmed) || /^https?:\/\//i.test(trimmed)) return mediaUrl(trimmed);
  if (trimmed.startsWith('/') || trimmed.startsWith('data:')) return trimmed;
  return resolveIconSvg(trimmed);
};

export interface TechnologyFormProps {
  className?: string;
  'data-testid'?: string;
  categoryId: string;
  technology?: SkillTechnology;
  onExitEdit?: () => void;
}

export const TechnologyForm: React.FC<TechnologyFormProps> = ({
  className = '',
  categoryId,
  technology,
  onExitEdit,
  'data-testid': testId = 'technology-form',
}) => {
  const all = useSelector(selectAllSkillsData);
  const technologies = useSelector(selectAllTechnologies);
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();
  const [saveError, setSaveError] = useState<string | null>(null);

  const categoryRecord = all.find((entry) => entry.category === categoryId);
  const originalName = technology ? keyOf(technology) : undefined;
  const existingNames = (categoryRecord?.technologies ?? []).map(keyOf);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TechnologyFormValues, unknown, TechnologyFormOutput>({
    resolver: zodResolver(makeTechnologyFormSchema(existingNames, technologies, originalName)),
    defaultValues: technology
      ? toTechnologyFormValues(technology, technologies)
      : emptyTechnologyFormValues(),
  });

  const values = useWatch({ control });

  const selectedTechnology = useMemo(
    () => technologies.find((tech) => tech.key === values.selectedTechKey),
    [technologies, values.selectedTechKey]
  );

  const handleTechnologySelect = (value: string) => {
    setSaveError(null);
    setValue('selectedTechKey', value, { shouldDirty: true, shouldValidate: true });
    const picked = technologies.find((tech) => tech.key === value);
    if (picked) {
      setValue('invertInDark', picked.invertInDark ?? false, { shouldDirty: true });
    }
  };

  const previewSrc = previewIconSrc(selectedTechnology?.url ?? technology?.iconSvg);
  const previewLabel = selectedTechnology
    ? (selectedTechnology.name ?? selectedTechnology.key)
    : (technology?.name ?? '');

  const selectionError = errors.selectedTechKey
    ? t(errors.selectedTechKey.message ?? 'skillsErrTechName')
    : undefined;

  const handleCancel = () => {
    if (onExitEdit) onExitEdit();
  };

  const handleSave = handleSubmit(async (data) => {
    setSaveError(null);

    const picked = technologies.find((tech) => tech.key === data.selectedTechKey);
    if (!picked) {
      const message = t('skillsErrTechName');
      setSaveError(message);
      addToast({ message, type: 'error' });
      return;
    }

    try {
      const currentCategory = all.find((entry) => entry.category === categoryId);
      if (!currentCategory) {
        const message = t('skillsSaveError');
        setSaveError(message);
        addToast({ message, type: 'error' });
        return;
      }

      const record: SkillTechnology = {
        name: (picked.name ?? picked.key).trim(),
        iconSvg: picked.url.trim(),
        invertInDark: data.invertInDark,
      };

      const hasOriginal =
        technology !== undefined &&
        Boolean(originalName?.trim()) &&
        currentCategory.technologies.some((tech) => keyOf(tech) === originalName);
      if (technology !== undefined && !hasOriginal) {
        const message = t('skillsSaveError');
        setSaveError(message);
        addToast({ message, type: 'error' });
        return;
      }
      const nextTechnologies = hasOriginal
        ? currentCategory.technologies.map((tech) => (keyOf(tech) === originalName ? record : tech))
        : [...currentCategory.technologies, record];

      const categoryWithNextTechs: SkillCategoryData = {
        ...currentCategory,
        technologies: nextTechnologies,
      };

      const unwritable = findUnwritableSkillIcon(categoryWithNextTechs);
      if (unwritable) {
        const message = `${unwritable.name}: ${t('skillsErrIconWritable')}`;
        setSaveError(message);
        addToast({ message, type: 'error' });
        return;
      }

      await dispatch(
        apiSlice.endpoints.upsertSkillCategory.initiate(
          toSkillCategoryUpsertDto(categoryWithNextTechs)
        )
      ).unwrap();

      addToast({ message: t('skillsSaved'), type: 'success' });
      reset(
        technology ? toTechnologyFormValues(record, technologies) : emptyTechnologyFormValues()
      );
      onExitEdit?.();
    } catch (error) {
      logSkillRequestFailure('technology save', error);
      setSaveError(skillProblemMessage(error, t('skillsSaveError')));
      addToast({ message: problemToastMessage(error, t('skillsSaveError')), type: 'error' });
    }
  });

  const options = technologies.map((tech) => ({
    value: tech.key,
    label: tech.name ?? tech.key,
  }));

  return (
    <Form
      className={classNames(styles.form, className)}
      data-testid={testId}
      gap="lg"
      onSubmit={handleSave}
    >
      <div className={styles.field}>
        <Select
          label={t('skillsSelectTechnology')}
          value={values.selectedTechKey ?? ''}
          onChange={handleTechnologySelect}
          options={options}
          placeholder={technologies.length > 0 ? t('skillsSelectTechnology') : undefined}
          error={selectionError}
          fullWidth
        />
      </div>

      {previewSrc && (
        <div className={styles.iconPreviewRow}>
          <img className={styles.iconPreview} src={previewSrc} alt="" />
          {previewLabel ? (
            <Paragraph asChild theme="muted" size="s">
              <span>{previewLabel}</span>
            </Paragraph>
          ) : null}
        </div>
      )}

      <div className={styles.checkRow}>
        <input
          id="skill-technology-form-invert"
          type="checkbox"
          checked={values.invertInDark ?? false}
          {...register('invertInDark')}
        />
        <label htmlFor="skill-technology-form-invert">{t('skillsInvertInDark')}</label>
      </div>

      {saveError ? (
        <Paragraph asChild theme="error" size="s" data-testid="technology-form-error">
          <span role="alert">{saveError}</span>
        </Paragraph>
      ) : null}

      <div className={styles.actions}>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={!isDirty}>
          {t('skillsSave')}
        </Button>
        <Button type="button" variant="outline" onClick={handleCancel}>
          {t('skillsCancel')}
        </Button>
      </div>
    </Form>
  );
};

TechnologyForm.displayName = 'TechnologyForm';
