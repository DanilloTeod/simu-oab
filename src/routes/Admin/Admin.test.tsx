import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearUserHistory, createRole, createUser, deleteUser, getAdminDashboard, getRoles, setExtraThemes, setRole } from '@/api/admin';
import { loadEditions } from '@/api/questions';
import type { AdminArea, AdminDashboard } from '@/api/types';
import { renderWithProviders } from '@/test/renderApp';
import Admin, { ADMIN_REFRESH_MS } from './Admin';
import { Simulation } from './UserTable';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/questions', () => ({ loadEditionQuestions: vi.fn(async () => []), loadEditions: vi.fn() }));
vi.mock('@/api/admin', () => ({
    getAdminDashboard: vi.fn(),
    createUser: vi.fn(async () => ({})),
    setRole: vi.fn(async () => ({ is_admin: true, role: { tipo: 'cargo', cargo_id: 3, cargo_nome: 'Suporte' } })),
    getRoles: vi.fn(),
    createRole: vi.fn(async () => ({})),
    updateRole: vi.fn(async () => ({})),
    deleteRole: vi.fn(async () => ({ membros_afetados: 0 })),
    editUser: vi.fn(async () => ({})),
    deleteUser: vi.fn(async () => ({})),
    clearUserHistory: vi.fn(async () => ({ simulados_apagados: 0, revisoes_apagadas: 0 })),
    setExtraThemes: vi.fn(async (_id: number, themes: string[]) => ({ extra_themes: themes })),
}));

const DASHBOARD: AdminDashboard = {
    summary: { total_students: 2, total_simulations: 3, online_students: 1, online_anonymous: 4, online_total: 5, online_window_seconds: 300 },
    online_users: [{ id: 5, name: 'Ana', email: 'ana@x.com', is_admin: false, last_activity: '2026-11-30T10:00:00Z' }],
    students: [
        { id: 5, name: 'Ana', email: 'ana@x.com', is_admin: false, online: true, last_access: '2026-11-30T10:00:00Z', extra_themes: ['forest'], simulations: [] },
        { id: 6, name: 'Bruno', email: 'bruno@x.com', is_admin: true, online: false, last_access: null, simulations: [] },
    ],
};

const ROLES = {
    areas: [
        { id: 'emails' as const, nome: 'Emails', descricao: 'Modelos e envios.' },
        { id: 'apoio' as const, nome: 'Apoio (Pix)', descricao: 'Botão de apoio.' },
    ],
    cargos: [{ id: 3, nome: 'Suporte', permissoes: ['emails' as const], membros: [] }],
    owners: [{ id: 1, name: 'Dono', email: 'dono@x.com' }],
    administradores: [],
};

const OWNER = { owner: true, areas: ['visao_geral', 'alunos', 'excluir_contas', 'nova_conta', 'excluidas', 'apoio', 'apoiadores', 'emails'] as AdminArea[] };

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Admin');
    localStorage.setItem('is_admin', 'true');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    vi.mocked(getAdminDashboard).mockResolvedValue(DASHBOARD);
    vi.mocked(getRoles).mockResolvedValue(ROLES);
});

afterEach(() => vi.useRealTimers());

async function openStudents(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('tab', { name: /Alunos/ }));
}

it('mostra o resumo e as contas online', async () => {
    renderWithProviders(<Admin />);

    const summary = await screen.findByRole('region', { name: 'Resumo' });
    expect(within(summary).getByText('Anônimos online').nextSibling).toHaveTextContent('4');
    expect(screen.getByText('Online = atividade nos últimos 5 minutos. Contagens atualizadas automaticamente.')).toBeInTheDocument();
    const online = screen.getByRole('region', { name: 'Contas online' });
    expect(within(online).getByText('Ana')).toBeInTheDocument();
});

it('mantém a consulta à edição oficial de um simulado misto', async () => {
    const user = userEvent.setup();
    vi.mocked(loadEditions).mockResolvedValueOnce(new Map([['43', [{
        id: 1, materia: 'etica', enunciado: 'Enunciado oficial de teste.',
        alternativas: { a: 'Opção A', b: 'Opção B', c: 'Opção C', d: 'Opção D' },
        correta: 'a',
    }]]]));
    renderWithProviders(<ul><Simulation run={{
        id: 1, edition: 0, authorial_session_id: 'sessao', authorial_mode: 'simulation', authorial_source: 'mixed',
        total_questions: 2, score: 1, submitted_at: '2026-11-30T10:00:00Z',
        answers: [
            { question_id: 'AUT-ficticia-1', edition: 0, subject: 'civil', selected_option: 'b', is_correct: false },
            { question_id: 1, edition: 43, subject: 'etica', selected_option: 'a', is_correct: true },
        ],
    }} /></ul>);

    await user.click(screen.getByRole('button', { name: /Simulado misto/ }));
    expect(await screen.findByText('Enunciado oficial de teste.')).toBeInTheDocument();
    expect(loadEditions).toHaveBeenCalledWith(['43']);
    expect(screen.getByText('Questão autoral AUT-ficticia-1').parentElement).toHaveTextContent('Alternativa B · Errou');
});

it('excluir pergunta o destino dos simulados e mantém por padrão', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await openStudents(user);
    await user.click(screen.getByRole('button', { name: /Ana/ }));
    await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
    let dialog = screen.getByRole('dialog', { name: 'Excluir a conta de Ana?' });
    expect(within(dialog).getByRole('radio', { name: /Manter os simulados/ })).toBeChecked();
    expect(dialog).toHaveTextContent('userdeleted5');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(deleteUser).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
    dialog = screen.getByRole('dialog', { name: 'Excluir a conta de Ana?' });
    await user.click(within(dialog).getByRole('button', { name: 'Excluir conta' }));
    expect(deleteUser).toHaveBeenCalledWith(5, 'manter');
    expect(await screen.findByText('Conta excluída. Os simulados ficaram como userdeleted5.')).toBeInTheDocument();
});

it('apagar histórico só libera depois de digitar o nome do aluno', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await openStudents(user);
    await user.click(screen.getByRole('button', { name: /Ana/ }));
    await user.click(screen.getByRole('button', { name: 'Apagar histórico' }));
    const dialog = screen.getByRole('dialog', { name: 'Apagar o histórico de Ana?' });
    expect(dialog).toHaveTextContent('Não dá para desfazer.');
    const confirm = within(dialog).getByRole('button', { name: 'Apagar histórico' });
    expect(confirm).toBeDisabled();

    const input = within(dialog).getByLabelText('Digite Ana para confirmar');
    await user.type(input, 'An');
    expect(confirm).toBeDisabled();
    await user.type(input, 'a');
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    expect(clearUserHistory).toHaveBeenCalledWith(5);
    expect(deleteUser).not.toHaveBeenCalled();
    expect(await screen.findByText('Histórico de Ana apagado.')).toBeInTheDocument();
});

it('excluir com a opção de apagar os simulados', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await openStudents(user);
    await user.click(screen.getByRole('button', { name: /Ana/ }));
    await user.click(screen.getByRole('button', { name: 'Excluir conta' }));
    const dialog = screen.getByRole('dialog', { name: 'Excluir a conta de Ana?' });
    await user.click(within(dialog).getByRole('radio', { name: /Apagar os simulados também/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Excluir conta e simulados' }));
    expect(deleteUser).toHaveBeenCalledWith(5, 'apagar');
    expect(await screen.findByText('Conta e simulados excluídos.')).toBeInTheDocument();
});

it('mostra as contas excluídas, mesmo sem simulados', async () => {
    vi.mocked(getAdminDashboard).mockResolvedValue({
        ...DASHBOARD,
        deleted_students: [{ id: 9, name: 'userdeleted9', simulations: [] }],
    });
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    const tab = await screen.findByRole('tab', { name: /Contas excluídas/ });
    expect(tab).toHaveTextContent('1');
    await user.click(tab);
    const section = screen.getByRole('region', { name: 'Contas excluídas' });
    await user.click(within(section).getByRole('button', { name: /userdeleted9/ }));
    expect(within(section).getByText('Nenhum simulado mantido.')).toBeInTheDocument();
});

it('mostra só o identificador interno das contas excluídas', async () => {
    vi.mocked(getAdminDashboard).mockResolvedValue({
        ...DASHBOARD,
        deleted_students: [
            { id: 9, name: 'userdeleted9', simulations: [] },
            { id: 12, name: 'userdeleted12', simulations: [] },
        ],
    });
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await user.click(await screen.findByRole('tab', { name: /Contas excluídas/ }));
    const section = screen.getByRole('region', { name: 'Contas excluídas' });
    expect(within(section).getByRole('button', { name: /userdeleted12/ })).toBeInTheDocument();
    expect(within(section).getByRole('button', { name: /userdeleted9/ })).not.toHaveTextContent('·');
});

it('owner escolhe o cargo de um aluno', async () => {
    vi.mocked(getAdminDashboard).mockResolvedValue({ ...DASHBOARD, access: OWNER });
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await openStudents(user);
    await user.click(screen.getByRole('button', { name: /Ana/ }));
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Cargo de Ana' }), 'Suporte');
    await user.click(screen.getByRole('button', { name: 'Salvar cargo' }));
    expect(setRole).toHaveBeenCalledWith(5, 3);
});

it('cargo limitado só vê as abas liberadas', async () => {
    vi.mocked(getAdminDashboard).mockResolvedValue({
        access: { owner: false, areas: ['apoio', 'alunos'] },
        students: DASHBOARD.students,
    });
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    // Cada aba liberada fica na sua seção; com uma aba só, a seção não mostra a barra.
    const nav = await screen.findByRole('navigation', { name: 'Áreas do painel' });
    expect(within(nav).getAllByRole('button').map(button => button.textContent)).toEqual([
        'ContasAlunos, históricos e cargos',
        'Emails e apoioEmails, apoiadores e Pix',
    ]);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(getRoles).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Ana/ }));
    expect(screen.queryByRole('combobox', { name: 'Cargo de Ana' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Excluir conta' })).not.toBeInTheDocument();
});

it('owner cria um cargo na aba Cargos', async () => {
    vi.mocked(getAdminDashboard).mockResolvedValue({ ...DASHBOARD, access: OWNER });
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await user.click(await screen.findByRole('tab', { name: 'Cargos' }));
    expect(await screen.findByText('Dono')).toBeInTheDocument();
    const form = screen.getByRole('form', { name: 'Novo cargo' });
    await user.type(within(form).getByLabelText('Nome do cargo'), 'Financeiro');
    await user.click(within(form).getByRole('checkbox', { name: /Apoio \(Pix\)/ }));
    await user.click(within(form).getByRole('button', { name: 'Criar cargo' }));
    expect(createRole).toHaveBeenCalledWith('Financeiro', ['apoio']);
});

it('criar conta envia os dados do formulário', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await user.click(await screen.findByRole('tab', { name: 'Nova conta' }));
    const form = screen.getByRole('form', { name: 'Criar conta' });
    await user.type(within(form).getByLabelText('Nome'), 'Carla');
    await user.type(within(form).getByLabelText('E-mail'), 'carla@x.com');
    await user.type(within(form).getByLabelText('Senha inicial'), 'segredo123');
    await user.click(within(form).getByRole('checkbox', { name: 'Criar como administrador' }));
    await user.click(within(form).getByRole('button', { name: 'Criar conta' }));

    expect(createUser).toHaveBeenCalledWith({ nome: 'Carla', email: 'carla@x.com', senha: 'segredo123', is_admin: true });
    expect(await screen.findByText('Conta criada com sucesso.')).toBeInTheDocument();
});

it('a atualização periódica roda a cada 30 s e para ao sair da tela', async () => {
    vi.useFakeTimers();
    const { unmount } = renderWithProviders(<Admin />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(getAdminDashboard).toHaveBeenCalledTimes(1);
    expect(ADMIN_REFRESH_MS).toBe(30_000);

    await act(() => vi.advanceTimersByTimeAsync(ADMIN_REFRESH_MS));
    expect(getAdminDashboard).toHaveBeenCalledTimes(2);

    unmount();
    await vi.advanceTimersByTimeAsync(ADMIN_REFRESH_MS * 3);
    expect(getAdminDashboard).toHaveBeenCalledTimes(2);
});

it('owner não baixa os cargos de novo a cada atualização automática', async () => {
    vi.useFakeTimers();
    // Cada atualização devolve um objeto access novo, como o servidor faz.
    vi.mocked(getAdminDashboard).mockImplementation(async () => ({ ...DASHBOARD, access: { ...OWNER } }));
    renderWithProviders(<Admin />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(getRoles).toHaveBeenCalledTimes(1);

    await act(() => vi.advanceTimersByTimeAsync(ADMIN_REFRESH_MS * 2));
    expect(getAdminDashboard).toHaveBeenCalledTimes(3);
    expect(getRoles).toHaveBeenCalledTimes(1);
});

it('libera temas extras para um aluno', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await openStudents(user);
    await user.click(screen.getByRole('button', { name: /Ana/ }));
    const grants = screen.getByRole('group', { name: 'Temas extras de Ana' });
    expect(within(grants).getByRole('checkbox', { name: 'Floresta' })).toBeChecked();
    expect(within(grants).queryByRole('checkbox', { name: 'Oceano' })).not.toBeInTheDocument();
    const save = within(grants).getByRole('button', { name: 'Salvar temas' });
    expect(save).toBeDisabled();

    await user.click(within(grants).getByRole('checkbox', { name: 'Ameixa' }));
    await user.click(within(grants).getByRole('checkbox', { name: 'Roxo e preto' }));
    await user.click(save);

    expect(setExtraThemes).toHaveBeenCalledWith(5, ['forest', 'plum', 'card-purple-black']);
    expect(await screen.findByText('Temas atualizados.')).toBeInTheDocument();
});

it('administrador não precisa de liberação de temas', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await openStudents(user);
    await user.click(screen.getByRole('button', { name: /Bruno/ }));
    expect(screen.getByText('Administradores já têm todos os temas e cores do cartão.')).toBeInTheDocument();
});

it('abre a aba indicada na URL e marca a aba atual', async () => {
    renderWithProviders(<Admin />, { route: '/admin?aba=alunos' });

    expect(await screen.findByRole('button', { name: /Ana/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Alunos/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('region', { name: 'Resumo' })).not.toBeInTheDocument();
});

it('busca e filtra a lista de alunos', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);
    await openStudents(user);

    await user.type(screen.getByRole('searchbox', { name: 'Buscar aluno' }), 'BRU');
    expect(screen.queryByRole('button', { name: /Ana/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bruno/ })).toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar aluno' }));
    await user.click(screen.getByRole('radio', { name: 'Online' }));
    expect(screen.getByRole('button', { name: /Ana/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bruno/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Com acesso ao painel' }));
    expect(screen.queryByRole('button', { name: /Ana/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bruno/ })).toBeInTheDocument();
});

it('troca de seção e volta para a última aba aberta nela', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Admin />);

    await user.click(await screen.findByRole('tab', { name: /Alunos/ }));
    await user.click(screen.getByRole('button', { name: /Emails e apoio/ }));
    expect(screen.getByRole('tab', { name: 'Emails' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: /Alunos/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Contas/ }));
    expect(screen.getByRole('tab', { name: /Alunos/ })).toHaveAttribute('aria-selected', 'true');

    screen.getByRole('tab', { name: /Alunos/ }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Nova conta' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Nova conta' })).toHaveFocus();
});
