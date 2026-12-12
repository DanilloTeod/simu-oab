import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import * as authApi from '@/api/auth';
import { ApiError } from '@/api/client';
import { getAllHistory, getHistory, getStats } from '@/api/exams';
import { loadEditionQuestions } from '@/api/questions';
import type { HistoryItem, StatsResponse } from '@/api/types';
import { EvolutionChart } from '@/components/EvolutionChart/EvolutionChart';
import { makeQuestion } from '@/features/exam/testQuestions';
import { renderWithProviders } from '@/test/renderApp';
import History from './History';
import Password from './Password';
import Preferences from './Preferences';
import Profile from './Profile';
import Stats from './Stats';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/exams', () => ({ getStats: vi.fn(), getHistory: vi.fn(), getAllHistory: vi.fn(async () => []) }));
vi.mock('@/api/questions', () => ({ loadEditionQuestions: vi.fn() }));
vi.mock('@/api/auth', async importOriginal => ({
    ...(await importOriginal<typeof import('@/api/auth')>()),
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    startEmailChange: vi.fn(),
    confirmEmailChange: vi.fn(),
}));

const EMPTY_STATS: StatsResponse = {
    completed_simulations: 0, questions_answered: 0, correct_answers: 0, overall_accuracy: 0, subjects: [], evolution: [],
};

function run(id: number, answers: HistoryItem['answers'] = []): HistoryItem {
    return { id, edition: '45', total_questions: 2, score: 1, answers, submitted_at: '2026-11-20T10:00:00Z' };
}

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    vi.mocked(loadEditionQuestions).mockResolvedValue([makeQuestion(1, 'a'), makeQuestion(2, 'b')]);
});

it('histórico com 3 páginas mostra a paginação e Próxima pede a página 2', async () => {
    vi.mocked(getHistory).mockResolvedValue({ items: [run(1)], total: 45, page: 1, perPage: 20, totalPages: 3 });
    const user = userEvent.setup();
    renderWithProviders(<History />);

    const pagination = await screen.findByRole('navigation', { name: 'Paginação do histórico' });
    expect(pagination).toHaveTextContent('Página 1 de 3');
    expect(screen.getByText('45 simulados')).toBeInTheDocument();

    await user.click(within(pagination).getByRole('button', { name: /Próxima/ }));
    expect(getHistory).toHaveBeenLastCalledWith(2);
});

it('cada simulado do histórico abre com as questões corrigidas', async () => {
    vi.mocked(getHistory).mockResolvedValue({
        items: [run(7, [
            { question_id: 1, selected_option: 'a', subject: 'etica', is_correct: true },
            { question_id: 2, selected_option: 'c', subject: 'etica', is_correct: false },
        ])],
        total: 1, page: 1, perPage: 20, totalPages: 1,
    });
    const user = userEvent.setup();
    renderWithProviders(<History />);

    await user.click(await screen.findByText('45º Exame de Ordem'));

    expect(screen.getByRole('heading', { name: 'Questão 1 de 2' })).toBeInTheDocument();
    expect(screen.getByText('Acertou', { selector: 'span' })).toBeInTheDocument();

    // Mapa da prova: cada número mostra acerto ou erro e abre a questão.
    const map = screen.getByRole('navigation', { name: 'Questões da prova' });
    expect(within(map).getAllByRole('button').map(button => button.getAttribute('aria-label')))
        .toEqual(['Questão 1, acertou', 'Questão 2, errou']);
    expect(screen.getByText('1 de 2 acertos')).toBeInTheDocument();
    await user.click(within(map).getByRole('button', { name: 'Questão 2, errou' }));
    expect(screen.getByRole('heading', { name: 'Questão 2 de 2' })).toBeInTheDocument();
    expect(screen.getByText('Errou', { selector: 'span' })).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Só erros' }));
    expect(within(map).getAllByRole('button')).toHaveLength(1);

    // A revisão abre numa janela por cima da lista; Esc fecha.
    expect(screen.getByRole('dialog', { name: '45º Exame de Ordem' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(loadEditionQuestions).toHaveBeenCalledWith('45');
});

it('abre a correção de um treino inédito pelo próprio identificador de sessão', async () => {
    const item: HistoryItem = {
        ...run(8),
        edition: 0,
        authorial_session_id: 'privada-8',
        authorial_mode: 'training',
        authorial_source: 'authorial',
    };
    vi.mocked(getHistory).mockResolvedValue({ items: [item], total: 1, page: 1, perPage: 20, totalPages: 1 });
    renderWithProviders(<History />);

    expect(await screen.findByRole('link', { name: /Treino com questões inéditas/ })).toHaveAttribute('href', '/ineditas/sessao/privada-8');
    expect(loadEditionQuestions).not.toHaveBeenCalled();
});

it('histórico vazio mostra o aviso', async () => {
    vi.mocked(getHistory).mockResolvedValue({ items: [], total: 0, page: 1, perPage: 20, totalPages: 1 });
    renderWithProviders(<History />);
    expect(await screen.findByText('Nenhum simulado salvo ainda.')).toBeInTheDocument();
});

it('Estatísticas sem simulados mostra o estado vazio', async () => {
    vi.mocked(getStats).mockResolvedValue(EMPTY_STATS);
    renderWithProviders(<Stats />);
    expect(await screen.findByText('Faça seu primeiro simulado para ver suas estatísticas.')).toBeInTheDocument();
});

it('Estatísticas mostra o acerto por matéria e o gráfico', async () => {
    vi.mocked(getStats).mockResolvedValue({
        completed_simulations: 2, questions_answered: 20, correct_answers: 12, overall_accuracy: 60,
        subjects: [
            { subject: 'etica', answered: 10, correct: 8, accuracy: 80 },
            { subject: 'penal', answered: 10, correct: 4, accuracy: 40 },
        ],
        evolution: [
            { id: 1, edition: '45', percentage: 50, submitted_at: '2026-11-01T10:00:00Z' },
            { id: 2, edition: '46', percentage: 70, submitted_at: '2026-11-10T10:00:00Z' },
        ],
    } as StatsResponse);
    renderWithProviders(<Stats />);

    const tileLabel = await screen.findByText('taxa de acerto geral');
    expect(tileLabel.previousElementSibling).toHaveTextContent('60%');
    expect(screen.getByRole('img', { name: /Direito Penal: 40% de acertos/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Evolução do percentual de acertos/ })).toBeInTheDocument();
});

it('Estatísticas deixa escolher a visão do gráfico e guarda a meta', async () => {
    const recent = new Date(Date.now() - 2 * 86400000).toISOString();
    vi.mocked(getStats).mockResolvedValue({
        completed_simulations: 2, questions_answered: 4, correct_answers: 3, overall_accuracy: 75,
        subjects: [], evolution: [],
    } as StatsResponse);
    vi.mocked(getAllHistory).mockResolvedValue([
        { id: 1, edition: '45', total_questions: 2, score: 1, submitted_at: recent, answers: [
            { question_id: 1, selected_option: 'a', subject: 'penal', is_correct: true },
            { question_id: 2, selected_option: 'b', subject: 'etica', is_correct: false },
        ] },
        { id: 2, edition: '46', total_questions: 2, score: 2, submitted_at: recent, answers: [
            { question_id: 1, selected_option: 'a', subject: 'penal', is_correct: true },
            { question_id: 2, selected_option: 'b', subject: 'etica', is_correct: true },
        ] },
    ] as HistoryItem[]);
    const user = userEvent.setup();
    renderWithProviders(<Stats />);

    const views = await screen.findByRole('radiogroup', { name: 'Ver por' });
    await user.click(within(views).getByRole('radio', { name: 'Matéria' }));
    expect(screen.getByRole('combobox', { name: 'Matéria' })).toBeInTheDocument();
    expect(screen.getByText(/Cada ponto é o seu acerto na matéria/)).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sua meta' }), '70');
    expect(screen.getByText('sua meta (70%)')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('stats_prefs')!)).toMatchObject({ view: 'materia', goal: 70 });

    const bars = screen.getAllByRole('img', { name: /de acertos$/ });
    expect(bars[0]).toHaveAccessibleName(/Ética|etica/i);
    expect(screen.getByRole('img', { name: /Mapa de constância/ })).toBeInTheDocument();
});

it('o gráfico de evolução desenha um ponto por simulado', () => {
    render(<EvolutionChart points={[
        { percentage: 40, label: 'Simulado 1' },
        { percentage: 55, label: 'Simulado 2' },
        { percentage: 70, label: 'Simulado 3' },
    ]} />);
    const svg = screen.getByRole('img', { name: /Evolução do percentual de acertos/ });
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.querySelectorAll('circle')).toHaveLength(3);
});

it('o gráfico de evolução resume os simulados e mostra a dica pelo teclado', async () => {
    const user = userEvent.setup();
    render(<EvolutionChart points={[
        { percentage: 40, label: 'Simulado 1', detail: '45º Exame', date: '1 de novembro' },
        { percentage: 70, label: 'Simulado 2', detail: '46º Exame', date: '10 de novembro' },
    ]} />);
    expect(screen.getByText('Média').nextElementSibling).toHaveTextContent('55%');
    expect(screen.getByText('Último').nextElementSibling).toHaveTextContent('+30 p.p.');

    await user.tab();
    expect(screen.getByText('46º Exame')).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText('45º Exame')).toBeInTheDocument();
    expect(screen.queryByText('46º Exame')).not.toBeInTheDocument();
});

const PROFILE = { id: 1, nome: 'Aluno', email: 'a@b.c', is_admin: false, can_use_personal_theme: false };

it('trocar só o nome não pede senha e atualiza o nome do menu', async () => {
    vi.mocked(authApi.getProfile).mockResolvedValue(PROFILE);
    vi.mocked(authApi.updateProfile).mockImplementation(async () => {
        localStorage.setItem('user_name', 'Aluno Novo');
        return { estudante: { id: 1, nome: 'Aluno Novo', email: 'a@b.c', is_admin: false } };
    });
    const user = userEvent.setup();
    renderWithProviders(<Profile />);

    const nome = await screen.findByRole('textbox', { name: 'Nome' });
    expect(screen.getByRole('button', { name: 'Salvar nome' })).toBeDisabled();
    expect(screen.queryByLabelText('Senha atual')).not.toBeInTheDocument();

    await user.clear(nome);
    await user.type(nome, 'Aluno Novo');
    await user.click(screen.getByRole('button', { name: 'Salvar nome' }));

    expect(authApi.updateProfile).toHaveBeenCalledWith({ nome: 'Aluno Novo' });
    expect(await screen.findByText('Nome atualizado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar nome' })).toBeDisabled();
});

it('trocar o e-mail pede a senha atual; senha errada aparece no campo e não desloga', async () => {
    vi.mocked(authApi.getProfile).mockResolvedValue(PROFILE);
    vi.mocked(authApi.startEmailChange).mockRejectedValue(new ApiError('Senha atual incorreta.', 401));
    const user = userEvent.setup();
    renderWithProviders(<Profile />);

    const email = await screen.findByRole('textbox', { name: 'E-mail' });
    expect(screen.queryByLabelText('Senha atual')).not.toBeInTheDocument();
    await user.clear(email);
    await user.type(email, 'novo@b.c');
    await user.type(screen.getByLabelText('Senha atual'), 'errada');
    await user.click(screen.getByRole('button', { name: 'Enviar código' }));

    expect(authApi.startEmailChange).toHaveBeenCalledWith('novo@b.c', 'errada');
    expect(await screen.findByText('Senha atual incorreta.')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha atual')).toHaveAccessibleDescription(expect.stringContaining('Senha atual incorreta.'));
    expect(localStorage.getItem('token_oab')).toBe('t');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('textbox', { name: 'E-mail' })).toHaveValue('a@b.c');
    expect(screen.queryByLabelText('Senha atual')).not.toBeInTheDocument();
});

it('só conclui a troca de e-mail após confirmar o código', async () => {
    vi.mocked(authApi.getProfile).mockResolvedValue(PROFILE);
    vi.mocked(authApi.startEmailChange).mockResolvedValue({ email: 'novo@b.c' });
    vi.mocked(authApi.confirmEmailChange).mockResolvedValue({ email: 'novo@b.c' });
    const user = userEvent.setup();
    renderWithProviders(<Profile />);

    const email = await screen.findByRole('textbox', { name: 'E-mail' });
    await user.clear(email);
    await user.type(email, 'novo@b.c');
    await user.type(screen.getByLabelText('Senha atual'), 'senha-atual');
    await user.click(screen.getByRole('button', { name: 'Enviar código' }));
    expect(authApi.confirmEmailChange).not.toHaveBeenCalled();

    await user.type(await screen.findByLabelText('Código de confirmação'), '654321');
    await user.click(screen.getByRole('button', { name: 'Confirmar e-mail' }));
    expect(authApi.confirmEmailChange).toHaveBeenCalledWith('654321');
    expect(await screen.findByText('E-mail atualizado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar código' })).toBeDisabled();
});

it('preferências mostram a escolha de tema', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Preferences />);

    const group = await screen.findByRole('radiogroup', { name: 'Tema do site' });
    await user.click(within(group).getByRole('radio', { name: 'Pôr do sol noturno' }));
    expect(document.documentElement.dataset.theme).toBe('sunset-dark');
});

it('trocar senha valida a confirmação e a senha nova', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Password />);

    await user.type(screen.getByLabelText('Senha atual'), 'antiga123');
    await user.type(screen.getByLabelText('Nova senha'), 'nova12345');
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'outra1234');
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));
    expect(screen.getByLabelText('Confirme a nova senha')).toHaveAccessibleDescription('As novas senhas não conferem.');

    await user.clear(screen.getByLabelText('Nova senha'));
    await user.type(screen.getByLabelText('Nova senha'), 'antiga123');
    await user.clear(screen.getByLabelText('Confirme a nova senha'));
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'antiga123');
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));
    expect(screen.getByLabelText('Nova senha')).toHaveAccessibleDescription('A nova senha deve ser diferente da senha atual.');
    expect(authApi.updateProfile).not.toHaveBeenCalled();
});

it('trocar senha com sucesso avisa e limpa o formulário', async () => {
    vi.mocked(authApi.updateProfile).mockResolvedValue({});
    const user = userEvent.setup();
    renderWithProviders(<Password />);

    await user.type(screen.getByLabelText('Senha atual'), 'antiga123');
    await user.type(screen.getByLabelText('Nova senha'), 'nova12345');
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'nova12345');
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));

    expect(authApi.updateProfile).toHaveBeenCalledWith({ senha_atual: 'antiga123', nova_senha: 'nova12345' });
    expect(await screen.findByText('Senha alterada com sucesso.')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha atual')).toHaveValue('');
});

it('preferências deixam escolher a fonte do site', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Preferences />);

    const group = await screen.findByRole('radiogroup', { name: 'Fonte do texto' });
    await user.click(within(group).getByRole('radio', { name: /Serifada/ }));
    expect(document.documentElement.dataset.font).toBe('serif');
});

it('preferências têm interruptor para desativar as notificações, salvo no navegador', async () => {
    localStorage.removeItem('site_notifications');
    const user = userEvent.setup();
    renderWithProviders(<Preferences />);

    const toggle = await screen.findByRole('switch', { name: /Notificações do site/ });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(localStorage.getItem('site_notifications')).toBe('off');
    await user.click(toggle);
    expect(localStorage.getItem('site_notifications')).toBeNull();
});
