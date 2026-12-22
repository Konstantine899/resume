import React, { useEffect, useRef, useState } from 'react';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { useDispatch } from 'react-redux';

import {
  apiSlice,
  type ContactMessageAdminDto,
  type ContactMessageAdminStatus,
  type ContactMessagePatchStatus,
} from '@/shared/api';
import { Heading } from '@/shared/ui/Heading';
import { Button } from '@/shared/ui/Button';
import { Paragraph } from '@/shared/ui/Paragraph';

type Filter = 'ALL' | ContactMessageAdminStatus;

export const AdminContactMessagesPage: React.FC = () => {
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const [rows, setRows] = useState<ContactMessageAdminDto[]>([]);
  const [filter, setFilter] = useState<Filter>('ALL');
  // The filter whose response is currently rendered; `null` means "nothing loaded yet".
  // Deriving `loading` from state keeps the effect free of synchronous setState calls
  // and guarantees the empty state never flashes before the first response.
  const [loadedFilter, setLoadedFilter] = useState<Filter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Latest filter, readable from async handlers that outlive the render they started in.
  const filterRef = useRef<Filter>('ALL');
  // Re-entry guard: the first PATCH wins, every other click is ignored while it is in flight.
  const busyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    filterRef.current = filter;

    const request = dispatch(
      apiSlice.endpoints.getContactMessages.initiate(
        { status: filter, take: 50 },
        { subscribe: false }
      )
    );

    void request
      .unwrap()
      .then((result) => {
        if (cancelled) return;
        setRows(result.items);
        setLoadedFilter(filter);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Failed to load contact messages');
        setLoadedFilter(filter);
      });

    return () => {
      cancelled = true;
      request.abort();
    };
  }, [dispatch, filter]);

  const loading = loadedFilter !== filter;

  const selectFilter = (value: Filter) => {
    if (value === filter) return;
    filterRef.current = value;
    setFilter(value);
    setRows([]);
    setError(null);
  };

  const patchStatus = async (row: ContactMessageAdminDto, status: ContactMessagePatchStatus) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      setError(null);
      const updated = await dispatch(
        apiSlice.endpoints.updateContactMessageStatus.initiate({ id: row.id, status })
      ).unwrap();
      // Decide against the CURRENT filter: the PATCH may resolve after the user has
      // switched filters, and the captured `filter` of the starting render would then
      // drop the row from a list it belongs to.
      const activeFilter = filterRef.current;
      setRows((prev) => {
        if (activeFilter !== 'ALL' && updated.status !== activeFilter) {
          return prev.filter((item) => item.id !== row.id);
        }
        return prev.map((item) => (item.id === row.id ? updated : item));
      });
    } catch {
      setError('Failed to update message status');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div data-testid="admin-contact-messages">
      <Heading level={1}>Contact messages</Heading>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        {(['ALL', 'NEW', 'READ', 'REPLIED'] as Filter[]).map((value) => (
          <Button
            key={value}
            variant={filter === value ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => selectFilter(value)}
            data-testid={`filter-${value.toLowerCase()}`}
          >
            {value}
          </Button>
        ))}
      </div>
      {error ? <Paragraph theme="error">{error}</Paragraph> : null}
      {loading ? (
        <Paragraph data-testid="contact-messages-loading">Loading…</Paragraph>
      ) : rows.length === 0 ? (
        <Paragraph>No contact messages.</Paragraph>
      ) : (
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Email</th>
              <th>Subject</th>
              <th>Message</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{new Date(row.createdAt).toLocaleString()}</td>
                <td>{row.email}</td>
                <td>{row.subject ?? '—'}</td>
                <td>{row.body}</td>
                <td>{row.status}</td>
                <td style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void patchStatus(row, 'READ')}
                    disabled={row.status !== 'NEW' || busy}
                  >
                    Mark read
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void patchStatus(row, 'REPLIED')}
                    disabled={row.status !== 'READ' || busy}
                  >
                    Mark replied
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

AdminContactMessagesPage.displayName = 'AdminContactMessagesPage';
