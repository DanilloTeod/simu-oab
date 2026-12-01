import { useCallback, useEffect, useRef, useState } from 'react';
import { createUser, getAdminDashboard } from '@/api/admin';
import { ApiError } from '@/api/client';
import type { AdminDashboard } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import styles from './Admin.module.css';
import { OnlineUsers } from './OnlineUsers';
import { UserForm } from './UserForm';
import { DeletedAccounts, UserTable } from './UserTable';

/** Mesmo intervalo da versão antiga (agendarAtualizacaoResumoAdmin). */
export const ADMIN_REFRESH_MS = 30_000;

type State =
    | { status: 'loading' }
    | { status: 'ready'; data: AdminDashboard }
    | { status: 'error'; message: string };

export default function Admin() {
    const notify = useToast();
    const { syncFromStorage } = useAuth();
    const [state, setState] = useState<State>({ status: 'loading' });
    const mounted = useRef(true);

    const load = useCallback(async (silent: boolean) => {
        try {
            const data = await getAdminDashboard();
            if (mounted.current) setState({ status: 'ready', data });
        } catch (error) {
            if (!mounted.current) return;
            if (error instanceof ApiError && error.status === 401) syncFromStorage();
            // A atualização automática não apaga a tela por causa de uma falha passageira.
            if (!silent) setState({ status: 'error', message: error instanceof Error && error.message ? error.message : 'Não foi possível carregar os dados.' });
        }
    }, [syncFromStorage]);

    useEffect(() => {
        mounted.current = true;
        let timer: number | undefined;
        const schedule = () => {
            timer = window.setTimeout(async () => {
                // Com a aba escondida o painel não se atualiza (economiza o servidor).
                if (document.visibilityState !== 'hidden') await load(true);
                if (mounted.current) schedule();
            }, ADMIN_REFRESH_MS);
        };
        load(false).then(() => mounted.current && schedule());
        return () => {
            mounted.current = false;
            window.clearTimeout(timer);
        };
    }, [load]);

    const reload = useCallback(() => {
        load(false);
    }, [load]);

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>Painel administrativo</h1>
                    <p className={styles.subtitle}>Acompanhamento de alunos, simulados e atividade recente.</p>
                </div>
                <Button variant="secondary" onClick={reload}>Atualizar</Button>
            </header>

            {state.status === 'loading' && <p className={styles.muted} role="status">Carregando dados administrativos...</p>}
            {state.status === 'error' && (
                <div className={styles.error}>
                    <h2 className={styles.sectionTitle}>Painel administrativo indisponível</h2>
                    <p role="alert">{state.message}</p>
                    <Button onClick={reload}>Tentar novamente</Button>
                </div>
            )}
            {state.status === 'ready' && (
                <>
                    <section aria-labelledby="admin-summary-title">
                        <h2 id="admin-summary-title" className="visually-hidden">Resumo</h2>
                        <p className={styles.note}>
                            Online = atividade nos últimos {Math.round(state.data.summary.online_window_seconds / 60)} minutos. Contagens atualizadas automaticamente.
                        </p>
                        <div className={styles.stats}>
                            {([
                                ['Alunos cadastrados', state.data.summary.total_students, ''],
                                ['Simulados realizados', state.data.summary.total_simulations, ''],
                                ['Total online', state.data.summary.online_total, styles.statAccent],
                                ['Alunos logados online', state.data.summary.online_students, ''],
                                ['Anônimos online', state.data.summary.online_anonymous, ''],
                            ] as const).map(([label, value, extra]) => (
                                <article key={label} className={`${styles.stat} ${extra}`}>
                                    <span>{label}</span>
                                    <strong>{value}</strong>
                                </article>
                            ))}
                        </div>
                    </section>
                    <div className={styles.columns}>
                        <OnlineUsers users={state.data.online_users} />
                        <section className={styles.section} aria-labelledby="admin-create-title">
                            <h2 id="admin-create-title" className={styles.sectionTitle}>Criar conta</h2>
                            <UserForm
                                mode="create"
                                label="Criar conta"
                                onSubmit={async user => {
                                    await createUser(user);
                                    notify('Conta criada com sucesso.', 'success');
                                    reload();
                                }}
                            />
                            <p className={styles.note}>A senha inicial deve ser compartilhada com segurança com a pessoa cadastrada.</p>
                        </section>
                    </div>
                    <UserTable students={state.data.students} onChanged={reload} />
                    <DeletedAccounts accounts={state.data.deleted_students ?? []} />
                </>
            )}
        </div>
    );
}
