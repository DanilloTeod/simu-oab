import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createUser, getAdminDashboard } from '@/api/admin';
import { getSupporters } from '@/api/donation';
import { ApiError } from '@/api/client';
import type { AdminDashboard } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { Icon, type IconName } from '@/components/Icon/Icon';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { SettingsGroup } from '@/routes/Account/SettingsGroup';
import styles from './Admin.module.css';
import { DonationSettings } from './DonationSettings';
import { EmailsTab } from './EmailsTab';
import { NewsTab } from './NewsTab';
import { OnlineUsers } from './OnlineUsers';
import { Supporters } from './Supporters';
import { UserForm } from './UserForm';
import { DeletedAccounts, UserTable } from './UserTable';

/** Mesmo intervalo da versão antiga (agendarAtualizacaoResumoAdmin). */
export const ADMIN_REFRESH_MS = 30_000;

type State =
    | { status: 'loading' }
    | { status: 'ready'; data: AdminDashboard; updatedAt: Date }
    | { status: 'error'; message: string };

type TabId = 'visao-geral' | 'alunos' | 'nova-conta' | 'excluidas' | 'apoio' | 'apoiadores' | 'emails' | 'novidades';

const TABS: { id: TabId; title: string; icon: IconName }[] = [
    { id: 'visao-geral', title: 'Visão geral', icon: 'stats' },
    { id: 'alunos', title: 'Alunos', icon: 'users' },
    { id: 'nova-conta', title: 'Nova conta', icon: 'user-plus' },
    { id: 'excluidas', title: 'Contas excluídas', icon: 'trash' },
    { id: 'apoio', title: 'Apoio (Pix)', icon: 'heart' },
    { id: 'apoiadores', title: 'Apoiadores', icon: 'mail' },
    { id: 'emails', title: 'Emails', icon: 'send' },
    { id: 'novidades', title: 'Novidades', icon: 'sparkle' },
];

/** Abas que carregam os próprios dados (não dependem do resumo do painel). */
const OWN_DATA: TabId[] = ['apoio', 'apoiadores', 'emails', 'novidades'];

const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

function Overview({ data }: { data: AdminDashboard }) {
    const { summary } = data;
    const stats: [string, number, boolean][] = [
        ['Total online', summary.online_total, true],
        ['Alunos logados online', summary.online_students, false],
        ['Anônimos online', summary.online_anonymous, false],
        ['Alunos cadastrados', summary.total_students, false],
        ['Simulados realizados', summary.total_simulations, false],
    ];
    return (
        <>
            <section aria-labelledby="admin-summary-title" className={styles.summary}>
                <h2 id="admin-summary-title" className="visually-hidden">Resumo</h2>
                <div className={styles.stats}>
                    {stats.map(([label, value, accent]) => (
                        <article key={label} className={`${styles.stat} ${accent ? styles.statAccent : ''}`}>
                            <span>{label}</span>
                            <strong>{value}</strong>
                        </article>
                    ))}
                </div>
                <p className={styles.note}>
                    Online = atividade nos últimos {Math.round(summary.online_window_seconds / 60)} minutos. Contagens atualizadas automaticamente.
                </p>
            </section>
            <OnlineUsers users={data.online_users} />
        </>
    );
}

export default function Admin() {
    const notify = useToast();
    const { syncFromStorage } = useAuth();
    const [state, setState] = useState<State>({ status: 'loading' });
    const [pendingSupporters, setPendingSupporters] = useState<number | null>(null);
    const [params, setParams] = useSearchParams();
    const mounted = useRef(true);
    const tab: TabId = TABS.some(item => item.id === params.get('aba')) ? (params.get('aba') as TabId) : 'visao-geral';

    const load = useCallback(async (silent: boolean) => {
        try {
            const data = await getAdminDashboard();
            if (mounted.current) setState({ status: 'ready', data, updatedAt: new Date() });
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

    const selectTab = (id: TabId) => {
        setParams(id === 'visao-geral' ? {} : { aba: id }, { replace: true });
    };

    const counts: Partial<Record<TabId, number>> = state.status === 'ready'
        ? { alunos: state.data.students.length, excluidas: state.data.deleted_students?.length ?? 0 }
        : {};
    if (pendingSupporters) counts.apoiadores = pendingSupporters;

    // Número de agradecimentos pendentes na aba, mesmo sem abri-la.
    useEffect(() => {
        let alive = true;
        getSupporters().then(data => alive && setPendingSupporters(data.pendentes), () => undefined);
        return () => {
            alive = false;
        };
    }, []);

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <span className={styles.heroIcon} aria-hidden="true"><Icon name="admin" size={26} /></span>
                <div className={styles.heroText}>
                    <h1 className={styles.title}>Painel administrativo</h1>
                    <p className={styles.subtitle}>
                        {state.status === 'ready'
                            ? `Atualizado às ${TIME.format(state.updatedAt)} · atualiza sozinho a cada 30 segundos`
                            : 'Alunos, simulados e atividade recente.'}
                    </p>
                </div>
                <Button variant="secondary" className={styles.refresh} onClick={reload}>
                    <Icon name="review" size={16} />
                    Atualizar
                </Button>
            </header>

            <div className={styles.tabs} role="tablist" aria-label="Seções do painel">
                {TABS.map(item => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        id={`admin-tab-${item.id}`}
                        aria-selected={tab === item.id}
                        aria-controls="admin-panel"
                        className={`${styles.tab} ${tab === item.id ? styles.tabActive : ''}`}
                        onClick={() => selectTab(item.id)}
                    >
                        <Icon name={item.icon} size={17} />
                        {item.title}
                        {counts[item.id] !== undefined && <span className={styles.tabCount}>{counts[item.id]}</span>}
                    </button>
                ))}
            </div>

            <div id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`} className={styles.panel}>
                {state.status === 'loading' && !OWN_DATA.includes(tab) && <p className={styles.muted} role="status">Carregando dados administrativos...</p>}
                {state.status === 'error' && !OWN_DATA.includes(tab) && (
                    <div className={styles.error}>
                        <h2 className={styles.sectionTitle}>Painel administrativo indisponível</h2>
                        <p role="alert">{state.message}</p>
                        <Button onClick={reload}>Tentar novamente</Button>
                    </div>
                )}
                {state.status === 'ready' && tab === 'visao-geral' && <Overview data={state.data} />}
                {state.status === 'ready' && tab === 'alunos' && <UserTable students={state.data.students} onChanged={reload} />}
                {state.status === 'ready' && tab === 'nova-conta' && (
                    <div className={styles.settings}>
                        <SettingsGroup
                            id="admin-create-title"
                            title="Criar conta"
                            description="Cadastra um aluno sem passar pela confirmação por e-mail. Compartilhe a senha inicial com segurança; a pessoa pode trocá-la depois em Minha conta."
                        >
                            <UserForm
                                mode="create"
                                label="Criar conta"
                                onSubmit={async user => {
                                    await createUser(user);
                                    notify('Conta criada com sucesso.', 'success');
                                    reload();
                                }}
                            />
                        </SettingsGroup>
                    </div>
                )}
                {tab === 'apoio' && <DonationSettings />}
                {tab === 'apoiadores' && <Supporters onPendingChange={setPendingSupporters} />}
                {tab === 'novidades' && <NewsTab />}
                {tab === 'emails' && <EmailsTab students={state.status === 'ready' ? state.data.students : null} />}
                {state.status === 'ready' && tab === 'excluidas' && <DeletedAccounts accounts={state.data.deleted_students ?? []} />}
            </div>
        </div>
    );
}
