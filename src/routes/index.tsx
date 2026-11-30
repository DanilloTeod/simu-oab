import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout/AppLayout';
import AccountLayout from './Account/AccountLayout';
import History from './Account/History';
import Password from './Account/Password';
import Profile from './Account/Profile';
import Stats from './Account/Stats';
import Admin from './Admin/Admin';
import ForgotPassword from './Auth/ForgotPassword';
import Login from './Auth/Login';
import Register from './Auth/Register';
import ResetPassword from './Auth/ResetPassword';
import Exam from './Exam/Exam';
import { LegacyResetRedirect, RequireAdmin, RequireAuth } from './guards';
import Home from './Home/Home';
import NotFound from './NotFound';
import Result from './Result/Result';

/** Mapa de URLs do app. A prova usa layout próprio, fora do menu lateral. */
export function AppRoutes() {
    return (
        <Routes>
            <Route path="/simulado" element={<Exam />} />
            <Route element={<AppLayout />}>
                <Route index element={<LegacyResetRedirect><Home /></LegacyResetRedirect>} />
                <Route path="resultado" element={<Result />} />
                <Route path="entrar" element={<Login />} />
                <Route path="cadastro" element={<Register />} />
                <Route path="recuperar-senha" element={<ForgotPassword />} />
                <Route path="redefinir-senha" element={<ResetPassword />} />
                <Route path="conta" element={<RequireAuth><AccountLayout /></RequireAuth>}>
                    <Route index element={<Navigate to="estatisticas" replace />} />
                    <Route path="estatisticas" element={<Stats />} />
                    <Route path="historico" element={<History />} />
                    <Route path="perfil" element={<Profile />} />
                    <Route path="senha" element={<Password />} />
                </Route>
                <Route path="admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
                <Route path="*" element={<NotFound />} />
            </Route>
        </Routes>
    );
}
