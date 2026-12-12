import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout/AppLayout';
import AccountLayout from './Account/AccountLayout';
import History from './Account/History';
import Password from './Account/Password';
import { MyData } from './Account/MyData';
import Preferences from './Account/Preferences';
import Profile from './Account/Profile';
import Stats from './Account/Stats';
import Admin from './Admin/Admin';
import ForgotPassword from './Auth/ForgotPassword';
import Login from './Auth/Login';
import Register from './Auth/Register';
import ResetPassword from './Auth/ResetPassword';
import EmailNotices from './EmailNotices';
import Exam from './Exam/Exam';
import { LegacyResetRedirect, RequireAdmin, RequireAuth } from './guards';
import Home from './Home/Home';
import AuthorialSetup from './Authorial/AuthorialSetup';
import AuthorialSessionPage from './Authorial/AuthorialSessionPage';
import Privacy from './Legal/Privacy';
import Terms from './Legal/Terms';
import NotFound from './NotFound';
import Novidades from './Novidades/Novidades';
import { pageTitle } from './pageTitle';
import Result from './Result/Result';

/** Cada tela nova começa do topo, como numa navegação comum. */
function ScrollToTop() {
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);
    return null;
}

/** Atualiza o título da aba a cada troca de tela. */
function DocumentTitle() {
    const { pathname } = useLocation();
    useEffect(() => {
        document.title = pageTitle(pathname);
    }, [pathname]);
    return null;
}

/** Mapa de URLs do app. A prova usa layout próprio, fora do menu lateral. */
export function AppRoutes() {
    return (
        <>
        <ScrollToTop />
        <DocumentTitle />
        <Routes>
            <Route path="/simulado" element={<Exam />} />
            <Route element={<AppLayout />}>
                <Route index element={<LegacyResetRedirect><Home /></LegacyResetRedirect>} />
                <Route path="resultado" element={<Result />} />
                <Route path="ineditas" element={<AuthorialSetup />} />
                <Route path="ineditas/sessao/:id" element={<RequireAuth><AuthorialSessionPage /></RequireAuth>} />
                <Route path="entrar" element={<Login />} />
                <Route path="cadastro" element={<Register />} />
                <Route path="recuperar-senha" element={<ForgotPassword />} />
                <Route path="redefinir-senha" element={<ResetPassword />} />
                <Route path="conta" element={<RequireAuth><AccountLayout /></RequireAuth>}>
                    <Route index element={<Navigate to="estatisticas" replace />} />
                    <Route path="estatisticas" element={<Stats />} />
                    <Route path="historico" element={<History />} />
                    <Route path="perfil" element={<Profile />} />
                    <Route path="preferencias" element={<Preferences />} />
                    <Route path="senha" element={<><Password /><MyData /></>} />
                </Route>
                <Route path="privacidade" element={<Privacy />} />
                <Route path="avisos" element={<EmailNotices />} />
                <Route path="termos" element={<Terms />} />
                <Route path="novidades" element={<Novidades />} />
                <Route path="admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
                <Route path="*" element={<NotFound />} />
            </Route>
        </Routes>
        </>
    );
}
