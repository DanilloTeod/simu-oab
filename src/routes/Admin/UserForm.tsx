import { useState, type FormEvent } from 'react';
import type { AdminUserInput } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useFormErrors } from '@/routes/Auth/formError';
import { useAdminAccess } from './access';
import styles from './Admin.module.css';

const FIELDS = ['nome' as const, 'email' as const, 'senha' as const];

interface Props {
    mode: 'create' | 'edit';
    initial?: { nome: string; email: string };
    /** Deve lançar o erro do servidor para ele aparecer no campo certo. */
    onSubmit(user: AdminUserInput): Promise<void>;
    label: string;
}

export function UserForm({ mode, initial, onSubmit, label }: Props) {
    const [nome, setNome] = useState(initial?.nome ?? '');
    const [email, setEmail] = useState(initial?.email ?? '');
    const [senha, setSenha] = useState('');
    const [isAdmin, setIsAdmin] = useState(false);
    const [loading, setLoading] = useState(false);
    const { errors, showError, clearErrors } = useFormErrors(FIELDS);
    const creating = mode === 'create';
    // Só owners criam contas de administrador.
    const canCreateAdmin = useAdminAccess().owner;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        clearErrors();
        const user: AdminUserInput = { nome: nome.trim(), email: email.trim() };
        if (creating) Object.assign(user, { senha, is_admin: isAdmin });
        else if (senha) user.senha = senha;
        setLoading(true);
        try {
            await onSubmit(user);
            if (creating) {
                setNome('');
                setEmail('');
                setIsAdmin(false);
            }
            setSenha('');
        } catch (error) {
            showError(error, creating ? 'Não foi possível criar a conta.' : 'Não foi possível atualizar os dados da conta.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form className={styles.userForm} onSubmit={submit} onInput={clearErrors} aria-label={label}>
            <TextField label="Nome" maxLength={120} autoComplete={creating ? 'name' : 'off'} required value={nome} onChange={event => setNome(event.target.value)} error={errors.nome} />
            <TextField label="E-mail" type="email" maxLength={150} autoComplete={creating ? 'email' : 'off'} required value={email} onChange={event => setEmail(event.target.value)} error={errors.email} />
            <TextField
                label={creating ? 'Senha inicial' : 'Nova senha (opcional)'}
                type="password"
                minLength={8}
                autoComplete="new-password"
                required={creating}
                value={senha}
                onChange={event => setSenha(event.target.value)}
                error={errors.senha}
            />
            {creating && canCreateAdmin && (
                <label className={styles.checkbox}>
                    <input type="checkbox" checked={isAdmin} onChange={event => setIsAdmin(event.target.checked)} />
                    Criar como administrador
                </label>
            )}
            {errors.form && <p className={styles.formError} role="alert">{errors.form}</p>}
            <div className={styles.formActions}>
                <Button type="submit" variant={creating ? 'primary' : 'secondary'} loading={loading} loadingLabel={creating ? 'Criando...' : 'Salvando...'}>
                    {creating ? 'Criar conta' : 'Salvar alterações'}
                </Button>
            </div>
        </form>
    );
}
