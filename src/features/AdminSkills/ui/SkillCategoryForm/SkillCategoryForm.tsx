// ============================================
// SkillCategoryForm — admin create/edit form for one category (WU-5)
// ============================================
//
// E2 §4.3 (server-backed skills): writes go through the RTK Query
// `upsertSkillCategory` mutation with a DTO built by the entity adapter
// (`toSkillCategoryUpsertDto`); there is no localStorage persistence and no
// local slice write — the post-mutation tag invalidation refetches the list.
//
// Invariants:
// - `category`: one of SKILL_CATEGORY_VALUES, unique on create and immutable
//   on edit (schema + disabled Select) → `skillsErrCategoryImmutable`.
// - Edit preserves the category's CURRENT technologies from the store.
// - Create sends an empty technologies array.
// - Failed mutation keeps the form/modal open with an RFC 7807 message.
// - Delete/Reset for the collection live in SkillsEditorList (§9); this form
//   owns Save/Cancel only.
// - ALL copy is i18n (i18n-first): labels, validation keys, toasts.
// - WU-5/A7: the form renders INSIDE the page's kit Modal — the modal
//   header owns the visible title (this form no longer renders its own
//   h2), and a SUCCESSFUL Save (create or edit) closes through `onExitEdit`.

import type { SkillCategory, SkillCategoryData } from '@/entities/Skill';
import {
  findUnwritableSkillIcon,
  SKILL_CATEGORY_VALUES,
  toSkillCategoryUpsertDto,
} from '@/entities/Skill';
import { apiSlice, problemToastMessage } from '@/shared/api';
import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { Button } from '@/shared/ui/Button';
import { Form } from '@/shared/ui/Form';
import { Input } from '@/shared/ui/Input';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Select } from '@/shared/ui/Select';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { logSkillRequestFailure, skillProblemMessage } from '../../model/lib/skillRequests';
import { selectAllSkillsData } from '../../model/selectors/selectors';
import {
  emptyCategoryFormValues,
  makeCategoryFormSchema,
  toCategoryFormValues,
  type CategoryFormOutput,
  type CategoryFormValues,
} from '../lib/categoryFormSchema';
import styles from './SkillCategoryForm.module.scss';

export interface SkillCategoryFormProps {
  className?: string;
  'data-testid'?: string;
  /** Edit mode: record being edited. Absent = create mode. */
  category?: SkillCategoryData;
  /** Close signal: edit exit AND successful create-save (WU-5/A7) — the page clears its selection (key-remounts us). */
  onExitEdit?: () => void;
}

export const SkillCategoryForm: React.FC<SkillCategoryFormProps> = ({
  className = '',
  category,
  onExitEdit,
  'data-testid': testId = 'skill-category-form',
}) => {
  // Same-feature selector + dispatch — legal inside AdminSkills (§8).
  const all = useSelector(selectAllSkillsData);
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();
  const [saveError, setSaveError] = useState<string | null>(null);

  // Recomputed every render: a category added by a parallel action is
  // immediately part of the uniqueness check (resolver picks it up).
  const existing = all.map((entry) => entry.category);
  const resolver = zodResolver(makeCategoryFormSchema(existing, category?.category));

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CategoryFormValues, unknown, CategoryFormOutput>({
    resolver,
    defaultValues: category ? toCategoryFormValues(category) : emptyCategoryFormValues(),
  });

  // Kit inputs are React-controlled — feed `value` from useWatch() (the
  // ProjectForm pattern; watch() is React Compiler-incompatible).
  const values = useWatch({ control });

  /** Server mutation → toast → reset/exit; failure keeps the form open. */
  const handleSave = handleSubmit(async (data) => {
    setSaveError(null);

    const current = category
      ? all.find((entry) => entry.category === category.category)
      : undefined;
    if (category && !current) {
      const message = t('skillsSaveError');
      setSaveError(message);
      addToast({ message, type: 'error' });
      return;
    }
    const record: SkillCategoryData = category
      ? {
          category: category.category,
          categoryName: data.categoryName,
          technologies: current?.technologies ?? [],
        }
      : {
          category: data.category,
          categoryName: data.categoryName,
          technologies: [],
        };

    const unwritable = findUnwritableSkillIcon(record);
    if (unwritable) {
      const message = `${unwritable.name}: ${t('skillsErrIconWritable')}`;
      setSaveError(message);
      addToast({ message, type: 'error' });
      return;
    }

    try {
      await dispatch(
        apiSlice.endpoints.upsertSkillCategory.initiate(toSkillCategoryUpsertDto(record))
      ).unwrap();
      addToast({ message: t('skillsSaved'), type: 'success' });
      reset(category ? toCategoryFormValues(record) : emptyCategoryFormValues());
      onExitEdit?.();
    } catch (error) {
      logSkillRequestFailure('category save', error);
      setSaveError(skillProblemMessage(error, t('skillsSaveError')));
      addToast({ message: problemToastMessage(error, t('skillsSaveError')), type: 'error' });
    }
  });

  const handleCancel = () => {
    if (onExitEdit) onExitEdit();
    else reset(emptyCategoryFormValues());
  };

  return (
    <Form
      className={classNames(styles.form, className)}
      data-testid={testId}
      gap="lg"
      onSubmit={handleSave}
    >
      <div className={styles.field}>
        <Select
          id="skill-category-form-category"
          label={t('skillsCategoryType')}
          options={SKILL_CATEGORY_VALUES.map((option) => ({ value: option, label: option }))}
          value={values.category ?? 'frontend'}
          disabled={Boolean(category)}
          onChange={(value) => setValue('category', value as SkillCategory, { shouldDirty: true })}
        />
        {errors.category && (
          <Paragraph asChild theme="error" size="s">
            <span role="alert">{t(errors.category.message ?? 'skillsErrCategoryExists')}</span>
          </Paragraph>
        )}
      </div>

      <div className={styles.field}>
        <Input
          label={t('skillsCategoryName')}
          error={errors.categoryName ? t('skillsErrCategoryName') : undefined}
          value={values.categoryName ?? ''}
          maxLength={50}
          fullWidth
          {...register('categoryName')}
        />
      </div>

      {saveError ? (
        <Paragraph asChild theme="error" size="s" data-testid="skill-category-form-error">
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

SkillCategoryForm.displayName = 'SkillCategoryForm';
