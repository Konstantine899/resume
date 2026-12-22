// ============================================
// Admin area — Site settings page (E6 resume URL)
// ============================================
//
// Child route `/admin/settings` rendered through AdminLayout's <Outlet/>.
// Page-level form (AdminContactMessagesPage precedent): loads the admin
// `GET /site/settings`, validates the resume URL locally, then dispatches the
// strict `PUT /site/settings` body (`{ resumeUrl: string | null }`). Own
// module so react-refresh/only-export-components keeps the route table, the
// layout shell and page components separate.
import React, { useEffect, useRef, useState } from 'react';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { useDispatch } from 'react-redux';

import { apiSlice, type SiteSettingsDto } from '@/shared/api';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { Button } from '@/shared/ui/Button';
import { Heading } from '@/shared/ui/Heading';
import { Input } from '@/shared/ui/Input';
import { Paragraph } from '@/shared/ui/Paragraph';

type ResumeUrlValidation = { value: string | null } | { invalid: true };

/**
 * Empty/whitespace clears the link (`null`); anything else must parse as an
 * absolute HTTPS URL with a hostname. Relative paths, `http:` and arbitrary
 * strings are rejected before the PUT is dispatched.
 */
const HTTPS_PREFIX = /^https:\/\//i;

/**
 * Empty/whitespace clears the link (`null`); anything else must start with
 * `https://` and parse as an absolute HTTPS URL with a hostname. Relative
 * paths, `http:`, `javascript:`, `https:example.com` (no `//`) and arbitrary
 * strings are rejected before the PUT is dispatched. Returns the trimmed value.
 */
const validateResumeUrl = (raw: string): ResumeUrlValidation => {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  if (!HTTPS_PREFIX.test(trimmed)) return { invalid: true };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return { invalid: true };
    return { value: trimmed };
  } catch {
    return { invalid: true };
  }
};

export const AdminSettings: React.FC = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();

  const [resumeUrl, setResumeUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fieldError, setFieldError] = useState(false);
  // Bumped by "retry": the effect re-runs without synchronous setState in its body.
  const [reloadToken, setReloadToken] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    // `subscribe: false`: the admin editor only needs the initial snapshot; an
    // active admin subscription would trigger a redundant GET after our PUT.
    const request = dispatch(
      apiSlice.endpoints.getSiteSettings.initiate(undefined, { subscribe: false })
    );

    void request
      .unwrap()
      .then((data: SiteSettingsDto) => {
        if (cancelled || !mountedRef.current) return;
        setResumeUrl(data?.resumeUrl ?? '');
        setLoadError(false);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled || !mountedRef.current) return;
        setLoadError(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
      request.abort();
    };
  }, [dispatch, reloadToken]);

  const retryLoad = () => {
    setLoadError(false);
    setLoading(true);
    setSaved(false);
    setSaveError(false);
    setFieldError(false);
    setReloadToken((token) => token + 1);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setResumeUrl(event.target.value);
    setFieldError(false);
    setSaved(false);
    setSaveError(false);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || saving || loadError) return;

    const result = validateResumeUrl(resumeUrl);
    if ('invalid' in result) {
      setFieldError(true);
      setSaved(false);
      setSaveError(false);
      return;
    }

    setFieldError(false);
    setSaved(false);
    setSaveError(false);
    setSaving(true);

    void dispatch(apiSlice.endpoints.updateSiteSettings.initiate({ resumeUrl: result.value }))
      .unwrap()
      .then((data: SiteSettingsDto | null | undefined) => {
        if (!mountedRef.current) return;
        // An explicit `{ resumeUrl: null }` clears the field; only a response
        // without the property (missing/empty body) falls back to the value we
        // just submitted.
        const hasResumeUrl = data !== null && data !== undefined && 'resumeUrl' in data;
        setResumeUrl(hasResumeUrl ? (data.resumeUrl ?? '') : (result.value ?? ''));
        setSaved(true);
        setSaving(false);
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setSaveError(true);
        setSaving(false);
      });
  };

  const busy = loading || saving || loadError;

  return (
    <div data-testid="admin-settings">
      <Heading level={1}>{t('adminSettings')}</Heading>

      {loading ? (
        <Paragraph data-testid="admin-settings-loading">{t('adminSettingsLoading')}</Paragraph>
      ) : null}

      {loadError ? (
        <div>
          <Paragraph theme="error" role="alert" data-testid="admin-settings-load-error">
            {t('adminSettingsLoadError')}
          </Paragraph>
          <Button
            type="button"
            variant="ghost"
            onClick={retryLoad}
            data-testid="admin-settings-retry"
          >
            {t('adminSettingsRetry')}
          </Button>
        </div>
      ) : null}

      {saved ? (
        <Paragraph theme="success" role="status" data-testid="admin-settings-saved">
          {t('adminSettingsSaved')}
        </Paragraph>
      ) : null}

      {saveError ? (
        <Paragraph theme="error" role="alert" data-testid="admin-settings-save-error">
          {t('adminSettingsSaveError')}
        </Paragraph>
      ) : null}

      <form onSubmit={handleSubmit} noValidate data-testid="admin-settings-form">
        <Input
          label={t('adminSettingsResumeLabel')}
          helperText={t('adminSettingsResumeHint')}
          type="url"
          inputMode="url"
          autoComplete="url"
          value={resumeUrl}
          onChange={handleChange}
          error={fieldError ? t('adminSettingsResumeInvalid') : undefined}
          fullWidth
          disabled={busy}
        />
        <Button type="submit" loading={saving} disabled={busy} data-testid="admin-settings-submit">
          {t('adminSettingsSave')}
        </Button>
      </form>
    </div>
  );
};

AdminSettings.displayName = 'AdminSettings';
