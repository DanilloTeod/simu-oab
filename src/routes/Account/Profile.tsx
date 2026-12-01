import { useState, type FormEvent } from 'react';
import { getProfile, updateProfile } from '@/api/auth';
import type { Profile as ProfileData } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { useTheme } from '@/features/themes/ThemeContext';
import { ShowPasswords } from '@/routes/Auth/AuthCard';
import { useFormErrors } from '@/routes/Auth/formError';
import styles from './Account.module.css';
import { NotificationSettings } from './NotificationSettings';
import { PanelHeading, SectionError, SectionLoading } from './SectionStatus';
import { useSection } from './useSection';

const FIELDS = ['nome' as const, 'email' as const, 'senhaAtual' as const, 'senha' as const];

function ProfileForm({ profile }: { profile: ProfileData }) {
    const notify = useToast();
    const { syncFromStorage } = useAuth();
    const [nome, setNome] = useState(profile.nome);
    const [email, setEmail] = useState(profile.email);
    const [senhaAtual, setSenhaAtual] = useState('');
    const [show, setShow] = useState(false);
    const [loading, setLoading] = useState(false);
    const { errors, showError, clearErrors } = useFormErrors(FIELDS);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        clearErrors();
        setLoading(true);
        try {
            await updateProfile({ nome: nome.trim(), email: email.trim(), senha_atual: senhaAtual });
            notify('Seus dados foram atualizados.', 'success');
            setSenhaAtual('');
            syncFromStorage();
        } catch (error) {
            showError(error, 'Não foi possível atualizar sua conta.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form className={styles.form} onSubmit={submit} onInput={clearErrors}>
            <TextField label="Nome" maxLength={120} autoComplete="name" required value={nome} onChange={event => setNome(event.target.value)} error={errors.nome} />
            <TextField label="E-mail" type="email" maxLength={150} autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} error={errors.email} />
            <TextField label="Senha atual" type={show ? 'text' : 'password'} autoComplete="current-password" required
                value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} error={errors.senhaAtual ?? errors.senha} />
            {errors.form && <p className={styles.formError} role="alert">{errors.form}</p>}
            <ShowPasswords checked={show} onChange={setShow} />
            <Button type="submit" loading={loading} loadingLabel="Salvando...">Salvar alterações</Button>
        </form>
    );
}

function ThemeChooser() {
    const { theme, available, setTheme, font, fonts, setFont } = useTheme();
    return (
        <section className={styles.block} aria-labelledby="theme-title">
            <h3 id="theme-title" className={styles.blockTitle}>Tema do site</h3>
            <div className={styles.themes} role="radiogroup" aria-labelledby="theme-title">
                {available.map(item => (
                    <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={theme === item.id}
                        className={`${styles.themeOption} ${theme === item.id ? styles.themeActive : ''}`}
                        onClick={() => setTheme(item.id)}
                    >
                        <span
                            className={styles.themeSwatch}
                            style={{ background: `linear-gradient(135deg, ${item.swatch[0]} 50%, ${item.swatch[1]} 50%)` }}
                            aria-hidden="true"
                        />
                        {item.label}
                    </button>
                ))}
            </div>
            <h3 id="font-title" className={styles.blockTitle}>Fonte do texto</h3>
            <div className={styles.themes} role="radiogroup" aria-labelledby="font-title">
                {fonts.map(item => (
                    <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={font === item.id}
                        className={`${styles.themeOption} ${font === item.id ? styles.themeActive : ''}`}
                        onClick={() => setFont(item.id)}
                    >
                        <span className={styles.fontSample} style={{ fontFamily: item.sample }} aria-hidden="true">Aa</span>
                        <span style={{ fontFamily: item.sample }}>{item.label}</span>
                    </button>
                ))}
            </div>
        </section>
    );
}

export default function Profile() {
    const [state, retry] = useSection(getProfile);
    return (
        <>
            <PanelHeading title="Dados da conta" subtitle="Para salvar alterações, confirme sua senha atual." />
            {state.status === 'loading' && <SectionLoading text="Carregando seus dados..." />}
            {state.status === 'error' && <SectionError message={state.message} onRetry={retry} />}
            {state.status === 'ready' && <ProfileForm profile={state.data} />}
            <ThemeChooser />
            <NotificationSettings />
        </>
    );
}
