// ============================================
// Admin area — legacy content import page (E12)
// ============================================
//
// Child route `/admin/import` rendered through AdminLayout's <Outlet/>.
// Flow: paste/select a JSON dump, run a local JSON.parse sanity check, call
// `POST /content/import` with `dryRun: true` to inspect the report, then
// optionally apply the exactly-same dump with `dryRun: false`. Any edit of the
// dump resets the report so apply can never send a payload that was not the
// one reviewed by the dry run.
import React, { useEffect, useId, useRef, useState } from 'react';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { useDispatch } from 'react-redux';

import {
  apiSlice,
  extractProblemDetails,
  formatProblemDetails,
  problemToastMessage,
  type ImportEntityCounts,
  type ImportIssue,
  type ImportResult,
} from '@/shared/api';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { Button } from '@/shared/ui/Button';
import { Heading } from '@/shared/ui/Heading';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Textarea } from '@/shared/ui/Textarea';

import styles from './AdminImportPage.module.scss';

type EntityKey = keyof ImportEntityCounts;

type DryRunState = {
  result: ImportResult;
  dump: unknown;
  dumpText: string;
};

const MAX_DIFF_LINES = 50;

const readFileText = (file: File): Promise<string> => {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('File read failed'));
    reader.readAsText(file);
  });
};

const importErrorMessage = (error: unknown, fallback: string): string => {
  const problem = extractProblemDetails(error);
  return problemToastMessage(error, formatProblemDetails(problem, fallback));
};

export const AdminImportPage: React.FC = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const fileInputId = useId();

  const [dumpText, setDumpText] = useState('');
  const [parseError, setParseError] = useState(false);
  const [fileReadError, setFileReadError] = useState(false);
  const [dryRun, setDryRun] = useState<DryRunState | null>(null);
  const [dryRunning, setDryRunning] = useState(false);
  const [dryRunError, setDryRunError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [fileReading, setFileReading] = useState(false);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const fileReadTokenRef = useRef(0);
  const contentTokenRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      fileReadTokenRef.current += 1;
    };
  }, []);

  const resetReport = () => {
    setDryRun(null);
    setDryRunError(null);
    setApplyError(null);
    setApplied(false);
  };

  const handleTextChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (busyRef.current) return;
    fileReadTokenRef.current += 1;
    contentTokenRef.current += 1;
    setDumpText(event.target.value);
    setParseError(false);
    setFileReadError(false);
    resetReport();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (busyRef.current) return;
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Allow selecting the same file again after editing/fixing it locally.
    input.value = '';
    if (!file) return;

    const token = ++fileReadTokenRef.current;
    contentTokenRef.current += 1;
    setParseError(false);
    setFileReadError(false);
    resetReport();
    busyRef.current = true;
    setFileReading(true);

    void readFileText(file)
      .then((text) => {
        if (!mountedRef.current || token !== fileReadTokenRef.current) return;
        setDumpText(text);
        resetReport();
      })
      .catch(() => {
        if (!mountedRef.current || token !== fileReadTokenRef.current) return;
        setFileReadError(true);
      })
      .finally(() => {
        if (mountedRef.current && token !== fileReadTokenRef.current) return;
        busyRef.current = false;
        if (mountedRef.current) setFileReading(false);
      });
  };

  const handleDryRun = () => {
    if (busyRef.current) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(dumpText);
    } catch {
      setParseError(true);
      resetReport();
      return;
    }

    const submittedText = dumpText;
    const contentToken = contentTokenRef.current;
    setParseError(false);
    resetReport();
    busyRef.current = true;
    setDryRunning(true);

    void dispatch(apiSlice.endpoints.importContent.initiate({ dump: parsed, dryRun: true }))
      .unwrap()
      .then((result: ImportResult) => {
        if (!mountedRef.current || contentTokenRef.current !== contentToken) return;
        setDryRun({ result, dump: parsed, dumpText: submittedText });
      })
      .catch((error: unknown) => {
        if (!mountedRef.current || contentTokenRef.current !== contentToken) return;
        setDryRunError(importErrorMessage(error, t('adminImportDryRunError')));
      })
      .finally(() => {
        busyRef.current = false;
        if (mountedRef.current) setDryRunning(false);
      });
  };

  const report = dryRun?.result ?? null;
  const reportHasIssues = report
    ? report.errors.length > 0 || report.validationErrors.length > 0
    : false;
  const snapshotMatches = dryRun !== null && dryRun.dumpText === dumpText;
  const busy = dryRunning || applying || fileReading;
  const canApply =
    dryRun !== null &&
    snapshotMatches &&
    dryRun.result.dryRun &&
    dryRun.result.willWrite &&
    !reportHasIssues &&
    !applied &&
    !busy;

  const handleApply = () => {
    if (!canApply || dryRun === null || busyRef.current) return;
    const { dump, dumpText: submittedText } = dryRun;
    const contentToken = contentTokenRef.current;
    busyRef.current = true;
    setApplying(true);
    setApplyError(null);

    void dispatch(apiSlice.endpoints.importContent.initiate({ dump, dryRun: false }))
      .unwrap()
      .then((result: ImportResult) => {
        if (!mountedRef.current || contentTokenRef.current !== contentToken) return;
        setDryRun({ result, dump, dumpText: submittedText });
        setApplied(Boolean(result?.applied));
      })
      .catch((error: unknown) => {
        if (!mountedRef.current || contentTokenRef.current !== contentToken) return;
        setApplied(false);
        setApplyError(importErrorMessage(error, t('adminImportApplyError')));
      })
      .finally(() => {
        busyRef.current = false;
        if (mountedRef.current) setApplying(false);
      });
  };

  const entities: Array<{ key: EntityKey; label: string }> = [
    { key: 'about', label: t('adminImportEntityAbout') },
    { key: 'contact', label: t('adminImportEntityContact') },
    { key: 'projects', label: t('adminImportEntityProjects') },
    { key: 'skillCategories', label: t('adminImportEntitySkillCategories') },
    { key: 'jobs', label: t('adminImportEntityJobs') },
    { key: 'technologies', label: t('adminImportEntityTechnologies') },
  ];

  const renderIssues = (title: string, issues: ImportIssue[], testId: string) => {
    if (issues.length === 0) return null;
    return (
      <div className={styles.section} data-testid={testId}>
        <Heading level={3}>{title}</Heading>
        <ul className={styles.issueList}>
          {issues.map((issue, index) => (
            <li key={`${issue.path}-${index}`} className={styles.issue}>
              {issue.path ? `${issue.path}: ${issue.message}` : issue.message}
            </li>
          ))}
        </ul>
      </div>
    );
  };

  const reportStatus = (result: ImportResult): string => {
    if (result.applied) return t('adminImportApplied');
    if (reportHasIssues) return t('adminImportDryRunBlocked');
    if (result.willWrite) return t('adminImportDryRunWillWrite');
    return t('adminImportDryRunNoChanges');
  };

  const diff = report?.diff ?? [];
  const shownDiff = diff.slice(0, MAX_DIFF_LINES);

  return (
    <div className={styles.page} data-testid="admin-import-page">
      <Heading level={1}>{t('adminImportTitle')}</Heading>
      <Paragraph theme="muted">{t('adminImportHint')}</Paragraph>

      <div className={styles.form}>
        <div className={styles.fileField}>
          <label htmlFor={fileInputId} className={styles.fileLabel}>
            {t('adminImportFileLabel')}
          </label>
          <input
            id={fileInputId}
            type="file"
            accept=".json,application/json"
            className={styles.fileInput}
            onChange={handleFileChange}
            disabled={busy}
            data-testid="admin-import-file"
          />
        </div>

        <Textarea
          label={t('adminImportTextareaLabel')}
          placeholder={t('adminImportTextareaPlaceholder')}
          value={dumpText}
          onChange={handleTextChange}
          rows={12}
          fullWidth
          disabled={busy}
          data-testid="admin-import-textarea"
        />

        {parseError ? (
          <Paragraph theme="error" role="alert" data-testid="admin-import-parse-error">
            {t('adminImportInvalidJson')}
          </Paragraph>
        ) : null}

        {fileReadError ? (
          <Paragraph theme="error" role="alert" data-testid="admin-import-file-error">
            {t('adminImportFileReadError')}
          </Paragraph>
        ) : null}

        <div className={styles.actions}>
          <Button
            type="button"
            onClick={handleDryRun}
            loading={dryRunning}
            disabled={busy}
            data-testid="admin-import-dry-run"
          >
            {t('adminImportDryRun')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleApply}
            loading={applying}
            disabled={!canApply || busy}
            data-testid="admin-import-apply"
          >
            {t('adminImportApply')}
          </Button>
        </div>
      </div>

      {dryRunning ? (
        <Paragraph role="status" data-testid="admin-import-dry-run-loading">
          {t('adminImportDryRunLoading')}
        </Paragraph>
      ) : null}

      {applying ? (
        <Paragraph role="status" data-testid="admin-import-apply-loading">
          {t('adminImportApplyLoading')}
        </Paragraph>
      ) : null}

      {dryRunError ? (
        <Paragraph theme="error" role="alert" data-testid="admin-import-dry-run-error">
          {dryRunError}
        </Paragraph>
      ) : null}

      {applyError ? (
        <Paragraph theme="error" role="alert" data-testid="admin-import-apply-error">
          {applyError}
        </Paragraph>
      ) : null}

      {applied ? (
        <Paragraph theme="success" role="status" data-testid="admin-import-applied">
          {t('adminImportApplied')}
        </Paragraph>
      ) : null}

      {report ? (
        <section className={styles.report} data-testid="admin-import-report">
          <Heading level={2}>{t('adminImportReportTitle')}</Heading>
          <Paragraph data-testid="admin-import-report-status">{reportStatus(report)}</Paragraph>

          <div className={styles.summary}>
            <Paragraph data-testid="admin-import-summary-new">
              {t('adminImportSummaryNew', { count: report.new })}
            </Paragraph>
            <Paragraph data-testid="admin-import-summary-updated">
              {t('adminImportSummaryUpdated', { count: report.updated })}
            </Paragraph>
            <Paragraph data-testid="admin-import-summary-errors">
              {t('adminImportSummaryErrors', { count: report.errorCount })}
            </Paragraph>
          </div>

          <table className={styles.table} data-testid="admin-import-counts">
            <thead>
              <tr>
                <th scope="col">{t('adminImportTableEntity')}</th>
                <th scope="col">{t('adminImportTableTotal')}</th>
                <th scope="col">{t('adminImportTableNew')}</th>
                <th scope="col">{t('adminImportTableUpdated')}</th>
              </tr>
            </thead>
            <tbody>
              {entities.map(({ key, label }) => (
                <tr key={key} data-testid={`admin-import-count-${key}`}>
                  <th scope="row">{label}</th>
                  <td>{report.counts[key]}</td>
                  <td>{report.newCounts[key]}</td>
                  <td>{report.updatedCounts[key]}</td>
                </tr>
              ))}
              <tr data-testid="admin-import-count-total">
                <th scope="row">{t('adminImportEntityTotal')}</th>
                <td>{report.counts.total}</td>
                <td>{report.newCounts.total}</td>
                <td>{report.updatedCounts.total}</td>
              </tr>
            </tbody>
          </table>

          {renderIssues(t('adminImportErrorsTitle'), report.errors, 'admin-import-errors')}
          {renderIssues(
            t('adminImportValidationErrorsTitle'),
            report.validationErrors,
            'admin-import-validation-errors'
          )}

          <div className={styles.section} data-testid="admin-import-diff-section">
            <Heading level={3}>{t('adminImportDiffTitle')}</Heading>
            {diff.length === 0 ? (
              <Paragraph data-testid="admin-import-diff-empty">
                {t('adminImportDiffEmpty')}
              </Paragraph>
            ) : (
              <>
                <ul className={styles.diffList} data-testid="admin-import-diff">
                  {shownDiff.map((line, index) => (
                    <li key={`${index}-${line}`} className={styles.diffLine}>
                      {line}
                    </li>
                  ))}
                </ul>
                {diff.length > MAX_DIFF_LINES ? (
                  <Paragraph theme="muted" data-testid="admin-import-diff-counter">
                    {t('adminImportDiffCounter', {
                      shown: shownDiff.length,
                      total: diff.length,
                    })}
                  </Paragraph>
                ) : null}
              </>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
};

AdminImportPage.displayName = 'AdminImportPage';
