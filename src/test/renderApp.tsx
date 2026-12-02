import { render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ConfirmProvider } from '@/components/ConfirmDialog/ConfirmProvider';
import { ToastProvider } from '@/components/Toast/ToastProvider';
import { AuthProvider } from '@/features/auth/AuthContext';
import { PresenceProvider } from '@/features/auth/PresenceContext';
import { OutboxProvider } from '@/features/outbox/OutboxContext';
import { ExamProvider } from '@/features/exam/ExamContext';
import { ThemeProvider } from '@/features/themes/ThemeContext';

/** Provedores globais do app, na mesma ordem de src/main.tsx (sem o roteador). */
export function AppProviders({ children }: { children: ReactNode }) {
    return (
        <ThemeProvider>
            <ToastProvider>
                <ConfirmProvider>
                    <AuthProvider>
                        <PresenceProvider>
                            <OutboxProvider>
                                <ExamProvider>{children}</ExamProvider>
                            </OutboxProvider>
                        </PresenceProvider>
                    </AuthProvider>
                </ConfirmProvider>
            </ToastProvider>
        </ThemeProvider>
    );
}

export function renderWithProviders(ui: ReactElement, { route = '/' }: { route?: string } = {}) {
    return render(
        <MemoryRouter initialEntries={[route]}>
            <AppProviders>{ui}</AppProviders>
        </MemoryRouter>,
    );
}

/** Mostra a URL atual do MemoryRouter, para os testes de redirecionamento. */
export function LocationDisplay() {
    const location = useLocation();
    return <div data-testid="location">{location.pathname + location.search}</div>;
}
