import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  auth,
  redirectResultPromise,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
} from './firebase';
import { ensureUserProfile } from './services/firestoreService';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/ui/ToastProvider';
import { LandingPage } from './components/LandingPage';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentSurveyPortal } from './components/StudentSurveyPortal';

interface StudentPortalState {
  active: boolean;
  joinCode: string;
  accessCode: string;
  isKiosk: boolean;
  openedFromTeacher: boolean;
  openedFromLanding: boolean;
}

export interface AuthErrorState {
  message: string;
  code?: string;
  suggestRedirectOrNewTab?: boolean;
}

function readDeepLinkParams(): {
  isStudentRoute: boolean;
  joinCode: string;
  accessCode: string;
} {
  if (typeof window === 'undefined') {
    return { isStudentRoute: false, joinCode: '', accessCode: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const joinCode = (params.get('join') || '').trim();
  const accessCode = (params.get('code') || '').trim();
  const isStudentRoute =
    window.location.pathname.startsWith('/student') ||
    params.get('mode') === 'student' ||
    Boolean(joinCode);
  return {
    isStudentRoute,
    joinCode,
    accessCode,
  };
}

function formatAuthError(err: unknown): AuthErrorState {
  const code = (err as { code?: string })?.code || '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        message:
          '브라우저 또는 미리보기 창에서 Google 로그인 팝업이 차단되었습니다. 브라우저 팝업을 허용하거나 아래 버튼으로 새 탭 또는 현재 창에서 로그인해 주세요.',
        suggestRedirectOrNewTab: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Google 로그인 창이 완료 전에 닫혔습니다. 다시 시도해 주세요.',
        suggestRedirectOrNewTab: false,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: '이전 로그인 요청이 취소되었습니다. 버튼을 한 번만 눌러 다시 시도해 주세요.',
        suggestRedirectOrNewTab: false,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `현재 접속 도메인(${hostname})이 Firebase 인증 허용 도메인에 등록되지 않았습니다. Firebase Console > Authentication > Settings > Authorized domains에 도메인을 추가해 주세요.`,
        suggestRedirectOrNewTab: true,
      };
    case 'auth/web-storage-unsupported':
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message:
          '현재 브라우저 환경(또는 임베디드 미리보기)에서 서드파티 쿠키·저장소가 제한되어 로그인 창이 열리지 않습니다. 새 탭에서 앱을 열어 로그인해 주세요.',
        suggestRedirectOrNewTab: true,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: '네트워크 연결 문제로 Google 로그인 서버에 연결하지 못했습니다. 인터넷 상태를 확인해 주세요.',
        suggestRedirectOrNewTab: false,
      };
    default:
      return {
        code: code || 'unknown',
        message:
          'Google 로그인 창을 여는 중 문제가 발생했습니다. 미리보기 환경이라면 새 탭에서 열어 로그인하거나 현재 창 리디렉션 로그인을 시도해 주세요.',
        suggestRedirectOrNewTab: true,
      };
  }
}

function AppContent() {
  const initialDeepLink = readDeepLinkParams();

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorState | null>(null);

  const [studentPortal, setStudentPortal] = useState<StudentPortalState>({
    active: initialDeepLink.isStudentRoute,
    joinCode: initialDeepLink.joinCode,
    accessCode: initialDeepLink.accessCode,
    isKiosk: false,
    openedFromTeacher: false,
    openedFromLanding: false,
  });

  useEffect(() => {
    const handlePopState = () => {
      const next = readDeepLinkParams();
      setStudentPortal({
        active: next.isStudentRoute,
        joinCode: next.joinCode,
        accessCode: next.accessCode,
        isKiosk: false,
        openedFromTeacher: false,
        openedFromLanding: false,
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    // Wait for proactive redirect check / popup resolver warm-up
    void redirectResultPromise;

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setSigningIn(false);
        setAuthError(null);
      }
      if (nextUser && nextUser.emailVerified) {
        try {
          await ensureUserProfile(nextUser);
        } catch {
          // Non-fatal profile sync error logged inside handleFirestoreError
        }
      }
    });
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    if (signingIn) return;

    // Trigger signInWithPopup synchronously at the start of the click handler
    // to preserve the browser's transient user-activation gesture for window.open.
    const popupPromise = signInWithGooglePopup();
    setSigningIn(true);
    setAuthError(null);

    try {
      await popupPromise;
    } catch (err) {
      console.error('Google Sign-In popup error:', err);
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignInRedirect = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      console.error('Google Sign-In redirect error:', err);
      setAuthError(formatAuthError(err));
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setStudentPortal({
      active: false,
      joinCode: '',
      accessCode: '',
      isKiosk: false,
      openedFromTeacher: false,
      openedFromLanding: false,
    });
  };

  const handleOpenStudentFromLanding = () => {
    const nextUrl = `${window.location.pathname === '/student' ? '/' : window.location.pathname}?mode=student`;
    window.history.pushState({}, '', nextUrl);
    setStudentPortal({
      active: true,
      joinCode: '',
      accessCode: '',
      isKiosk: false,
      openedFromTeacher: false,
      openedFromLanding: true,
    });
  };

  const handleExitStudentToLanding = () => {
    const basePath = window.location.pathname.startsWith('/student')
      ? '/'
      : window.location.pathname;
    window.history.pushState({}, '', basePath);
    setStudentPortal({
      active: false,
      joinCode: '',
      accessCode: '',
      isKiosk: false,
      openedFromTeacher: false,
      openedFromLanding: false,
    });
  };

  const handleExitStudentToTeacher = () => {
    if (window.location.search || window.location.pathname.startsWith('/student')) {
      window.history.replaceState({}, '', '/');
    }
    setStudentPortal({
      active: false,
      joinCode: '',
      accessCode: '',
      isKiosk: false,
      openedFromTeacher: false,
      openedFromLanding: false,
    });
  };

  // Dedicated Student Entry Window: rendered immediately WITHOUT requiring Google login
  if (studentPortal.active) {
    return (
      <StudentSurveyPortal
        initialJoinCode={studentPortal.joinCode}
        initialAccessCode={studentPortal.accessCode}
        isKioskMode={studentPortal.isKiosk}
        standaloneMode={!studentPortal.openedFromTeacher && !studentPortal.isKiosk}
        onExitToTeacher={
          user && studentPortal.openedFromTeacher ? handleExitStudentToTeacher : undefined
        }
        onExitToLanding={
          !studentPortal.openedFromTeacher && studentPortal.openedFromLanding
            ? handleExitStudentToLanding
            : undefined
        }
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#E5E7EB] flex items-center justify-center p-6">
        <div className="bento-card px-8 py-7 flex flex-col items-center gap-3.5 text-center">
          <div className="w-12 h-12 rounded-[16px] bg-[#18181B] flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(24,24,27,0.45)]">
            <Loader2 className="w-5 h-5 text-lime-400 animate-spin" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-bold tracking-tight text-zinc-900">7942 친구사이</p>
            <p className="text-xs text-zinc-500">인증 상태를 확인하는 중입니다...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingPage
        onSignIn={handleSignIn}
        onSignInRedirect={handleSignInRedirect}
        onOpenStudentEntry={handleOpenStudentFromLanding}
        authError={authError}
        signingIn={signingIn}
      />
    );
  }

  return (
    <TeacherDashboard
      user={user}
      onSignOut={handleSignOut}
      onOpenStudentPortal={(joinCode = '', accessCode = '', isKiosk = false) =>
        setStudentPortal({
          active: true,
          joinCode,
          accessCode,
          isKiosk,
          openedFromTeacher: true,
          openedFromLanding: false,
        })
      }
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ErrorBoundary>
  );
}
