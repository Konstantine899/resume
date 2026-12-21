// ============================================
// SessionExpiryListener — app-level 401 session expiry UX (E3)
// ============================================
//
// `apiSlice` dispatches a window `'unauthorized'` CustomEvent after a failed
// refresh (or an explicit refresh 401), with `detail.hadSession` describing
// whether an authenticated session was active before `auth/signedOut` was
// dispatched. The listener surfaces a localized toast and re-opens the login
// modal once per session, and ignores anonymous bootstrap 401s
// (`detail.hadSession === false`). It is safe to render without a Redux store
// or toast provider (Storybook / bare tests).

import React, { useContext, useEffect, useRef } from 'react';
import { ReactReduxContext, useDispatch, useSelector } from 'react-redux';

import { ToastContext } from '@/shared/lib/contexts/ToastContext';
import { selectAuthUser } from '../../model/selectors/selectors';
import { openAuthModal } from '../../model/slices/authSlice';

type UnauthorizedEventDetail = { hadSession?: boolean };

const SessionExpiryListenerInner: React.FC = () => {
  const dispatch = useDispatch();
  const user = useSelector(selectAuthUser);
  const toastContext = useContext(ToastContext);
  const toastRef = useRef(toastContext);
  const handledRef = useRef(false);

  // Keep the latest toast API in a ref so the window listener does not
  // re-subscribe whenever ToastProvider hands out a new context value.
  useEffect(() => {
    toastRef.current = toastContext;
  }, [toastContext]);

  // Re-arm the one-shot toast after a new login.
  useEffect(() => {
    if (user) handledRef.current = false;
  }, [user]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleUnauthorized = (event: Event) => {
      const detail = (event as CustomEvent<UnauthorizedEventDetail | undefined>).detail;
      if (detail?.hadSession !== true || handledRef.current) return;
      handledRef.current = true;

      toastRef.current?.addToast({
        message: { key: 'sessionExpired' },
        type: 'warning',
      });
      dispatch(openAuthModal());
    };

    window.addEventListener('unauthorized', handleUnauthorized);
    return () => window.removeEventListener('unauthorized', handleUnauthorized);
  }, [dispatch]);

  return null;
};

export const SessionExpiryListener: React.FC = () => {
  const reduxContext = useContext(ReactReduxContext);
  if (!reduxContext) return null;
  return <SessionExpiryListenerInner />;
};

SessionExpiryListener.displayName = 'SessionExpiryListener';
export default SessionExpiryListener;
