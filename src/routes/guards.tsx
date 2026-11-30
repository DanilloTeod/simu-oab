import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';

function loginRedirect(pathname: string, search: string) {
    return `/entrar?next=${encodeURIComponent(pathname + search)}`;
}

export function RequireAuth({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const location = useLocation();
    if (!user) return <Navigate to={loginRedirect(location.pathname, location.search)} replace />;
    return children;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const location = useLocation();
    if (!user) return <Navigate to={loginRedirect(location.pathname, location.search)} replace />;
    if (!user.isAdmin) return <Navigate to="/" replace />;
    return children;
}

/** Links antigos de recuperação de senha apontavam para /?reset_token=... */
export function LegacyResetRedirect({ children }: { children: ReactNode }) {
    const location = useLocation();
    const token = new URLSearchParams(location.search).get('reset_token');
    if (token) return <Navigate to={`/redefinir-senha?reset_token=${encodeURIComponent(token)}`} replace />;
    return children;
}
