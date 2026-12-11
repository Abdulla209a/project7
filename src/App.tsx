import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { UzbekScriptProvider, useUzbekScript } from './lib/uzbek';
import type { WorkspacePayload } from './types';
import { LandingPage } from './components/LandingPage';
import { DashboardApp } from './components/DashboardApp';
import { VendorPortalPage } from './components/VendorPortalPage';

function extractPortalToken(pathname: string): string | null {
  const match = /^\/submit\/([a-f0-9]{24,64})\/?$/i.exec(pathname);
  return match ? match[1] : null;
}

function AppContent() {
  const { t } = useUzbekScript();
  const [portalToken, setPortalToken] = useState<string | null>(() =>
    extractPortalToken(window.location.pathname),
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'landing' | 'workspace'>('landing');
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setPortalToken(extractPortalToken(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const res = await authFetch('/api/workspace');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ishchi muhitni yuklab bo‘lmadi');
      }
      setWorkspace(data);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Ishchi muhitga ulanishda xatolik yuz berdi',
      );
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        await loadWorkspace();
      } else {
        setWorkspace(null);
      }
    });
    return unsubscribe;
  }, [loadWorkspace]);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      setViewMode('workspace');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Tizimga kirish yakunlanmadi.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setWorkspace(null);
    setViewMode('landing');
  };

  const navigateToPortal = (token: string) => {
    window.history.pushState({}, '', `/submit/${token}`);
    setPortalToken(token);
  };

  const exitPortal = () => {
    window.history.pushState({}, '', '/');
    setPortalToken(null);
  };

  if (portalToken) {
    return <VendorPortalPage token={portalToken} onExitPortal={exitPortal} />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] text-sm text-[#5C5850]">
        {t("ClearCert ishga tushirilmoqda…")}
      </div>
    );
  }

  if (firebaseUser && viewMode === 'workspace') {
    if (workspaceLoading && !workspace) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] text-sm text-[#5C5850]">
          {t("Nazorat paneli yuklanmoqda…")}
        </div>
      );
    }

    if (workspaceError && !workspace) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] p-6">
          <div className="max-w-md rounded-lg border border-[#B91C1C]/30 bg-white p-6 space-y-4">
            <h1 className="font-display text-lg font-bold text-[#1C1B18]">
              {t("Ulanishda xatolik")}
            </h1>
            <p className="text-sm text-[#B91C1C]">{t(workspaceError)}</p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={loadWorkspace}
                className="rounded-md bg-[#1F4E5F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                {t("Qayta urinish")}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('landing')}
                className="rounded-md border border-[#DDD7CA] px-4 py-2 text-xs font-medium text-[#5C5850] cursor-pointer"
              >
                {t("Bosh sahifaga qaytish")}
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (workspace) {
      return (
        <DashboardApp
          workspace={workspace}
          onRefresh={loadWorkspace}
          onSignOut={handleSignOut}
          onOpenPublicPortal={navigateToPortal}
          onBackToSite={() => setViewMode('landing')}
        />
      );
    }
  }

  return (
    <LandingPage
      isAuthenticated={Boolean(firebaseUser)}
      authLoading={authBusy}
      authError={authError ? t(authError) : null}
      onSignIn={handleSignIn}
      onOpenWorkspace={() => setViewMode('workspace')}
    />
  );
}

export default function App() {
  return (
    <UzbekScriptProvider>
      <AppContent />
    </UzbekScriptProvider>
  );
}
