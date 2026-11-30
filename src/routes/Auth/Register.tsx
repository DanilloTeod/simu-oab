import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { register } from '@/api/auth';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import styles from './Auth.module.css';
import { AuthCard, FormAlert, ShowPasswords } from './AuthCard';
import { useFormErrors } from './formError';

const FIELDS = ['nome' as const, 'email' as const, 'senha' as const];

export default function Register() {
    const notify = useToast();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const [form, setForm] = useState({ nome: '', email: '', senha: '', confirmacao: '' });
    const [show, setShow] = useState(false);
    const [loading, setLoading] = useState(false);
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
            await register(form.nome.trim(), form.email.trim(), form.senha);
            notify('Conta criada. Agora entre com seu email e senha.', 'success');
            navigate(loginLink);
        } catch (error) {
            showError(error, 'Não foi possível criar a conta.');
            setLoading(false);
        }
    };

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
                <Button type="submit" size="lg" block loading={loading} loadingLabel="Criando conta...">Criar minha conta</Button>
            </form>
        </AuthCard>
    );
}
