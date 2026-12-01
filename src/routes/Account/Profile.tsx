import { useState, type FormEvent } from 'react';
import { getProfile, updateProfile } from '@/api/auth';
import type { Profile as ProfileData } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { ShowPasswords } from '@/routes/Auth/AuthCard';
import { useFormErrors } from '@/routes/Auth/formError';
import styles from './Account.module.css';
import { SectionError, SectionLoading } from './SectionStatus';
import { SettingsGroup } from './SettingsGroup';
import { useSection } from './useSection';

const NAME_FIELDS = ['nome' as const];
const EMAIL_FIELDS = ['email' as const, 'senhaAtual' as const, 'senha' as const];

/** Trocar o nome não pede senha: não muda o acesso à conta. */
function NameForm({ initial }: { initial: string }) {
    const notify = useToast();
    const { syncFromStorage } = useAuth();
    const [saved, setSaved] = useState(initial);
    const [nome, setNome] = useState(initial);
    const [loading, setLoading] = useState(false);
    const { errors, showError, clearErrors } = useFormErrors(NAME_FIELDS);
    const changed = nome.trim() !== '' && nome.trim() !== saved;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!changed) return;
        clearErrors();
        setLoading(true);
        try {
            const data = await updateProfile({ nome: nome.trim() });
            const next = data.estudante?.nome ?? nome.trim();
            setSaved(next);
            setNome(next);
            syncFromStorage();
            notify('Nome atualizado.', 'success');
        } catch (error) {
            showError(error, 'Não foi possível atualizar o nome.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form className={styles.inlineForm} onSubmit={submit} onInput={clearErrors}>
            <TextField label="Nome" maxLength={120} autoComplete="name" required value={nome}
                onChange={event => setNome(event.target.value)} error={errors.nome} />
            <div className={styles.formActions}>
                {changed && <Button variant="ghost" onClick={() => { setNome(saved); clearErrors(); }}>Cancelar</Button>}
                <Button type="submit" disabled={!changed} loading={loading} loadingLabel="Salvando...">Salvar nome</Button>
            </div>
        </form>
    );
}

/** Trocar o e-mail muda o login, então pede a senha atual (só quando o e-mail mudou). */
function EmailForm({ initial }: { initial: string }) {
    const notify = useToast();
    const { syncFromStorage } = useAuth();
    const [saved, setSaved] = useState(initial);
    const [email, setEmail] = useState(initial);
    const [senhaAtual, setSenhaAtual] = useState('');
    const [show, setShow] = useState(false);
    const [loading, setLoading] = useState(false);
    const { errors, showError, clearErrors } = useFormErrors(EMAIL_FIELDS);
    const changed = email.trim() !== '' && email.trim().toLowerCase() !== saved.toLowerCase();

    const cancel = () => {
        setEmail(saved);
        setSenhaAtual('');
        clearErrors();
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!changed) return;
        clearErrors();
        setLoading(true);
        try {
            const data = await updateProfile({ email: email.trim(), senha_atual: senhaAtual });
            const next = data.estudante?.email ?? email.trim().toLowerCase();
            setSaved(next);
            setEmail(next);
            setSenhaAtual('');
            syncFromStorage();
            notify('E-mail atualizado.', 'success');
        } catch (error) {
            showError(error, 'Não foi possível atualizar o e-mail.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form className={styles.inlineForm} onSubmit={submit} onInput={clearErrors}>
            <TextField label="E-mail" type="email" maxLength={150} autoComplete="email" required value={email}
                onChange={event => setEmail(event.target.value)} error={errors.email} />
            {changed && (
                <div className={styles.confirmBox}>
                    <TextField label="Senha atual" type={show ? 'text' : 'password'} autoComplete="current-password" required
                        hint="Para trocar o e-mail de acesso, confirme sua senha. Entrou com o Google? Crie uma senha em “Esqueci minha senha” na tela de login."
                        value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} error={errors.senhaAtual ?? errors.senha} />
                    <ShowPasswords checked={show} onChange={setShow} />
                </div>
            )}
            {errors.form && <p className={styles.formError} role="alert">{errors.form}</p>}
            <div className={styles.formActions}>
                {changed && <Button variant="ghost" onClick={cancel}>Cancelar</Button>}
                <Button type="submit" disabled={!changed} loading={loading} loadingLabel="Salvando...">Salvar e-mail</Button>
            </div>
        </form>
    );
}

function ProfileForms({ profile }: { profile: ProfileData }) {
    return (
        <>
            <SettingsGroup id="name-title" title="Nome" description="É como você aparece no menu e no site. Pode trocar quando quiser, sem senha.">
                <NameForm initial={profile.nome} />
            </SettingsGroup>
            <SettingsGroup id="email-title" title="E-mail" description="Usado para entrar e para recuperar a senha.">
                <EmailForm initial={profile.email} />
            </SettingsGroup>
        </>
    );
}

export default function Profile() {
    const [state, retry] = useSection(getProfile);
    if (state.status === 'loading') return <SectionLoading text="Carregando seus dados..." />;
    if (state.status === 'error') return <SectionError message={state.message} onRetry={retry} />;
    return <ProfileForms profile={state.data} />;
}
