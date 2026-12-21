// ============================================
// ContactSocialForm — one social-row add/edit modal form (contact-social-crud R-4)
// ============================================
//
// The socials counterpart of ContactRowForm: ONE row (key + name + href).
// Add mode renders an editable slug key; edit mode keeps it read-only
// (TechnologyForm immutability precedent). All THREE fields are kit
// Inputs — they are short scalars; the Textarea convention (plan rev.6
// §10.1) applies only to long text.
//
// Validation is single-sourced with the entity contract (S9) + E2 §4.5:
// the caps come from SOCIAL_NAME_MAX/SOCIAL_HREF_MAX and the href rule from
// the shared `isSafeHref` (http(s), mailto, tel only) — the form only attaches
// the i18n error keys.
//
// E2 §4.5 (server-backed): a save sends the full flat document via the RTK
// Query `updateContactContent` mutation (`PUT /contact`); tag invalidation
// refetches the slice. No localStorage and no local slice write.
//
// The parent (`ContactEditorForm`) owns the Modal and its title/aria.
// A failed mutation keeps the form/modal open with the RFC 7807 message
// (`contact-social-form-error`), logs `x-request-id`, and toasts
// `contactSaveError`.

import type { ContactContent, ContactSocialLink } from '@/entities/ContactContent';
import { ContactContentSchema, SOCIAL_HREF_MAX, SOCIAL_NAME_MAX } from '@/entities/ContactContent';
import { apiSlice, problemToastMessage } from '@/shared/api';
import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { isSafeHref } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/Button';
import { Form } from '@/shared/ui/Form';
import { Input } from '@/shared/ui/Input';
import { Paragraph } from '@/shared/ui/Paragraph';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type SubmitHandler } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import { z } from 'zod';
import {
  contactContentViolation,
  contactProblemMessage,
  logContactRequestFailure,
  toContactContentDto,
} from '../../model/lib/contactRequests';
import { withTableRows } from '../ContactRowForm/lib/withTableRows';
import styles from './ContactSocialForm.module.scss';

export interface ContactSocialFormProps {
  /** Current document — the snapshot the save pipeline mutates. */
  content: ContactContent;
  /** All keys of the socials table — drives the duplicate-key refine. */
  existingKeys: string[];
  /** Existing row → edit mode (key read-only, values prefilled). */
  row?: { key: string; value: ContactSocialLink };
  /** Modal exit — the parent closes it (key-remounts us). */
  onExitEdit?: () => void;
}

type SocialFormValues = z.infer<ReturnType<typeof socialFormSchema>>;

const socialFormSchema = (existingKeys: string[], originalKey?: string) =>
  z.object({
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
    name: z
      .string()
      .trim()
      .min(1, { message: 'adminContactSocialNameRequired' })
      .max(SOCIAL_NAME_MAX, { message: 'adminContactSocialNameMax' }),
    href: z
      .string()
      .trim()
      .min(1, { message: 'adminContactSocialUrlRequired' })
      .max(SOCIAL_HREF_MAX, { message: 'adminContactSocialUrlInvalid' })
      .refine(isSafeHref, { message: 'adminContactSocialUrlInvalid' }),
  });

export const ContactSocialForm: React.FC<ContactSocialFormProps> = ({
  content,
  existingKeys,
  row,
  onExitEdit,
}) => {
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(() => socialFormSchema(existingKeys, row?.key), [existingKeys, row?.key]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<SocialFormValues>({
    resolver: zodResolver(schema),
    defaultValues: row
      ? { key: row.key, name: row.value.name, href: row.value.href }
      : { key: '', name: '', href: '' },
  });
  const values = useWatch({ control });

  /** Full-document PUT → success toast/reset/exit; failure keeps form open. */
  const handleSave: SubmitHandler<SocialFormValues> = async (data) => {
    setSaveError(null);
    const keyCollision = row ? data.key !== row.key : existingKeys.includes(data.key);
    if (keyCollision) {
      setSaveError(t('adminContactRowKeyExists'));
      return;
    }
    const value: ContactSocialLink = { name: data.name, href: data.href };
    const next = withTableRows(content, 'socials', {
      ...content.socialLinks,
      [data.key]: value,
    });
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
      logContactRequestFailure('social row save', error);
      setSaveError(contactProblemMessage(error, t('contactSaveError')));
      addToast({ message: problemToastMessage(error, t('contactSaveError')), type: 'error' });
    }
  };

  return (
    <Form onSubmit={handleSubmit(handleSave)} gap="lg" noValidate>
      <Input
        label={t('adminContactRowKey')}
        placeholder="github"
        error={errors.key?.message ? t(errors.key.message) : undefined}
        fullWidth
        required
        maxLength={64}
        readOnly={row !== undefined}
        value={values.key ?? ''}
        {...register('key')}
      />
      <Input
        label={t('adminContactSocialName')}
        placeholder="GitHub"
        error={errors.name?.message ? t(errors.name.message, { max: SOCIAL_NAME_MAX }) : undefined}
        fullWidth
        required
        maxLength={SOCIAL_NAME_MAX}
        value={values.name ?? ''}
        {...register('name')}
      />
      <Input
        label={t('adminContactSocialUrl')}
        placeholder="https://github.com/username"
        error={errors.href?.message ? t(errors.href.message) : undefined}
        fullWidth
        required
        maxLength={SOCIAL_HREF_MAX}
        value={values.href ?? ''}
        {...register('href')}
      />
      {saveError ? (
        <Paragraph asChild theme="error" size="s" data-testid="contact-social-form-error">
          <span role="alert">{saveError}</span>
        </Paragraph>
      ) : null}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={!isDirty}>
          {t('contactSave')}
        </Button>
        <Button type="button" variant="ghost" onClick={onExitEdit}>
          {t('contactCancel')}
        </Button>
      </div>
    </Form>
  );
};
