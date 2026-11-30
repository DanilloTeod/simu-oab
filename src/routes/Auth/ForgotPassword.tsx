import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '@/api/auth';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import styles from './Auth.module.css';
import { AuthCard } from './AuthCard';

export default function ForgotPassword() {
    const notify = useToast();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setLoading(true);
        try {
            await requestPasswordReset(email.trim());
            notify('Se o e-mail estiver cadastrado, você receberá instruções para redefinir a senha.', 'success');
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível solicitar a recuperação agora.', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthCard
            title="Recuperar senha"
            subtitle="Informe seu e-mail. Se houver uma conta com esse endereço, enviaremos um link para criar uma nova senha."
            footer={<Link to="/entrar">Voltar ao login</Link>}
        >
            <form className={styles.form} onSubmit={submit}>
                <TextField label="E-mail" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
                <Button type="submit" size="lg" block loading={loading} loadingLabel="Enviando...">Enviar link de recuperação</Button>
            </form>
        </AuthCard>
    );
}
