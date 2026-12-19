// ============================================
// Admin area — Contact editor page (Contact CRUD plan §10 WU-3)
// ============================================
//
// Child route `/admin/contact` rendered through AdminLayout's <Outlet/>.
// Thin page: section wrapper + error boundary around the feature form —
// all editing logic lives in features/AdminContact (FSD pages compose).
// Own module so react-refresh/only-export-components keeps the route-table
// constants, the layout shell and page components separate (AdminAboutPage
// pattern).
//
// E2 §4.5 (Design C): pages is the only layer that reads the contactContent
// slice and the `getContactContent` query state. The feature form receives
// `content`, `queryStatus` and `onRetry` as props, so its tests never have to
// mock the module-scoped RTK Query selector.
import { ContactEditorForm, type ContactEditorFormProps } from '@/features/AdminContact';
// Deep import, NOT the barrel: selectors stay model-internal public API-wise
// (HomePage does the same for the vitrina content).
import {
  selectContactContent,
  selectContactQuery,
  type ContactQueryState,
} from '@/features/AdminContact/model/selectors/selectors';
import { apiSlice, PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from '@/shared/api';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { Section } from '@/shared/ui/Section';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';

type ContactEditorQueryStatus = NonNullable<ContactEditorFormProps['queryStatus']>;

/**
 * Map the RTK Query entry onto the editor's load-gate union based on "has
 * ever loaded", not on the raw status:
 * - `data !== undefined` (including a genuine `null` document) means a
 *   successful load happened; a background `pending` refetch (tag
 *   invalidation after save, refetchOnFocus/Reconnect) or a `rejected`
 *   refresh must keep the mounted editor and its open modals/drafts, so it
 *   maps to `fulfilled`;
 * - no data yet: `pending` → skeleton, `rejected` → load error + retry,
 *   anything else (`uninitialized`/missing entry) → skeleton.
 */
const toContactEditorQueryStatus = (
  query: ContactQueryState | undefined
): ContactEditorQueryStatus => {
  const hasLoaded = query?.status === 'fulfilled' || query?.data !== undefined;
  if (hasLoaded) return 'fulfilled';
  if (query?.status === 'rejected') return 'rejected';
  if (query?.status === 'pending') return 'pending';
  return 'uninitialized';
};

export const AdminContactPage: React.FC = () => {
  const content = useSelector(selectContactContent);
  const contactQuery = useSelector(selectContactQuery);
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();

  const handleRetry = useCallback(() => {
    void dispatch(
      apiSlice.endpoints.getContactContent.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
  }, [dispatch]);

  return (
    <Section size="md" data-testid="admin-contact">
      <ErrorBoundary>
        <ContactEditorForm
          content={content}
          queryStatus={toContactEditorQueryStatus(contactQuery)}
          onRetry={handleRetry}
        />
      </ErrorBoundary>
    </Section>
  );
};

AdminContactPage.displayName = 'AdminContactPage';
