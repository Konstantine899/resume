// ============================================
// Updated App Component with FSD Structure
// ============================================

import { I18nProvider, StoreProvider, ThemeProvider } from '@/app/providers';
import { PublicContentBootstrap } from '@/app/bootstrap';
import { AppRouter } from '@/pages/AppRouter';
import './app/styles/globals/index.scss';

import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { apiSlice } from '@/shared/api/apiSlice';
import { selectAuthUser } from '@/features/Auth/model/selectors/selectors';
import { bootstrapSession } from '@/features/Auth';
import { ToastProvider } from './shared/lib/contexts/ToastContext';
import { useTheme } from '@/shared/lib/contexts/ThemeContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import type { Theme } from '@/shared/lib/contexts/ThemeContext/model/types';
import type { UserTheme, UserLanguage } from '@/shared/api/types';
import { storeReducers } from './storeReducers';

/**
 * Main App Component
 *
 * Provider stack + global router (wiki/plan/admin-panel.md §2.3):
 * Store → Toast → I18n → Theme → Router (RTK provider outermost, per spec —
 * review fix reordered it back; routes: `/` showcase, `/admin` lazy page
 * module).
 *
 * E2 §4.6: public content refresh is owned by `PublicContentBootstrap`
 * (single initiation + RTK Query refetchOnFocus/refetchOnReconnect) and by
 * tag invalidation after admin mutations. The old About poll/merge loop
 * (BroadcastChannel + focus + visibilitychange + localStorage merge) is gone.
 */
const SessionBootstrap: React.FC = () => {
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();

  useEffect(() => {
    const api = {
      refresh: () => dispatch(apiSlice.endpoints.refresh.initiate()).unwrap(),
      me: () => dispatch(apiSlice.endpoints.me.initiate()).unwrap(),
    };
    void bootstrapSession(dispatch, api);
  }, [dispatch]);

  return null;
};

const AuthPreferenceSync: React.FC = () => {
  const user = useSelector(selectAuthUser);
  const { setTheme } = useTheme();
  const { setLanguage } = useLanguage();

  useEffect(() => {
    if (!user) return;

    const theme = user.theme as UserTheme | undefined;
    if (theme === 'dark' || theme === 'light') {
      setTheme(theme as Theme);
    }

    const language = user.language as UserLanguage | undefined;
    if (language === 'en' || language === 'ru') {
      setLanguage(language);
    }
  }, [user, setTheme, setLanguage]);

  return null;
};

const App: React.FC = () => {
  return (
    <StoreProvider reducers={storeReducers}>
      <SessionBootstrap />
      <PublicContentBootstrap />
      <ToastProvider>
        <I18nProvider>
          <ThemeProvider>
            <AuthPreferenceSync />
            <AppRouter />
          </ThemeProvider>
        </I18nProvider>
      </ToastProvider>
    </StoreProvider>
  );
};

export default App;
