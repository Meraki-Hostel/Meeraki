import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { roleHome, useSession } from '@/app/providers/SessionProvider';
import type { Role } from '@/types/domain';
import { BrandMark } from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/Button';

/** Shown until the saved session has been checked, with a way to retry if the server can't be reached. */
export function Splash() {
  const { offline, retry } = useSession();
  if (offline) {
    return (
      <div className="grid min-h-dvh place-items-center bg-ivory px-6">
        <main role="alert" className="max-w-md text-center">
          <BrandMark className="mx-auto mb-6 h-10" />
          <h1 className="font-display text-2xl font-semibold text-espresso">Can't reach StayPookie</h1>
          <p className="mb-6 mt-3 text-sm text-bark">We couldn't check your sign-in. Check your connection and try again.</p>
          <Button onClick={retry}>Try again</Button>
        </main>
      </div>
    );
  }
  return (
    <div className="grid min-h-dvh place-items-center bg-ivory" role="status" aria-label="Loading StayPookie">
      <div className="flex flex-col items-center gap-3">
        <BrandMark className="h-10 animate-pulse" />
        <p className="text-sm text-dust">Opening StayPookie…</p>
      </div>
    </div>
  );
}

/** Frontend-only guard — demonstration, not security. Backend must enforce authorization. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children?: ReactNode }) {
  const { ready, user } = useSession();
  const location = useLocation();
  if (!ready) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace state={{ attempted: location.pathname }} />;
  return children ? <>{children}</> : <Outlet />;
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { ready, user } = useSession();
  if (!ready) return <Splash />;
  if (user) return <Navigate to={roleHome(user.role)} replace />;
  return <>{children}</>;
}

export function RootRedirect() {
  const { ready, user } = useSession();
  if (!ready) return <Splash />;
  return <Navigate to={user ? roleHome(user.role) : '/login'} replace />;
}
