import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/600.css';
import '@fontsource/source-serif-4/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { SiteAnalytics } from './features/analytics/SiteAnalytics';
import { ConfirmProvider } from './components/ConfirmDialog/ConfirmProvider';
import { ToastProvider } from './components/Toast/ToastProvider';
import { AuthProvider } from './features/auth/AuthContext';
import { PresenceProvider } from './features/auth/PresenceContext';
import { OutboxProvider } from './features/outbox/OutboxContext';
import { ExamProvider } from './features/exam/ExamContext';
import { ThemeProvider } from './features/themes/ThemeContext';
import { watchBrowserBottomInset } from './features/pwa/viewport';

watchBrowserBottomInset();

createRoot(document.getElementById('app')!).render(
    <StrictMode>
        <BrowserRouter>
            <ThemeProvider>
                <ToastProvider>
                    <ConfirmProvider>
                        <AuthProvider>
                            <PresenceProvider>
                                <OutboxProvider>
                                    <ExamProvider>
                                        <App />
                                    </ExamProvider>
                                </OutboxProvider>
                            </PresenceProvider>
                        </AuthProvider>
                    </ConfirmProvider>
                </ToastProvider>
            </ThemeProvider>
        </BrowserRouter>
        <SiteAnalytics />
    </StrictMode>,
);
