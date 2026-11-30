import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '@/api/auth';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import styles from './Auth.module.css';
import { AuthCard, ShowPasswords } from './AuthCard';

export default function ResetPassword() {
    const notify = useToast();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const token = params.get('reset_token');
    const [senha, setSenha] = useState('');
    const [confirmacao, setConfirmacao] = useState('');
    const [mismatch, setMismatch] = useState<string | null>(null);
    const [show, setShow] = useState(false);
    const [loading, setLoading] = useState(false);

    if (!token) {
        return (
            <AuthCard
                title="Link inválido"
                subtitle="Este link de recuperação está incompleto ou expirou. Peça um novo para criar sua senha."
                footer={<Link to="/recuperar-senha">Solicitar outro link</Link>}
            />
        );
    }

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (senha !== confirmacao) {
            setMismatch('As senhas não conferem.');
            return;
        }
        setLoading(true);
        try {
            await resetPassword(token, senha);
            notify('Senha redefinida. Entre com sua nova senha.', 'success');
            navigate('/entrar', { replace: true });
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível redefinir a senha.', 'error');
            setLoading(false);
        }
    };

    const type = show ? 'text' : 'password';
    return (
        <AuthCard
            title="Criar nova senha"
            subtitle="Escolha uma senha com pelo menos 8 caracteres."
            footer={<Link to="/recuperar-senha">Solicitar outro link</Link>}
        >
            <form className={styles.form} onSubmit={submit} onInput={() => setMismatch(null)}>
                <TextField label="Nova senha" type={type} autoComplete="new-password" minLength={8} required
                    value={senha} onChange={event => setSenha(event.target.value)} />
                <TextField label="Confirmar nova senha" type={type} autoComplete="new-password" minLength={8} required
                    value={confirmacao} onChange={event => setConfirmacao(event.target.value)} error={mismatch} />
                <ShowPasswords checked={show} onChange={setShow} />
                <Button type="submit" size="lg" block loading={loading} loadingLabel="Redefinindo...">Redefinir senha</Button>
            </form>
        </AuthCard>
    );
}
