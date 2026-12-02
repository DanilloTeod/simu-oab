import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getEmailNotices, setEmailNotices } from '@/api/notices';
import { Button } from '@/components/Button/Button';
import { LogoMark } from '@/components/Logo/Logo';
import styles from './NotFound.module.css';

type State = { status: 'loading' } | { status: 'invalid' } | { status: 'ready'; enabled: boolean; changed: boolean };

/**
 * Página do link "Parar de receber" dos avisos por email.
 * Só muda a preferência depois do clique: leitores de link dos provedores de
 * email abrem os links sozinhos e não podem descadastrar ninguém.
 */
export default function EmailNotices() {
    const [params] = useSearchParams();
    const token = params.get('t') ?? '';
    const [state, setState] = useState<State>({ status: 'loading' });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        if (!token) {
            setState({ status: 'invalid' });
            return;
        }
        getEmailNotices(token)
            .then(data => alive && setState({ status: 'ready', enabled: data.aceita_avisos, changed: false }))
            .catch(() => alive && setState({ status: 'invalid' }));
        return () => {
            alive = false;
        };
    }, [token]);

    const change = async (enabled: boolean) => {
        setSaving(true);
        setError(null);
        try {
            const data = await setEmailNotices(token, enabled);
            setState({ status: 'ready', enabled: data.aceita_avisos, changed: true });
        } catch (err) {
            setError(err instanceof Error && err.message ? err.message : 'Não foi possível salvar. Tente de novo.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className={styles.page}>
            <LogoMark size={48} />
            <p className={styles.code}>Avisos por email</p>
            {state.status === 'loading' && <p role="status">Carregando...</p>}
            {state.status === 'invalid' && (
                <>
                    <h1>Link inválido</h1>
                    <p className={styles.text}>
                        Abra de novo o link do email ou entre na sua conta e mude em Minha conta › Preferências.
                    </p>
                    <Link className={styles.link} to="/conta/preferencias">Abrir preferências</Link>
                </>
            )}
            {state.status === 'ready' && state.enabled && (
                <>
                    <h1>{state.changed ? 'Avisos ligados de novo' : 'Parar de receber avisos?'}</h1>
                    <p className={styles.text}>
                        {state.changed
                            ? 'Você volta a receber as novidades do Simu OAB por email.'
                            : 'Você deixa de receber as novidades do Simu OAB por email. Os emails da sua conta (código de cadastro e nova senha) continuam chegando.'}
                    </p>
                    {!state.changed && (
                        <Button onClick={() => change(false)} loading={saving} loadingLabel="Salvando...">Parar de receber avisos</Button>
                    )}
                </>
            )}
            {state.status === 'ready' && !state.enabled && (
                <>
                    <h1>Pronto, você não vai mais receber avisos</h1>
                    <p className={styles.text}>
                        Se mudar de ideia, é só ligar de novo aqui ou em Minha conta › Preferências.
                    </p>
                    <Button variant="secondary" onClick={() => change(true)} loading={saving} loadingLabel="Salvando...">Voltar a receber</Button>
                </>
            )}
            {error && <p role="alert" className={styles.text}>{error}</p>}
            <Link to="/">Ir para o início</Link>
        </section>
    );
}
