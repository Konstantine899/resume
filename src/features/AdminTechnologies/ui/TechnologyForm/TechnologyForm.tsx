// ============================================
// TechnologyForm — create/edit a catalog record (technologies-crud WU-3)
// + tech-icon-upload (issue #261, WU-1/WU-2)
// ============================================
//
// Gold standard: features/AdminSkills/ui/TechnologyForm (RHF + zodResolver,
// Toast feedback, exit-edit on success). The page OWNS the modal (A12) —
// this form has NO h2/intro: the modal header is the dialog's accessible
// name (aria-dialog-name).
//
// E2 §4.1 (server-backed writer):
// - Writes go through the RTK Query `upsertTechnology` mutation with a DTO
//   built by the entity adapter (`toTechnologyUpsertDto`); the server
//   derives `name` from `key`, so the name field is gone from the form and
//   write body. A failed mutation keeps the form open, surfaces the RFC 7807
//   problem message and logs `x-request-id`.
//
// tech-icon-upload A1: the iconUrl URL Input is GONE — the icon only comes
// from the kit FileUpload. onFileSelect keeps the pending
// `FileUploadSelection` in component state and marks the RHF field dirty
// with the file NAME as a provisional marker (`setValue('iconUrl', name,
// {shouldDirty: true})` — Save enables); the REAL media key is resolved in
// the async `handleSave` against the shared backend upload seam. A failed
// upload toasts and keeps the form open; edit with no new file KEEPS the
// stored url (keep-current); create requires a file.
//
// Orphan cleanup (2026-10-22): the file is uploaded INSIDE handleSave, so a
// FAILED mutation removes the just-uploaded file best-effort
// (`removeMedia`/`removeUploadedImage`); the pending selection stays in
// state, so a retry re-uploads it. A same-name overwrite is kept — the
// stored record still points at that path.
//
// D7 (key immutability in edit): the key Input is DISABLED and the edit
// schema re-checks `value === originalKey` — the update is always keyed
// by the record's ORIGINAL key, never by the form's `key` field.
//
// invertInDark is a kit Select (two options да/нет): RHF stores the
// boolean, the Select speaks 'true'/'false' strings (kit A6 pattern).

import { zodResolver } from '@hookform/resolvers/zod';
import { apiSlice, problemToastMessage } from '@/shared/api';
import { useToast } from '@/shared/lib/contexts/ToastContext';
import { ensureRootWithinGesture, removeUploadedImage } from '@/shared/lib/imageDir';
import { isMediaKey, mediaUrl } from '@/shared/lib/media';
import { removeMedia, uploadImage } from '@/shared/lib/imageUpload';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { Button } from '@/shared/ui/Button';
import { FileUpload, type FileUploadSelection } from '@/shared/ui/FileUpload';
import { Form } from '@/shared/ui/Form';
import { Input } from '@/shared/ui/Input';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Select } from '@/shared/ui/Select';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useCallback, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import {
  isTechnologyUrl,
  selectAllTechnologies,
  toTechnologyUpsertDto,
  type Technology,
} from '@/entities/Technology';
import type { SelectOption } from '@/shared/ui/Select';
import {
  logTechnologyRequestFailure,
  technologyProblemMessage,
} from '../../model/lib/technologyRequests';
import {
  emptyTechnologyFormValues,
  makeTechnologyFormSchema,
  toTechnologyFormValues,
} from './lib/technologyFormSchema';
import type { TechnologyFormValues } from './lib/technologyFormSchema';
import styles from './TechnologyForm.module.scss';

/** SVG byte cap for the icon upload (~50 KB — Skills rev.2 parity). */
const ICON_MAX_BYTES = 50_000;

export interface TechnologyFormProps {
  className?: string;
  'data-testid'?: string;
  /** The record being edit-mode'd — absent/undefined = create mode. */
  technology?: Technology | null;
  /** The page closes its modal on success (A7) / Cancel (A8). */
  onExitEdit?: () => void;
}

export const TechnologyForm: React.FC<TechnologyFormProps> = ({
  className = '',
  'data-testid': testId = 'technology-form',
  technology,
  onExitEdit,
}) => {
  const catalog = useSelector(selectAllTechnologies);
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();
  // E2 §4.1: RFC 7807 failure surfaced at form level (the backend has no
  // field-level problem map — see technologyRequests.ts).
  const [saveError, setSaveError] = useState<string | null>(null);

  const mode = technology ? 'edit' : 'create';
  // Uniqueness is checked against the CURRENT catalog minus nothing:
  // create cannot reuse any key; edit re-validates the original (D7).
  const existingKeys = useMemo(() => catalog.map((tech) => tech.key), [catalog]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TechnologyFormValues, unknown, TechnologyFormValues>({
    resolver: zodResolver(makeTechnologyFormSchema(existingKeys, mode, technology?.key)),
    defaultValues: technology ? toTechnologyFormValues(technology) : emptyTechnologyFormValues(),
  });

  // Kit controls are React-controlled — feed `value` from useWatch()
  // (the ProjectForm pattern; watch() is React Compiler-incompatible).
  const values = useWatch({ control });

  // A1: the picked file waits here until Save — `handleSave` uploads it and
  // stores the returned media key.
  const [pendingFile, setPendingFile] = useState<FileUploadSelection | null>(null);

  const handleFileSelect = useCallback(
    (selection: FileUploadSelection) => {
      setPendingFile(selection);
      // Provisional marker (the file name) — only marks the form dirty so
      // Save enables; the real media key is resolved in handleSave.
      setValue('iconUrl', selection.name, { shouldDirty: true });
    },
    [setValue]
  );

  const invertOptions: SelectOption[] = [
    { value: 'false', label: t('adminTechInvertNo') },
    { value: 'true', label: t('adminTechInvertYes') },
  ];

  // E2 §4.1 order: upload → mutation → toast → exit. A failed upload keeps
  // the form open (nothing persists); a failed mutation keeps the form open
  // with an RFC 7807 message and cleans up the file uploaded for THIS attempt.
  const handleSave = handleSubmit(async (data) => {
    setSaveError(null);
    let url = data.iconUrl;
    if (pendingFile) {
      const uploadOutcome = await uploadImage(
        { blob: pendingFile.blob, name: pendingFile.name },
        'icon'
      );
      if (!uploadOutcome.ok) {
        addToast({ message: t('adminTechIconUploadSaveError'), type: 'error' });
        return; // form keeps the values for a retry
      }
      url = uploadOutcome.file.key;
    } else if (technology) {
      // Keep-current: the provisional marker (or any form value) must not
      // overwrite the stored url when no NEW file was picked.
      url = technology.url;
    }

    // Orphan cleanup: the file above was JUST uploaded — a failed mutation
    // must not leave it unreferenced on disk. Same-name overwrite is kept
    // (the stored record still points at that path); cleanup is best-effort
    // (never throws, never masks the error surface below).
    const cleanupWrittenFile = async (): Promise<void> => {
      if (pendingFile && url !== technology?.url) {
        await (isMediaKey(url) ? removeMedia(url) : removeUploadedImage(url));
      }
    };

    // D7: keyed by the ORIGINAL record key — the form's key field is inert.
    const record: Technology = {
      key: technology ? technology.key : data.key,
      url,
      invertInDark: data.invertInDark,
    };

    try {
      await dispatch(
        apiSlice.endpoints.upsertTechnology.initiate(toTechnologyUpsertDto(record))
      ).unwrap();
      addToast({ message: t('adminTechSaved'), type: 'success' });
      onExitEdit?.();
    } catch (error) {
      await cleanupWrittenFile();
      logTechnologyRequestFailure('technology save', error);
      setSaveError(technologyProblemMessage(error, t('adminTechSaveError')));
      addToast({ message: problemToastMessage(error, t('adminTechSaveError')), type: 'error' });
    }
  });

  const handleCancel = () => {
    if (onExitEdit) onExitEdit();
  };

  // WU-2 / A2: edit-mode preview of the CURRENT stored icon — the
  // FileUpload preview shows only the just-picked file. Guarded by
  // `isTechnologyUrl` so an unsafe stored value never reaches an <img>.
  const currentIconUrl = technology ? technology.url : undefined;
  const previewSrc =
    currentIconUrl !== undefined && isTechnologyUrl(currentIconUrl)
      ? mediaUrl(currentIconUrl)
      : undefined;

  // Messages ARE i18n keys (see technologyFormSchema.ts) — t() echoes
  // unknown strings, so this mapping is total. RHF types `message` as
  // optional; every refine here sets one, the fallback is defensive.
  const keyError = errors.key ? t(errors.key.message ?? 'adminTechKeyInvalid') : undefined;
  const iconError = errors.iconUrl
    ? t(errors.iconUrl.message ?? 'adminTechIconRequired')
    : undefined;

  return (
    <Form
      className={classNames(styles.form, className)}
      data-testid={testId}
      gap="lg"
      onSubmit={handleSave}
    >
      <div className={styles.field}>
        <Input
          label={t('adminTechKeyLabel')}
          error={keyError}
          value={values.key ?? ''}
          disabled={mode === 'edit'}
          fullWidth
          {...register('key')}
        />
      </div>

      <div className={styles.field}>
        {previewSrc && (
          <div className={styles.iconPreviewRow}>
            <img className={styles.iconPreview} src={previewSrc} alt="" />
            <Paragraph asChild theme="muted" size="s">
              <span>{t('adminTechIconCurrent')}</span>
            </Paragraph>
          </div>
        )}
        <FileUpload
          label={t('adminTechIconUploadLabel')}
          texts={{
            button: t('adminTechIconUploadButton'),
            hint: t('adminTechIconUploadHint'),
            notImage: t('adminTechIconUploadNotImage'),
            tooLarge: t('adminTechIconUploadTooLarge'),
            undecodable: t('adminTechIconUploadUndecodable'),
            selected: t('adminTechIconUploadSelected'),
          }}
          onBeforeSelect={() => ensureRootWithinGesture()}
          onFileSelect={handleFileSelect}
          maxBlobBytes={ICON_MAX_BYTES}
        />
        {iconError && (
          <Paragraph asChild theme="error" size="s">
            <span role="alert">{iconError}</span>
          </Paragraph>
        )}
      </div>

      <div className={styles.field}>
        <Select
          label={t('adminTechInvertLabel')}
          options={invertOptions}
          value={String(values.invertInDark ?? false)}
          onChange={(next) => setValue('invertInDark', next === 'true', { shouldDirty: true })}
          fullWidth
        />
      </div>

      {saveError ? (
        <Paragraph asChild theme="error" size="s" data-testid="technology-form-error">
          <span role="alert">{saveError}</span>
        </Paragraph>
      ) : null}

      <div className={styles.actions}>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={!isDirty}>
          {t('adminTechSave')}
        </Button>
        <Button type="button" variant="outline" onClick={handleCancel}>
          {t('adminTechCancel')}
        </Button>
      </div>
    </Form>
  );
};

TechnologyForm.displayName = 'TechnologyForm';
