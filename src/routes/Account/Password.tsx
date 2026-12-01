import { useState, type FormEvent } from 'react';
import { updateProfile } from '@/api/auth';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { ShowPasswords } from '@/routes/Auth/AuthCard';
import { useFormErrors } from '@/routes/Auth/formError';
import styles from './Account.module.css';
import { SettingsGroup } from './SettingsGroup';

const FIELDS = ['senhaAtual' as const, 'senha' as const];
const EMPTY = { atual: '', nova: '', confirmacao: '' };

export default function Password() {
    const notify = useToast();
    const [form, setForm] = useState(EMPTY);
    const [show, setShow] = useState(false);
    const [loading, setLoading] = useState(false);
    const { errors, setErrors, showError, clearErrors } = useFormErrors(FIELDS);

    const field = (name: keyof typeof EMPTY) => ({
        value: form[name],
        onChange: (event: { target: { value: string } }) => setForm(current => ({ ...current, [name]: event.target.value })),
    });

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        clearErrors();
        if (form.nova !== form.confirmacao) {
            setErrors({ confirmacao: 'As novas senhas não conferem.' });
            return;
        }
        if (form.nova === form.atual) {
            setErrors({ senha: 'A nova senha deve ser diferente da senha atual.' });
            return;
        }
        setLoading(true);
        try {
            await updateProfile({ senha_atual: form.atual, nova_senha: form.nova });
            notify('Senha alterada com sucesso.', 'success');
            setForm(EMPTY);
        } catch (error) {
            showError(error, 'Não foi possível alterar a senha.');
        } finally {
            setLoading(false);
        }
    };

    const type = show ? 'text' : 'password';
    return (
        <SettingsGroup
            id="password-title"
            title="Senha"
            description="Use pelo menos 8 caracteres e evite senhas óbvias. Ao trocar, os outros dispositivos precisarão entrar novamente."
        >
            <form className={styles.inlineForm} onSubmit={submit} onInput={clearErrors}>
                <TextField label="Senha atual" type={type} autoComplete="current-password" required {...field('atual')} error={errors.senhaAtual} />
                <div className={styles.fieldPair}>
                    <TextField label="Nova senha" type={type} autoComplete="new-password" minLength={8} maxLength={128} required {...field('nova')} error={errors.senha} />
                    <TextField label="Confirme a nova senha" type={type} autoComplete="new-password" minLength={8} maxLength={128} required
                        {...field('confirmacao')} error={errors.confirmacao} />
                </div>
                {errors.form && <p className={styles.formError} role="alert">{errors.form}</p>}
                <ShowPasswords checked={show} onChange={setShow} />
                <div className={styles.formActions}>
                    <Button type="submit" loading={loading} loadingLabel="Salvando...">Alterar senha</Button>
                </div>
            </form>
        </SettingsGroup>
    );
}
