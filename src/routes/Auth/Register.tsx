import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { confirmRegistration, register, resendRegistrationCode } from '@/api/auth';
import { ApiError } from '@/api/client';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import styles from './Auth.module.css';
import { AuthCard, FormAlert, ShowPasswords } from './AuthCard';
import { safeNext, useFormErrors } from './formError';

const FIELDS = ['nome' as const, 'email' as const, 'senha' as const];
const RESEND_INTERVAL = 60;

export default function Register() {
    const notify = useToast();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const [form, setForm] = useState({ nome: '', email: '', senha: '', confirmacao: '' });
    const [show, setShow] = useState(false);
    const [loading, setLoading] = useState(false);
    /** Email para onde o código foi enviado; com ele preenchido, a tela pede o código. */
    const [pendingEmail, setPendingEmail] = useState<string | null>(null);
    const { errors, setErrors, showError, clearErrors } = useFormErrors(FIELDS);
    const next = params.get('next');
    const loginLink = next ? `/entrar?next=${encodeURIComponent(next)}` : '/entrar';

    const field = (name: keyof typeof form) => ({
        value: form[name],
        onChange: (event: { target: { value: string } }) => setForm(current => ({ ...current, [name]: event.target.value })),
    });

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        clearErrors();
        if (form.senha !== form.confirmacao) {
            setErrors({ confirmacao: 'As senhas não conferem.' });
            return;
        }
        setLoading(true);
        try {
            const result = await register(form.nome.trim(), form.email.trim(), form.senha);
            if (result.verificacao_pendente) {
                setPendingEmail(result.email ?? form.email.trim().toLowerCase());
                setLoading(false);
                return;
            }
            notify('Conta criada. Agora entre com seu email e senha.', 'success');
            navigate(loginLink);
        } catch (error) {
            showError(error, 'Não foi possível criar a conta.');
            setLoading(false);
        }
    };

    if (pendingEmail) {
        return (
            <ConfirmCode
                email={pendingEmail}
                next={next}
                onChangeEmail={() => setPendingEmail(null)}
            />
        );
    }

    const type = show ? 'text' : 'password';
    return (
        <AuthCard
            title="Criar conta"
            subtitle="Cadastre-se para acompanhar seu desempenho no simulado OAB."
            footer={<span>Já possui uma conta? <Link to={loginLink}>Fazer login</Link></span>}
        >
            <form className={styles.form} onSubmit={submit} onInput={clearErrors}>
                <FormAlert message={errors.form} />
                <TextField label="Nome completo" autoComplete="name" placeholder="Seu nome" required {...field('nome')} error={errors.nome} />
                <TextField label="E-mail" type="email" autoComplete="email" placeholder="seuemail@exemplo.com" required {...field('email')} error={errors.email} />
                <TextField label="Senha" type={type} autoComplete="new-password" placeholder="Crie uma senha" minLength={8} required
                    hint="Pelo menos 8 caracteres." {...field('senha')} error={errors.senha} />
                <TextField label="Confirmar senha" type={type} autoComplete="new-password" minLength={8} required
                    {...field('confirmacao')} error={errors.confirmacao} />
                <ShowPasswords checked={show} onChange={setShow} />
                <Button type="submit" size="lg" block loading={loading} loadingLabel="Enviando código...">Criar minha conta</Button>
                <p className={styles.legal}>
                    Ao criar a conta, você concorda com os <Link to="/termos">Termos de uso</Link> e
                    com a <Link to="/privacidade">Política de privacidade</Link>.
                </p>
            </form>
        </AuthCard>
    );
}

function ConfirmCode({ email, next, onChangeEmail }: { email: string; next: string | null; onChangeEmail(): void }) {
    const notify = useToast();
    const navigate = useNavigate();
    const { syncFromStorage } = useAuth();
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [wait, setWait] = useState(RESEND_INTERVAL);

    useEffect(() => {
        if (wait <= 0) return;
        const timer = setTimeout(() => setWait(current => current - 1), 1000);
        return () => clearTimeout(timer);
    }, [wait]);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        if (code.length !== 6) {
            setError('Digite os 6 números do código.');
            return;
        }
        setLoading(true);
        try {
            await confirmRegistration(email, code);
            syncFromStorage();
            notify('Conta confirmada. Bem-vindo!', 'success');
            navigate(safeNext(next), { replace: true });
        } catch (erro) {
            setError(erro instanceof Error && erro.message ? erro.message : 'Não foi possível confirmar o código.');
            setLoading(false);
        }
    };

    const resend = async () => {
        setError(null);
        setResending(true);
        try {
            await resendRegistrationCode(email);
            notify('Enviamos um novo código para o seu email.', 'success');
            setCode('');
            setWait(RESEND_INTERVAL);
        } catch (erro) {
            if (erro instanceof ApiError && erro.status === 429) {
                const seconds = Number(/(\d+) segundos/.exec(erro.message)?.[1]);
                setWait(Number.isFinite(seconds) && seconds > 0 ? seconds : RESEND_INTERVAL);
            }
            setError(erro instanceof Error && erro.message ? erro.message : 'Não foi possível reenviar o código.');
        } finally {
            setResending(false);
        }
    };

    return (
        <AuthCard
            title="Confirme seu email"
            subtitle={`Enviamos um código de 6 números para ${email}. Ele vale por 15 minutos. Confira também a caixa de spam.`}
            footer={<>
                <Button variant="ghost" onClick={resend} disabled={wait > 0} loading={resending} loadingLabel="Reenviando...">
                    {wait > 0 ? `Reenviar código em ${wait}s` : 'Reenviar código'}
                </Button>
                <Button variant="ghost" onClick={onChangeEmail}>Corrigir meus dados</Button>
            </>}
        >
            <form className={styles.form} onSubmit={submit}>
                <TextField
                    label="Código de confirmação"
                    className={styles.code}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    autoFocus
                    required
                    value={code}
                    onChange={event => {
                        setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                        setError(null);
                    }}
                    error={error}
                />
                <Button type="submit" size="lg" block loading={loading} loadingLabel="Confirmando...">Confirmar e entrar</Button>
            </form>
        </AuthCard>
    );
}
