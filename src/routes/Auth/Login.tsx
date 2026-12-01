import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import styles from './Auth.module.css';
import { AuthCard, FormAlert } from './AuthCard';
import { GoogleButton } from './GoogleButton';
import { safeNext, useFormErrors } from './formError';

const FIELDS = ['email' as const, 'senha' as const];

export default function Login() {
    const { login, syncFromStorage } = useAuth();
    const notify = useToast();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [loading, setLoading] = useState(false);
    const { errors, setErrors, showError, clearErrors } = useFormErrors(FIELDS);
    const next = params.get('next');

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        clearErrors();
        setLoading(true);
        try {
            await login(email.trim(), senha);
            notify('Bem-vindo de volta!', 'success');
            navigate(safeNext(next), { replace: true });
        } catch (error) {
            showError(error);
            setLoading(false);
        }
    };

    const googleSuccess = () => {
        syncFromStorage();
        notify('Bem-vindo!', 'success');
        navigate(safeNext(next), { replace: true });
    };

    const googleError = (error: unknown) => {
        const message = error instanceof Error && error.message
            ? error.message
            : 'Não foi possível entrar com o Google. Tente novamente.';
        setErrors({ form: message });
    };

    const registerLink = next ? `/cadastro?next=${encodeURIComponent(next)}` : '/cadastro';

    return (
        <AuthCard
            title="Acessar conta"
            subtitle="Entre para salvar seus resultados e acompanhar seu progresso."
            footer={<>
                <span>Ainda não tem conta? <Link to={registerLink}>Cadastre-se</Link></span>
                <Link to="/recuperar-senha">Esqueci minha senha</Link>
            </>}
        >
            <form className={styles.form} onSubmit={submit} onInput={clearErrors}>
                <FormAlert message={errors.form} />
                <TextField label="E-mail" type="email" autoComplete="email" placeholder="seuemail@exemplo.com" required
                    value={email} onChange={event => setEmail(event.target.value)} error={errors.email} />
                <TextField label="Senha" type="password" autoComplete="current-password" placeholder="••••••••" required
                    value={senha} onChange={event => setSenha(event.target.value)} error={errors.senha} />
                <Button type="submit" size="lg" block loading={loading} loadingLabel="Entrando...">Entrar</Button>
            </form>
            <GoogleButton onSuccess={googleSuccess} onError={googleError} />
        </AuthCard>
    );
}
