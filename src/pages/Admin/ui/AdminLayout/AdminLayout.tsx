// ============================================
// Admin area — layout shell: header + sidebar + <Outlet/> (plan WU-3)
// ============================================
//
// Resolves as the lazy PARENT route `/admin` in routerConfig; child routes
// (index stub, settings) render through <Outlet/>.
//
// Reuse (reuse-first): the header composes the showcase switch pair from the
// FEATURES directly — widgets/Nav's NavControls is not exported through the
// Nav public API, so deep-importing it would violate fsd public-api rules.
// All copy through i18n keys (i18n-first); styles token-only (shared/styles).
//
// Plan rev. 2026-10-02 (user decision, §8.4-B revision): the AdminGate
// screen is REMOVED — there is no real auth yet, so the navbar AdminLink
// enters straight into this shell, and "Sign out" clears the vestigial
// flag and returns to the showcase (`/`). The flag plumbing
// (storage/slice/session) stays as the swap-point for the JWT stage.
import { LanguageSwitch } from '@/features/LanguageSwitch';
import { signedOut } from '@/features/Auth';
import { ThemeSwitch } from '@/features/ThemeSwitch';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils';
import { apiSlice } from '@/shared/api/apiSlice';
import { authToken } from '@/shared/api/authToken';
import { Button } from '@/shared/ui/Button';
import React from 'react';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { useDispatch } from 'react-redux';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import styles from './AdminLayout.module.scss';

const navLinkClassName = ({ isActive }: { isActive: boolean }): string =>
  classNames(styles.navLink, isActive && styles.navLinkActive);

export const AdminLayout: React.FC = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const navigate = useNavigate();

  const handleLogout = async (): Promise<void> => {
    try {
      await dispatch(apiSlice.endpoints.logout.initiate()).unwrap();
    } catch {
      // Logout errors still clear client state.
    }
    dispatch(signedOut());
    authToken.clearAccessToken();
    navigate('/');
  };

  return (
    <div className={styles.layout} data-testid="admin-layout">
      <header className={styles.header}>
        <span className={styles.brand}>{t('navAdmin')}</span>
        <div className={styles.controls}>
          <LanguageSwitch variant="desktop" isCollapsed fullWidth={false} />
          <ThemeSwitch variant="desktop" isCollapsed fullWidth={false} />
          <Button
            variant="ghost"
            size="sm"
            className={styles.logout}
            onClick={handleLogout}
            data-testid="admin-logout"
          >
            {t('adminLogout')}
          </Button>
        </div>
        <Link to="/" className={styles.backLink} data-testid="admin-back-to-site">
          {t('adminBackToSite')}
        </Link>
      </header>

      <div className={styles.body}>
        <nav className={styles.sidebar} aria-label={t('adminNavLabel')} data-testid="admin-sidebar">
          <NavLink to="/admin" end className={navLinkClassName}>
            {t('adminNavDashboard')}
          </NavLink>
          <NavLink to="/admin/settings" className={navLinkClassName}>
            {t('adminNavSettings')}
          </NavLink>
          <NavLink to="/admin/about" className={navLinkClassName}>
            {t('adminNavAbout')}
          </NavLink>
          <NavLink to="/admin/contact" className={navLinkClassName}>
            {t('adminNavContact')}
          </NavLink>
          <NavLink to="/admin/mywork" className={navLinkClassName}>
            {t('adminNavMyWork')}
          </NavLink>
          <NavLink to="/admin/skills" className={navLinkClassName}>
            {t('adminNavSkills')}
          </NavLink>
          <NavLink to="/admin/jobs" className={navLinkClassName}>
            {t('adminNavJobs')}
          </NavLink>
          <NavLink to="/admin/technologies" className={navLinkClassName}>
            {t('adminNavTechnologies')}
          </NavLink>
          <NavLink to="/admin/contact-messages" className={navLinkClassName}>
            {t('adminNavContactMessages')}
          </NavLink>
          <NavLink to="/admin/import" className={navLinkClassName}>
            {t('adminNavImport')}
          </NavLink>
        </nav>

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

AdminLayout.displayName = 'AdminLayout';
