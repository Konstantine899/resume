// ============================================
// ContactRowForm — one-row add/edit modal form (contact-rows-crud R-5)
// ============================================
//
// The row-scoped counterpart of the old document form: ONE texts/formTexts
// row (key + EN + RU). Add mode renders an editable slug key; edit mode keeps
// it read-only (TechnologyForm immutability precedent — enforced again by the
// schema refine against `originalKey`).
//
// E2 §4.5 (server-backed): a save sends the full flat document via the RTK
// Query `updateContactContent` mutation (`PUT /contact`); tag invalidation
// refetches the slice. No localStorage and no local slice write.
//
// The parent (`ContactEditorForm`) owns the Modal and its title/aria (A12).
// A failed mutation keeps the form/modal open with the RFC 7807 message
// (`contact-row-form-error`), logs `x-request-id`, and toasts `contactSaveError`.
//
// contact-row-textarea (issue #289, plan rev.6 §10.1): the long EN/RU
// values render as kit Textarea (rows=3, autoResize, table cap as
// maxLength) — owner directive «long text in modals = Textarea»; the short
// slug key stays a kit Input.

import { ContactContentSchema } from '@/entities/ContactContent';
import type { ContactContent, LocalizedText } from '@/entities/ContactContent';
import { apiSlice, problemToastMessage } from '@/shared/api';
import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { Button } from '@/shared/ui/Button';
import { Form } from '@/shared/ui/Form';
import { Input } from '@/shared/ui/Input';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Textarea } from '@/shared/ui/Textarea';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import { z } from 'zod';
import {
  contactContentViolation,
  contactProblemMessage,
  logContactRequestFailure,
  toContactContentDto,
} from '../../model/lib/contactRequests';
import type { ContactTextTableRow } from '../../model/slices/contactContentSlice';
import { withTableRows } from './lib/withTableRows';
import styles from './ContactRowForm.module.scss';

/** Per-table per-locale cap (SPEC R-1: the open record has ONE cap per table). */
const MAX_CHARS = { texts: 600, formTexts: 120 } as const;

export interface ContactRowFormProps {
  /** Current document — the snapshot the save pipeline mutates. */
  content: ContactContent;
  /** Which table the row belongs to (localized-text tables only — R-1). */
  table: ContactTextTableRow;
  /** All keys of that table — drives the duplicate-key refine. */
  existingKeys: string[];
  /** Existing row → edit mode (key read-only, values prefilled). */
  row?: { key: string; value: LocalizedText };
  /** Edit-mode exit — the parent closes the modal (key-remounts us). */
  onExitEdit?: () => void;
}

type RowFormValues = z.infer<ReturnType<typeof rowFormSchema>>;

const rowFormSchema = (
  table: ContactTextTableRow,
  existingKeys: string[],
  originalKey?: string
) => {
  const max = MAX_CHARS[table];
  return z.object({
    key: z
      .string()
      .trim()
      .min(1, { message: 'adminContactRowKeyInvalid' })
      .max(64, { message: 'adminContactRowKeyInvalid' })
      .regex(/^[a-zA-Z][a-zA-Z0-9_-]*$/, { message: 'adminContactRowKeyInvalid' })
      .refine(
        (value) =>
          originalKey !== undefined ? value === originalKey : !existingKeys.includes(value),
        {
          message: 'adminContactRowKeyExists',
        }
      ),
    en: z
      .string()
      .min(1, { message: 'adminContactRowValueRequired' })
      .max(max, { message: 'adminContactRowValueMax' }),
    ru: z
      .string()
      .min(1, { message: 'adminContactRowValueRequired' })
      .max(max, { message: 'adminContactRowValueMax' }),
  });
};

export const ContactRowForm: React.FC<ContactRowFormProps> = ({
  content,
  table,
  existingKeys,
  row,
  onExitEdit,
}) => {
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(
    () => rowFormSchema(table, existingKeys, row?.key),
    [table, existingKeys, row?.key]
  );

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<RowFormValues>({
    resolver: zodResolver(schema),
    defaultValues: row
      ? { key: row.key, en: row.value.en, ru: row.value.ru }
      : { key: '', en: '', ru: '' },
  });

  // Controlled-on-top-of-register (AdminJobs FieldEditForm parity): RHF's
  // defaultValues alone do not reach the DOM in jsdom — `useWatch` + an
  // explicit `value` keeps display and store in sync everywhere.
  const values = useWatch({ control });

  const max = MAX_CHARS[table];

  /** Full-document PUT → success toast/reset/exit; failure keeps form open. */
  const handleSave = handleSubmit(async (data) => {
    setSaveError(null);
    const keyCollision = row ? data.key !== row.key : existingKeys.includes(data.key);
    if (keyCollision) {
      setSaveError(t('adminContactRowKeyExists'));
      return;
    }
    const value: LocalizedText = { en: data.en, ru: data.ru };
    const next = withTableRows(content, table, { ...content[table], [data.key]: value });
    const validated = ContactContentSchema.safeParse(next);
    if (!validated.success) {
      const violation = contactContentViolation(validated.error);
      setSaveError(violation.options ? t(violation.key, violation.options) : t(violation.key));
      return;
    }
    try {
      await dispatch(
        apiSlice.endpoints.updateContactContent.initiate(toContactContentDto(next))
      ).unwrap();
      addToast({ message: t('contactSaved'), type: 'success' });
      reset(data);
      onExitEdit?.();
    } catch (error) {
      logContactRequestFailure(`${table} row save`, error);
      setSaveError(contactProblemMessage(error, t('contactSaveError')));
      addToast({ message: problemToastMessage(error, t('contactSaveError')), type: 'error' });
    }
  });

  return (
    <Form gap="lg" onSubmit={handleSave}>
      <Input
        label={t('adminContactRowKey')}
        readOnly={row !== undefined}
        maxLength={64}
        fullWidth
        value={values.key ?? ''}
        error={errors.key?.message ? t(errors.key.message) : undefined}
        {...register('key')}
      />
      {/* R-1 (contact-row-textarea): long values are Textareas — the short
          slug key stays an Input (R-2). Same error contract as Input.
          { max } parity with ContactSocialForm — the interpolated {{max}}
          placeholder must never reach the user. */}
      <Textarea
        label={t('adminContactRowEn')}
        rows={3}
        autoResize
        maxLength={max}
        fullWidth
        value={values.en ?? ''}
        error={errors.en?.message ? t(errors.en.message, { max }) : undefined}
        {...register('en')}
      />
      <Textarea
        label={t('adminContactRowRu')}
        rows={3}
        autoResize
        maxLength={max}
        fullWidth
        value={values.ru ?? ''}
        error={errors.ru?.message ? t(errors.ru.message, { max }) : undefined}
        {...register('ru')}
      />
      {saveError ? (
        <Paragraph asChild theme="error" size="s" data-testid="contact-row-form-error">
          <span role="alert">{saveError}</span>
        </Paragraph>
      ) : null}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={!isDirty}>
          {t('contactSave')}
        </Button>
        <Button type="button" variant="outline" onClick={() => onExitEdit?.()}>
          {t('contactCancel')}
        </Button>
      </div>
    </Form>
  );
};
