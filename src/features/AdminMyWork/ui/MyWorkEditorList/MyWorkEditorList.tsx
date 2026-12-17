// ============================================
// MyWorkEditorList — admin project vitrina (mywork-detail-table WU-2)
// ============================================
//
// SPEC R-1/R-3/R-5 (variant A′, owner verdict 2026-10-14): the DataTable
// vitrina is replaced by one collapsible ProjectCard per record (default
// collapsed — Jobs #225 / Skills rev.4 parity). The header carries the
// page-level kit Select sort (storage = insertion order, title,
// category, year desc) plus the unchanged reset + add IconButtons
// (SkillsEditorList header pattern). Delete opens through the card's
// header Trash2 (R-3): subtitle names the project, focus lands on
// «Отмена». Pagination/PageSizeGroup/range counter leave WITH the
// DataTable — ≤15 records render all (R-1, deliberate).
//
// Invariants:
// - persist BEFORE dispatch (§3): the next array is rebuilt from the
//   INSERTION-ORDER snapshot (selectAllProjects — store === storage
//   byte-for-byte), then deleteProject is dispatched. Only the RENDER
//   uses the sorted list; persisting the sorted array would silently
//   rewrite the stored order on every delete.
// - Sorting is local view state; sort never mutates the store array
//   (useMemo sorts a copy).
// - persist failure → projectSaveError toast, record untouched, the
//   confirm modal stays open for a retry (R-2).
// - ALL copy is i18n (i18n-first).
// - `year` is optional — the desc comparator uses `?? 0` so absent years
//   sort last.

import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { useConfirmAction } from '@/shared/lib/hooks/useConfirmAction';
import { classNames } from '@/shared/lib/utils/classNames';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { Plus } from 'lucide-react';
import { Button, IconButton } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Heading } from '@/shared/ui/Heading';
import { Icon } from '@/shared/ui/Icon';
import { Modal } from '@/shared/ui/Modal';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Select } from '@/shared/ui/Select';
import { Tooltip } from '@/shared/ui/Tooltip';
import React, { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { SelectOption } from '@/shared/ui/Select';
import type { Project } from '@/entities/Project';
import { apiSlice } from '@/shared/api';
import { logProjectRequestFailure, projectProblemMessage } from '../../model/lib/projectRequests';
import { selectAllProjects } from '../../model/selectors/selectors';
import type { EditProjectField } from '../ProjectForm/lib/fieldSchemas';
import { ProjectCard } from '../ProjectCard/ProjectCard';
import styles from './MyWorkEditorList.module.scss';

/** Header Select modes (R-1 D3): storage = insertion order, the others alpha/desc. */
type SortMode = 'storage' | 'title' | 'category' | 'year';

export interface MyWorkEditorListProps {
  className?: string;
  'data-testid'?: string;
  /** The page opens its CREATE form (add-affordance). */
  onAdd?: () => void;
  /** The page opens its edit form for this record id. */
  onEdit: (id: string) => void;
  /** Rev.3: the page opens the FIELD-scoped modal for this record+row. */
  onEditField?: (project: Project, field: EditProjectField) => void;
  /** The page clears editingId when the open record is deleted. */
  onDeleted?: (id: string) => void;
}

export const MyWorkEditorList: React.FC<MyWorkEditorListProps> = ({
  className = '',
  'data-testid': testId = 'mywork-editor-list',
  onAdd,
  onEdit,
  onEditField,
  onDeleted,
}) => {
  // Same-feature selector + dispatch — legal inside AdminMyWork (§8).
  // Render is sorted per mode; the source array keeps insertion order.
  const allProjects = useSelector(selectAllProjects);
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const { t } = useLanguage();
  const { addToast } = useToast();
  const [sortMode, setSortMode] = useState<SortMode>('storage');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Destructive-confirm state machine extracted to the shared hook
  // (issue #302) — pending/confirming/cancelRef + mutation-fail parity:
  // a failed delete keeps the modal OPEN for a retry (R-2).
  const {
    pending,
    confirming,
    cancelRef,
    request: requestConfirm,
    cancel: cancelConfirm,
    confirm: handleConfirm,
  } = useConfirmAction<{ kind: 'delete'; id: string }>({
    onConfirm: async (action) => {
      try {
        await dispatch(apiSlice.endpoints.deleteProject.initiate(action.id)).unwrap();
        addToast({ message: t('projectDeleted'), type: 'success' });
        onDeleted?.(action.id);
        setDeleteError(null);
        return true;
      } catch (error) {
        logProjectRequestFailure('project delete', error);
        setDeleteError(projectProblemMessage(error, t('projectSaveError')));
        addToast({ message: t('projectSaveError'), type: 'error' });
        return false;
      }
    },
  });

  const requestDelete = (id: string) => {
    setDeleteError(null);
    requestConfirm({ kind: 'delete', id });
  };

  const cancelDelete = () => {
    setDeleteError(null);
    cancelConfirm();
  };

  // R-1: storage keeps the selector order as-is; the other modes sort a
  // COPY so the store array is never mutated. `?? 0`: `year` is optional
  // — absent years sort last on desc.
  const sortedProjects = useMemo(() => {
    if (sortMode === 'title') {
      return [...allProjects].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortMode === 'category') {
      // `?? ''`: category is optional (rev.4) — cleared records sort as empty.
      return [...allProjects].sort((a, b) => (a.category ?? '').localeCompare(b.category ?? ''));
    }
    if (sortMode === 'year') {
      return [...allProjects].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    }
    return allProjects;
  }, [allProjects, sortMode]);

  const sortOptions: SelectOption[] = [
    { value: 'storage', label: t('adminMyWorkSortStorage') },
    { value: 'title', label: t('adminMyWorkSortTitle') },
    { value: 'category', label: t('adminMyWorkSortCategory') },
    { value: 'year', label: t('adminMyWorkSortYear') },
  ];

  const pendingProject =
    pending?.kind === 'delete'
      ? allProjects.find((project) => project.id === pending.id)
      : undefined;

  return (
    <div className={classNames(styles.root, className)} data-testid={testId}>
      <div className={styles.header}>
        <div className={styles.intro}>
          <Heading level={2}>{t('adminMyWorkTitle')}</Heading>
          {/* Kept from the DataTable vitrina — migration changes the LIST
              mechanics, never the user-facing copy (i18n-first). */}
          <Paragraph theme="muted">{t('adminMyWorkHint')}</Paragraph>
        </div>
        <div className={styles.headerActions}>
          <Select
            id="admin-mywork-sort"
            data-testid="admin-mywork-sort"
            label={t('adminMyWorkSort')}
            size="sm"
            options={sortOptions}
            value={sortMode}
            onChange={(value) => {
              if (
                value === 'storage' ||
                value === 'title' ||
                value === 'category' ||
                value === 'year'
              ) {
                setSortMode(value);
              }
            }}
          />
          <Tooltip content={t('adminMyWorkAdd')} position="top" showDelay={0}>
            <IconButton
              variant="primary"
              size="md"
              ariaLabel={t('adminMyWorkAdd')}
              icon={<Icon name={Plus} size={20} color="inherit" decorative />}
              onClick={() => onAdd?.()}
            />
          </Tooltip>
        </div>
      </div>

      {sortedProjects.length === 0 && <EmptyState title={t('noProjectsYet')} />}
      {sortedProjects.map((project) => (
        <ProjectCard
          key={project.id}
          project={project}
          onEdit={(record) => onEdit(record.id)}
          onEditField={onEditField}
          onDelete={(id) => requestDelete(id)}
        />
      ))}

      <Modal
        isOpen={pending !== null}
        onClose={cancelDelete}
        // R-2: title ≠ button label for delete (the button stays
        // projectDelete); the subtitle NAMES the project
        // (projectConfirmDeleteName, OPEN-10 parity).
        title={t('projectDeleteConfirm')}
        subtitle={
          pendingProject ? t('projectConfirmDeleteName', { name: pendingProject.title }) : undefined
        }
        size="sm"
        initialFocusRef={cancelRef}
        footer={
          <>
            <Button ref={cancelRef} type="button" variant="outline" onClick={cancelDelete}>
              {t('projectCancel')}
            </Button>
            <Button type="button" variant="danger" loading={confirming} onClick={handleConfirm}>
              {t('projectDelete')}
            </Button>
          </>
        }
      >
        {deleteError ? (
          <Paragraph asChild theme="error" size="s" data-testid="project-delete-error">
            <span role="alert">{deleteError}</span>
          </Paragraph>
        ) : null}
      </Modal>
    </div>
  );
};

MyWorkEditorList.displayName = 'MyWorkEditorList';
