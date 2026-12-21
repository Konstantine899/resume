// ============================================
// ContactEditorForm — admin edit surface for the Contact section
// ============================================
//
// contact-rows-crud (plan rev.5 §10, Трек D): the whole-document form is
// gone — texts/formTexts are per-row CRUD tables inside COLLAPSIBLE Cards
// (owner directive 2026-10-18, AdminSkills/AdminJobs parity):
// - all three Cards are collapsed by default (Skills A15/A17 geometry);
// - table cells hold plain strings — NO inputs inside rows (R-4);
// - every row carries Pencil/Trash2 in a nowrap `.cellActions` cell;
// - the Card header holds «Add row» (reset-to-seed was retired with E2 §4.5);
// - row add/edit happens in a kit Modal around <ContactRowForm/> (R-5);
// - delete is a kit Modal confirm with Cancel-focus (R-6);
// - the email keeps its own inline Save (D6).
//
// E2 §4.5 (server-backed): every granular save sends the full flat document
// through the RTK Query `updateContactContent` mutation (`PUT /contact`) and
// relies on tag invalidation/refetch — no localStorage, no local slice write,
// no production seed. A null/empty server document starts as an empty form
// (`email: ''`, empty tables/socials).
//
// Invariants kept from the stage-1 form:
// - ALL copy is i18n key lookups, never literals.
// - A failed mutation keeps the form/modal open with an RFC 7807 message
//   (`contact-editor-form-error`), logs `x-request-id` and toasts the error.

import {
  ContactContentSchema,
  type ContactContent,
  type ContactSocialLink,
  type LocalizedText,
} from '@/entities/ContactContent';
import { apiSlice, problemToastMessage } from '@/shared/api';
import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { useConfirmAction } from '@/shared/lib/hooks/useConfirmAction';
import { classNames } from '@/shared/lib/utils/classNames';
import { Badge } from '@/shared/ui/Badge';
import { Button, IconButton } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Heading } from '@/shared/ui/Heading';
import { Icon } from '@/shared/ui/Icon';
import { Input } from '@/shared/ui/Input';
import { Link } from '@/shared/ui/Link';
import { Modal } from '@/shared/ui/Modal';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Skeleton } from '@/shared/ui/Skeleton';
import { Table } from '@/shared/ui/Table';
import { Tooltip } from '@/shared/ui/Tooltip';
import { Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { z } from 'zod';
import {
  contactContentViolation,
  contactProblemMessage,
  createEmptyContactContent,
  logContactRequestFailure,
  toContactContentDto,
} from '../../model/lib/contactRequests';
import {
  contactTableField,
  type ContactTableRow,
  type ContactTextTableRow,
} from '../../model/slices/contactContentSlice';
import { ContactRowForm } from '../ContactRowForm/ContactRowForm';
import { ContactSocialForm } from '../ContactSocialForm/ContactSocialForm';
import { withTableRows } from '../ContactRowForm/lib/withTableRows';
import styles from './ContactEditorForm.module.scss';

/** The three collapsible groups of the editor. */
type GroupId = ContactTableRow | 'socials';

/** One rendered table row: the object key and its bilingual value. */
interface TableRow {
  key: string;
  value: LocalizedText;
}

/** The email must stay a syntactically valid address (schema parity). */
const emailSchema = z.string().trim().pipe(z.email());

/** Row deletion without the TS2790 `delete` restriction (slice parity). */
const omitKey = (
  rows: Record<string, LocalizedText> | Record<string, ContactSocialLink>,
  key: string
) => {
  const copy = { ...rows };
  Reflect.deleteProperty(copy, key);
  return copy;
};

/**
 * E2 §4.5 load gate — the page owns the query, the form renders its status.
 * `fulfilled` means "a successful load happened" (a `null` document is a
 * valid empty load); `pending`/`rejected` are first-load states only. The
 * page maps a background refetch of loaded data to `fulfilled` so the
 * editor, its open modals and drafts stay mounted.
 */
export type ContactEditorQueryStatus = 'uninitialized' | 'pending' | 'fulfilled' | 'rejected';

export interface ContactEditorFormProps {
  className?: string;
  'data-testid'?: string;
  /**
   * Store-fed Contact document (Design C): the page is the only layer that
   * reads the slice. `null` is an explicit "loaded but empty" document.
   */
  content?: ContactContent | null;
  /** Query state of `getContactContent`; only `fulfilled` opens the editor. */
  queryStatus?: ContactEditorQueryStatus;
  /** Re-initiates the query for the load-error state (the page owns dispatch). */
  onRetry?: () => void;
}

export const ContactEditorForm: React.FC<ContactEditorFormProps> = ({
  className = '',
  'data-testid': testId = 'contact-editor-form',
  content: storedContent = null,
  queryStatus = 'uninitialized',
  onRetry,
}) => {
  // `fulfilled` = a successful load happened (a null document included).
  // No save is reachable before it — the editor below is the only Save UI.
  const isResolved = queryStatus === 'fulfilled';
  const isLoadError = queryStatus === 'rejected';
  // Null/empty server document starts empty — NEVER before the query resolves:
  // an unresolved/rejected query must not become an empty PUT over real data.
  const emptyContent = useMemo(() => createEmptyContactContent(), []);
  const content = storedContent ?? emptyContent;
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();

  const violationMessage = (error: Parameters<typeof contactContentViolation>[0]) => {
    const violation = contactContentViolation(error);
    return violation.options ? t(violation.key, violation.options) : t(violation.key);
  };

  // R-3: every group is COLLAPSED by default (owner directive 2026-10-18).
  const [collapsed, setCollapsed] = useState<Partial<Record<GroupId, boolean>>>({});
  const isCollapsed = (group: GroupId) => collapsed[group] ?? true;
  const collapseGroup = (group: GroupId) => setCollapsed((prev) => ({ ...prev, [group]: true }));
  const expandGroup = (group: GroupId) => setCollapsed((prev) => ({ ...prev, [group]: false }));

  // D6: the email draft — null until the user types so a freshly loaded
  // server document is reflected immediately.
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  // R-5: the row form modal (add when `row` is undefined, edit otherwise).
  const [pendingRow, setPendingRow] = useState<{
    table: ContactTextTableRow;
    row?: TableRow;
  } | null>(null);
  // R-6: delete-row confirm — the destructive-confirm state machine is the
  // shared hook (issue #302); a failed mutation keeps the modal open.
  const {
    pending: pendingDelete,
    confirming: deleting,
    cancelRef: cancelDeleteRef,
    request: requestDelete,
    cancel: cancelDelete,
    confirm: handleConfirmDelete,
  } = useConfirmAction<{ table: ContactTableRow; key: string }>({
    onConfirm: async ({ table, key }) => {
      const rows = content[contactTableField(table)];
      const next = withTableRows(content, table, omitKey(rows, key));
      const validated = ContactContentSchema.safeParse(next);
      if (!validated.success) {
        setEditorError(violationMessage(validated.error));
        return false; // modal stays open; no PUT of an invalid document
      }
      try {
        await dispatch(
          apiSlice.endpoints.updateContactContent.initiate(toContactContentDto(next))
        ).unwrap();
        addToast({ message: t('contactSaved'), type: 'success' });
        setEditorError(null);
        return true;
      } catch (error) {
        logContactRequestFailure(`${table} row delete`, error);
        setEditorError(contactProblemMessage(error, t('contactSaveError')));
        addToast({ message: problemToastMessage(error, t('contactSaveError')), type: 'error' });
        return false; // modal stays open for a retry
      }
    },
  });

  // R-5 (contact-social-crud): the social-row modal is its own state —
  // ContactSocialForm has a different row shape than ContactRowForm.
  const [pendingSocialRow, setPendingSocialRow] = useState<{
    row?: { key: string; value: ContactSocialLink };
  } | null>(null);

  const closeRowModal = () => setPendingRow(null);
  const closeSocialRowModal = () => setPendingSocialRow(null);
  const openAddRow = (table: ContactTextTableRow) => {
    setEditorError(null);
    setPendingRow({ table });
  };
  const openEditRow = (table: ContactTextTableRow, row: TableRow) => {
    setEditorError(null);
    setPendingRow({ table, row });
  };
  const openAddSocial = () => {
    setEditorError(null);
    setPendingSocialRow({});
  };
  const openEditSocial = (row: { key: string; value: ContactSocialLink }) => {
    setEditorError(null);
    setPendingSocialRow({ row });
  };

  const openDeleteConfirm = (item: { table: ContactTableRow; key: string }) => {
    setEditorError(null);
    requestDelete(item);
  };
  const closeDeleteConfirm = () => {
    setEditorError(null);
    cancelDelete();
  };

  const groupName = (table: ContactTableRow) =>
    table === 'texts'
      ? t('adminFieldTexts')
      : table === 'formTexts'
        ? t('adminFieldFormTexts')
        : t('adminContactSocials');

  const tableRows = (table: ContactTextTableRow): TableRow[] =>
    Object.entries(content[table]).map(([key, value]) => ({ key, value }));

  const socialRows = Object.entries(content.socialLinks).map(([key, value]) => ({ key, value }));

  const emailValue = emailDraft ?? content.email;
  const emailParsed = emailSchema.safeParse(emailValue);
  const emailValid = emailParsed.success;
  const emailDirty = emailValue !== content.email;

  /** D6: email-only save — full flat document through `PUT /contact`. */
  const handleSaveEmail = async () => {
    if (!emailParsed.success) return; // the Input shows contactEmailInvalid
    setEditorError(null);
    const next: ContactContent = { ...content, email: emailParsed.data };
    const validated = ContactContentSchema.safeParse(next);
    if (!validated.success) {
      setEditorError(violationMessage(validated.error));
      return;
    }
    setSavingEmail(true);
    try {
      await dispatch(
        apiSlice.endpoints.updateContactContent.initiate(toContactContentDto(next))
      ).unwrap();
      addToast({ message: t('contactSaved'), type: 'success' });
      setEmailDraft(null);
    } catch (error) {
      logContactRequestFailure('contact email update', error);
      setEditorError(contactProblemMessage(error, t('contactSaveError')));
      addToast({ message: problemToastMessage(error, t('contactSaveError')), type: 'error' });
    } finally {
      setSavingEmail(false);
    }
  };

  const makeColumns = (table: ContactTextTableRow) => [
    {
      key: 'field',
      header: t('adminContactTableField'),
      render: (row: TableRow) => t(row.key),
      width: '12rem',
    },
    // R-4: values are plain strings — never inputs inside rows.
    { key: 'en', header: 'EN', render: (row: TableRow) => row.value.en || '—' },
    { key: 'ru', header: 'RU', render: (row: TableRow) => row.value.ru || '—' },
    {
      key: 'actions',
      header: t('adminContactTableActions'),
      render: (row: TableRow) => (
        <div className={styles.cellActions}>
          <Tooltip content={t('adminContactEditRow')} position="top" showDelay={0}>
            <IconButton
              type="button"
              variant="outline"
              size="sm"
              icon={<Icon name={Pencil} size={20} color="inherit" decorative />}
              ariaLabel={t('adminContactEditRow')}
              data-testid={`contact-edit-${row.key}`}
              onClick={() => openEditRow(table, { key: row.key, value: row.value })}
            />
          </Tooltip>
          <Tooltip content={t('adminContactDeleteRow')} position="top" showDelay={0}>
            <IconButton
              type="button"
              variant="danger"
              size="sm"
              icon={<Icon name={Trash2} size={20} color="inherit" decorative />}
              ariaLabel={t('adminContactDeleteRow')}
              data-testid={`contact-delete-${row.key}`}
              onClick={() => openDeleteConfirm({ table, key: row.key })}
            />
          </Tooltip>
        </div>
      ),
    },
  ];

  const renderTableGroup = (table: ContactTextTableRow) => {
    const rows = tableRows(table);
    const name = groupName(table);
    // Stable id: aria-controls resolves before AND after the unmount
    // roundtrip (Skills ARA pattern).
    const contentId = `contact-group-content-${table}`;
    const collapseLabel = t('adminContactCollapseGroup', { name });
    const expandLabel = t('adminContactExpandGroup', { name });

    return (
      <div className={styles.blockGroup} key={table}>
        {isCollapsed(table) && (
          <div className={styles.caption} data-testid={`contact-caption-${table}`}>
            {name}
          </div>
        )}
        <Card
          variant="default"
          size="default"
          hoverable={false}
          className={styles.block}
          data-testid={`contact-block-${table}`}
        >
          {isCollapsed(table) ? (
            <Tooltip content={expandLabel} position="top" showDelay={0}>
              <IconButton
                type="button"
                variant="outline"
                size="md"
                fullWidth
                className={styles.strip}
                icon={<Icon name={Plus} size={20} color="inherit" decorative />}
                ariaLabel={expandLabel}
                aria-expanded="true"
                onClick={() => expandGroup(table)}
              />
            </Tooltip>
          ) : (
            <>
              <div className={styles.blockHeader}>
                <div className={styles.headerMain}>
                  <Tooltip content={collapseLabel} position="top" showDelay={0}>
                    <IconButton
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Icon name={Minus} size={20} color="inherit" decorative />}
                      ariaLabel={collapseLabel}
                      aria-expanded="false"
                      aria-controls={contentId}
                      onClick={() => collapseGroup(table)}
                    />
                  </Tooltip>
                  <Heading level={3}>
                    {name}{' '}
                    <Badge variant="outline" size="sm">
                      {rows.length}
                    </Badge>
                  </Heading>
                </div>
                <div className={styles.actions} data-testid={`contact-actions-${table}`}>
                  <Tooltip content={t('adminContactAddRow')} position="top" showDelay={0}>
                    <IconButton
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Icon name={Plus} size={20} color="inherit" decorative />}
                      ariaLabel={t('adminContactAddRow')}
                      data-testid={`contact-add-${table}`}
                      onClick={() => openAddRow(table)}
                    />
                  </Tooltip>
                </div>
              </div>
              <div className={styles.blockContent} id={contentId}>
                <Table
                  caption={name}
                  rows={rows}
                  getKey={(row) => row.key}
                  columns={makeColumns(table)}
                />
              </div>
            </>
          )}
        </Card>
      </div>
    );
  };

  const renderSocialsGroup = () => {
    const contentId = 'contact-group-content-socials';
    const name = t('adminContactSocials');
    const collapseLabel = t('adminContactCollapseGroup', { name });
    const expandLabel = t('adminContactExpandGroup', { name });

    return (
      <div className={styles.blockGroup} key="socials">
        {isCollapsed('socials') && (
          <div className={styles.caption} data-testid="contact-caption-socials">
            {name}
          </div>
        )}
        <Card
          variant="default"
          size="default"
          hoverable={false}
          className={styles.block}
          data-testid="contact-block-socials"
        >
          {isCollapsed('socials') ? (
            <Tooltip content={expandLabel} position="top" showDelay={0}>
              <IconButton
                type="button"
                variant="outline"
                size="md"
                fullWidth
                className={styles.strip}
                icon={<Icon name={Plus} size={20} color="inherit" decorative />}
                ariaLabel={expandLabel}
                aria-expanded="true"
                onClick={() => expandGroup('socials')}
              />
            </Tooltip>
          ) : (
            <>
              <div className={styles.blockHeader}>
                <div className={styles.headerMain}>
                  <Tooltip content={collapseLabel} position="top" showDelay={0}>
                    <IconButton
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Icon name={Minus} size={20} color="inherit" decorative />}
                      ariaLabel={collapseLabel}
                      aria-expanded="false"
                      aria-controls={contentId}
                      onClick={() => collapseGroup('socials')}
                    />
                  </Tooltip>
                  <Heading level={3}>
                    {name}{' '}
                    <Badge variant="outline" size="sm">
                      {socialRows.length}
                    </Badge>
                  </Heading>
                </div>
                <div className={styles.actions} data-testid="contact-actions-socials">
                  <Tooltip content={t('adminContactAddRow')} position="top" showDelay={0}>
                    <IconButton
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Icon name={Plus} size={20} color="inherit" decorative />}
                      ariaLabel={t('adminContactAddRow')}
                      data-testid="contact-add-socials"
                      onClick={openAddSocial}
                    />
                  </Tooltip>
                </div>
              </div>
              <div className={styles.blockContent} id={contentId}>
                <Table
                  caption={name}
                  rows={socialRows}
                  getKey={(row) => row.key}
                  columns={[
                    {
                      key: 'name',
                      header: t('adminContactSocialName'),
                      render: (row) => row.value.name,
                    },
                    {
                      key: 'url',
                      header: t('adminContactSocialUrl'),
                      // Req-1: the URL cell is a ghost-variant kit Link.
                      render: (row) => (
                        <Link
                          href={row.value.href}
                          variant="ghost"
                          external
                          showExternalIcon={false}
                        >
                          {row.value.href}
                        </Link>
                      ),
                    },
                    {
                      // Req-2: Pencil/Trash2 in the nowrap `.cellActions` cell.
                      key: 'actions',
                      header: t('adminContactTableActions'),
                      render: (row) => (
                        <div className={styles.cellActions}>
                          <Tooltip content={t('adminContactEditRow')} position="top" showDelay={0}>
                            <IconButton
                              type="button"
                              variant="outline"
                              size="sm"
                              icon={<Icon name={Pencil} size={20} color="inherit" decorative />}
                              ariaLabel={t('adminContactEditRow')}
                              data-testid={`contact-edit-socials-${row.key}`}
                              onClick={() => openEditSocial({ key: row.key, value: row.value })}
                            />
                          </Tooltip>
                          <Tooltip
                            content={t('adminContactDeleteRow')}
                            position="top"
                            showDelay={0}
                          >
                            <IconButton
                              type="button"
                              variant="danger"
                              size="sm"
                              icon={<Icon name={Trash2} size={20} color="inherit" decorative />}
                              ariaLabel={t('adminContactDeleteRow')}
                              data-testid={`contact-delete-socials-${row.key}`}
                              onClick={() => openDeleteConfirm({ table: 'socials', key: row.key })}
                            />
                          </Tooltip>
                        </div>
                      ),
                    },
                  ]}
                />
              </div>
            </>
          )}
        </Card>
      </div>
    );
  };

  // E2 §4.5 load gate: an unresolved/rejected query never renders the
  // editable editor — only a fulfilled query may treat a null slice as an
  // empty document (and thus PUT it on save).
  if (isLoadError || !isResolved) {
    return (
      <div className={classNames(styles.form, className)} data-testid={testId}>
        <div className={styles.intro}>
          <Heading level={2}>{t('adminContactTitle')}</Heading>
          <Paragraph theme="muted">{t('adminContactHint')}</Paragraph>
        </div>
        {isLoadError ? (
          <div data-testid="contact-editor-load-error" role="alert">
            <EmptyState
              title={t('contactLoadError')}
              action={
                <Button type="button" variant="outline" onClick={onRetry}>
                  {t('contactRetry')}
                </Button>
              }
            />
          </div>
        ) : (
          <div
            data-testid="contact-editor-loading"
            aria-busy="true"
            aria-label={t('contactLoading')}
          >
            <Skeleton variant="rounded" width="100%" height={220} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={classNames(styles.form, className)} data-testid={testId}>
      <div className={styles.intro}>
        <Heading level={2}>{t('adminContactTitle')}</Heading>
        <Paragraph theme="muted">{t('adminContactHint')}</Paragraph>
      </div>

      {/* D6: the email is the only scalar field — inline Input + own Save. */}
      <div className={styles.emailRow}>
        <div className={styles.emailInput}>
          <Input
            label={t('adminFieldEmail')}
            value={emailValue}
            onChange={(event) => setEmailDraft(event.target.value)}
            error={emailValue.trim() !== '' && !emailValid ? t('contactEmailInvalid') : undefined}
            type="email"
            maxLength={120}
            autoComplete="email"
            fullWidth
          />
        </div>
        <Button
          type="button"
          variant="primary"
          loading={savingEmail}
          disabled={!emailDirty || !emailValid || savingEmail}
          onClick={handleSaveEmail}
        >
          {t('contactSave')}
        </Button>
      </div>

      {pendingDelete === null && editorError ? (
        <Paragraph asChild theme="error" size="s" data-testid="contact-editor-form-error">
          <span role="alert">{editorError}</span>
        </Paragraph>
      ) : null}

      {renderTableGroup('texts')}
      {renderTableGroup('formTexts')}
      {renderSocialsGroup()}

      {/* R-5: row form modal — title = the operation (A12 dialog name),
          subtitle = the target table; ContactRowForm owns Save/Cancel. */}
      <Modal
        isOpen={pendingRow !== null}
        onClose={closeRowModal}
        title={t(pendingRow?.row ? 'adminContactEditRow' : 'adminContactAddRow')}
        subtitle={pendingRow ? groupName(pendingRow.table) : undefined}
        size="md"
      >
        {pendingRow ? (
          <ContactRowForm
            key={`${pendingRow.table}-${pendingRow.row?.key ?? 'new'}`}
            content={content}
            table={pendingRow.table}
            existingKeys={Object.keys(content[pendingRow.table])}
            row={pendingRow.row}
            onExitEdit={closeRowModal}
          />
        ) : null}
      </Modal>

      {/* R-5 (contact-social-crud): the social-row form modal — the same
          operation titles, the subtitle names the socials table. */}
      <Modal
        isOpen={pendingSocialRow !== null}
        onClose={closeSocialRowModal}
        title={t(pendingSocialRow?.row ? 'adminContactEditRow' : 'adminContactAddRow')}
        subtitle={t('adminContactSocials')}
        size="md"
      >
        {pendingSocialRow ? (
          <ContactSocialForm
            key={`socials-${pendingSocialRow.row?.key ?? 'new'}`}
            content={content}
            existingKeys={Object.keys(content.socialLinks)}
            row={pendingSocialRow.row}
            onExitEdit={closeSocialRowModal}
          />
        ) : null}
      </Modal>

      {/* R-6: delete-row confirm — subtitle names the key, focus starts
          on «Отмена», a failed mutation keeps the modal open. */}
      <Modal
        isOpen={pendingDelete !== null}
        onClose={closeDeleteConfirm}
        title={t('adminContactDeleteRow')}
        subtitle={
          pendingDelete ? t('adminContactDeleteRowName', { key: pendingDelete.key }) : undefined
        }
        size="sm"
        initialFocusRef={cancelDeleteRef}
        footer={
          <>
            <Button
              ref={cancelDeleteRef}
              type="button"
              variant="outline"
              onClick={closeDeleteConfirm}
            >
              {t('contactCancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleting}
              data-testid="contact-delete-confirm"
              onClick={handleConfirmDelete}
            >
              {t('adminContactDeleteRow')}
            </Button>
          </>
        }
      >
        {pendingDelete !== null && editorError ? (
          <Paragraph asChild theme="error" size="s" data-testid="contact-editor-form-error">
            <span role="alert">{editorError}</span>
          </Paragraph>
        ) : null}
      </Modal>
    </div>
  );
};

ContactEditorForm.displayName = 'ContactEditorForm';
