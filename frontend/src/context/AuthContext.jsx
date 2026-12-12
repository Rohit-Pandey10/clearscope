import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getAuthMe, getGoogleAuthUrl, logoutAuth } from '../api.js';

const AuthContext = createContext(null);

export function isTrustedOAuthOrigin(origin) {
  return typeof window !== 'undefined' && origin === window.location.origin;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [storageMode, setStorageMode] = useState('local');
  const [mongodbConnected, setMongodbConnected] = useState(false);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState(() =>
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback'
  );
  const [roleMatrix, setRoleMatrix] = useState(null);

  const popupRef = useRef(null);
  const pollTimerRef = useRef(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await getAuthMe();
      setUser(data?.authenticated && data?.user ? data.user : null);
      setStorageMode(data?.storageMode || (data?.authenticated ? 'mongodb' : 'local'));
      setMongodbConnected(Boolean(data?.mongodbConnected));
      setGoogleConfigured(Boolean(data?.googleConfigured));
      if (data?.callbackUrl) setCallbackUrl(data.callbackUrl);
      if (data?.roles) setRoleMatrix(data.roles);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    const handleMessage = (event) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError('');
        refreshAuth();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(event.data.error || 'Google sign-in failed. Please try again.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [refreshAuth, stopPolling]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError('');
    setConnecting(true);
    try {
      const data = await getGoogleAuthUrl();
      if (!data?.url) {
        throw new Error('Could not obtain Google sign-in URL.');
      }

      // Open Google's authorization URL directly (never a container route)
      const popup = window.open(data.url, 'clearscope_google_oauth', 'width=560,height=680');
      if (!popup) {
        setConnecting(false);
        setAuthError('Popup was blocked by your browser. Please allow popups and try again.');
        return false;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        // Re-check auth state in case COOP severed window.opener
        await refreshAuth();
      }, 500);
      return true;
    } catch (err) {
      setConnecting(false);
      setAuthError(err?.message || 'Google sign-in failed.');
      return false;
    }
  }, [refreshAuth, stopPolling]);

  const signOut = useCallback(async () => {
    setAuthError('');
    try {
      await logoutAuth();
    } catch (err) {
      setAuthError(err?.message || 'Sign-out failed.');
    } finally {
      setUser(null);
      setStorageMode('local');
    }
  }, []);

  const hasPermission = useCallback(
    (permission) => {
      if (!user || !Array.isArray(user.permissions)) return false;
      return user.permissions.includes(permission);
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      authenticated: Boolean(user),
      loading,
      connecting,
      authError,
      setAuthError,
      storageMode,
      mongodbConnected,
      googleConfigured,
      callbackUrl,
      roleMatrix,
      signInWithGoogle,
      signOut,
      refreshAuth,
      hasPermission,
      isAdmin: user?.role === 'admin',
    }),
    [
      user,
      loading,
      connecting,
      authError,
      storageMode,
      mongodbConnected,
      googleConfigured,
      callbackUrl,
      roleMatrix,
      signInWithGoogle,
      signOut,
      refreshAuth,
      hasPermission,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
