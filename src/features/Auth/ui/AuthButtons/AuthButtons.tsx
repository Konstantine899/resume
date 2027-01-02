import { Button } from '@/shared/ui/Button';
import React, { Suspense, lazy, useContext, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ReactReduxContext } from 'react-redux';

import { useLanguage } from '@/shared/lib/i18n/hooks';
import { selectAuthUser, selectIsAdmin } from '../../model/selectors/selectors';
import { setAuthModalOpen } from '../../model/slices/authSlice';

import { UserAvatarMenu } from '../UserAvatarMenu/UserAvatarMenu';

// Lazy module-level identity keeps the auth modal (and its forms/schemas)
// out of the initial showcase chunk until the user opens it.
const AuthModal = lazy(async () => {
  const module = await import('../AuthModal/AuthModal');
  return { default: module.AuthModal };
});

const AnonymousAuthButtons: React.FC = () => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [variant, setVariant] = useState<'login' | 'register'>('login');

  // Latch the first open so the lazy modal stays mounted afterwards: closing
  // must be an open -> closed transition for useModalRoot focus restoration.
  if (open && !hasOpened) {
    setHasOpened(true);
  }

  return (
    <>
      <Button
        data-testid="auth-login-open"
        variant="primary"
        size="sm"
        onClick={() => {
          setVariant('login');
          setOpen(true);
        }}
      >
        {t('auth.loginOpen')}
      </Button>
      <Button
        data-testid="auth-register-open"
        variant="outline"
        size="sm"
        onClick={() => {
          setVariant('register');
          setOpen(true);
        }}
      >
        {t('auth.registerOpen')}
      </Button>
      {hasOpened && (
        <Suspense fallback={null}>
          <AuthModal
            open={open}
            variant={variant}
            onClose={() => setOpen(false)}
            onVariantChange={setVariant}
          />
        </Suspense>
      )}
    </>
  );
};

const ConnectedAuthButtons: React.FC = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const [hasOpened, setHasOpened] = useState(false);
  const [variant, setVariant] = useState<'login' | 'register'>('login');

  const user = useSelector(selectAuthUser);
  const isAdmin = useSelector(selectIsAdmin);
  const modalOpen = useSelector(
    (state: { auth?: { authModalOpen?: boolean } }) => state.auth?.authModalOpen === true
  );

  // Latch the first open so the lazy modal stays mounted afterwards: closing
  // must be an open -> closed transition for useModalRoot focus restoration.
  if (modalOpen && !hasOpened) {
    setHasOpened(true);
  }

  if (!user) {
    return (
      <>
        <Button
          data-testid="auth-login-open"
          variant="primary"
          size="sm"
          onClick={() => {
            setVariant('login');
            dispatch(setAuthModalOpen(true));
          }}
        >
          {t('auth.loginOpen')}
        </Button>
        <Button
          data-testid="auth-register-open"
          variant="outline"
          size="sm"
          onClick={() => {
            setVariant('register');
            dispatch(setAuthModalOpen(true));
          }}
        >
          {t('auth.registerOpen')}
        </Button>
        {hasOpened && (
          <Suspense fallback={null}>
            <AuthModal
              open={modalOpen}
              variant={variant}
              onClose={() => {
                setVariant('login');
                dispatch(setAuthModalOpen(false));
              }}
              onVariantChange={setVariant}
            />
          </Suspense>
        )}
      </>
    );
  }

  return <UserAvatarMenu user={user} isAdmin={isAdmin} />;
};

const AuthButtons: React.FC = () => {
  const ctx = useContext(ReactReduxContext);
  if (!ctx) return <AnonymousAuthButtons />;
  return <ConnectedAuthButtons />;
};

AuthButtons.displayName = 'AuthButtons';
export default AuthButtons;
export { AuthButtons };
