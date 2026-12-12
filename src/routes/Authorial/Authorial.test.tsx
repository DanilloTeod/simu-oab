import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { correctAuthorialSession, getAuthorialCatalog, getAuthorialPendingErrors, getAuthorialSession, startAuthorialSession, type AuthorialSession } from '@/api/authorial';
import { loadEditions } from '@/api/questions';
import { makeQuestion } from '@/features/exam/testQuestions';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import AuthorialSessionPage from './AuthorialSessionPage';
import AuthorialSetup from './AuthorialSetup';
import { RequireAuth } from '../guards';

vi.mock('@/api/auth', () => ({ getProfile: vi.fn(async () => undefined), touchSession: vi.fn(async () => undefined) }));
vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 0) }));
vi.mock('@/api/authorial', () => ({
    getAuthorialCatalog: vi.fn(),
    getAuthorialPendingErrors: vi.fn(),
    startAuthorialSession: vi.fn(),
    getAuthorialSession: vi.fn(),
    correctAuthorialSession: vi.fn(),
}));
vi.mock('@/api/questions', () => ({ loadEditions: vi.fn() }));

const session: AuthorialSession = {
    id: 'sessao-1',
    mode: 'simulation',
    questions: [
        {
            id: 'AUT-ficticia-1',
            source: 'authorial',
            subject: 'civil',
            enunciado: 'Enunciado de teste da questão autoral.',
            alternativas: { a: 'Opção de teste A', b: 'Opção de teste B', c: 'Opção de teste C', d: 'Opção de teste D' },
            difficulty: 'media',
            estado_revisao: 'AGUARDANDO_REVISAO_INDEPENDENTE',
        },
        { id: '45:2', source: 'official', subject: 'civil', edition: 45, question_id: 2 },
    ],
};

function login(identity = '5', sid = 'sessao-login') {
    const claims = btoa(JSON.stringify({ sub: identity, sid, auth_version: 1 }));
    localStorage.setItem('token_oab', 'test.' + claims + '.test');
}

function renderSession(route = '/ineditas/sessao/sessao-1') {
    return renderWithProviders(
        <>
            <LocationDisplay />
            <Routes>
                <Route path="/ineditas/sessao/:id" element={<RequireAuth><AuthorialSessionPage /></RequireAuth>} />
                <Route path="/entrar" element={<h1>Acessar conta</h1>} />
            </Routes>
        </>,
        { route },
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAuthorialCatalog).mockResolvedValue({
        total: 4,
        subjects: [{ subject: 'civil', facil: 1, media: 2, dificil: 0 }, { subject: 'penal', facil: 0, media: 0, dificil: 1 }],
        official_subjects: [{ subject: 'civil', total: 5 }, { subject: 'penal', total: 2 }],
    });
    vi.mocked(getAuthorialPendingErrors).mockResolvedValue({ total_pending: 2 });
    vi.mocked(startAuthorialSession).mockResolvedValue(session);
    vi.mocked(getAuthorialSession).mockResolvedValue(session);
    vi.mocked(loadEditions).mockResolvedValue(new Map([['45', [makeQuestion(2, 'b', { materia: 'civil' })]]]));
});

it('mostra o acervo real e o aviso de autoria e envia visitantes à autenticação', async () => {
    vi.mocked(getAuthorialCatalog).mockResolvedValueOnce({
        total: 7,
        subjects: [{ subject: 'civil', facil: 3, media: 4, dificil: 0 }],
        official_subjects: [],
    });
    renderWithProviders(<AuthorialSetup />, { route: '/ineditas' });
    const stats = within(await screen.findByLabelText('Acervo de questões autorais'));
    expect(stats.getAllByRole('term').map(item => item.textContent)).toEqual([
        'Questões autorais', 'Matérias disponíveis', 'Níveis de dificuldade',
    ]);
    expect(stats.getAllByRole('definition').map(item => item.textContent)).toEqual(['7', '1', '2']);
    expect(screen.getByText(/ainda não passaram por revisão jurídica independente/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Entrar na minha conta' })).toHaveAttribute('href', '/entrar?next=%2Fineditas');
    expect(screen.queryByRole('button', { name: 'Iniciar treino' })).toBeNull();
});

it('aplica matéria e dificuldade, monta a origem mista e envia uma quantidade possível', async () => {
    login();
    const user = userEvent.setup();
    renderWithProviders(<><AuthorialSetup /><LocationDisplay /></>, { route: '/ineditas' });
    const subject = await screen.findByRole('combobox', { name: 'Matéria' });
    await user.selectOptions(subject, 'civil');
    const difficulty = screen.getByRole('combobox', { name: 'Dificuldade das autorais' });
    await user.selectOptions(difficulty, 'dificil');
    expect(screen.getByRole('button', { name: 'Iniciar treino' })).toBeDisabled();

    await user.selectOptions(difficulty, 'media');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Origem das questões' }), 'mixed');
    const quantity = screen.getByRole('combobox', { name: 'Quantidade de questões' });
    expect(within(quantity).getAllByRole('option').map(item => item.textContent)).toEqual(['2', '3', '4', '5', '6', '7']);
    await user.selectOptions(quantity, '4');
    await user.click(screen.getByRole('button', { name: 'Iniciar treino' }));
    expect(startAuthorialSession).toHaveBeenCalledWith({
        mode: 'training', source: 'mixed', quantity: 4, subject: 'civil', difficulty: 'media',
    });
    expect(screen.getByTestId('location')).toHaveTextContent('/ineditas/sessao/sessao-1');
});

it('inicia um simulado de matérias variadas', async () => {
    login();
    const user = userEvent.setup();
    renderWithProviders(<AuthorialSetup />, { route: '/ineditas' });
    await user.click(screen.getByRole('link', { name: 'Simulado inédito' }));
    expect(screen.getByRole('link', { name: 'Simulado inédito' })).toHaveAttribute('aria-current', 'page');
    await user.click(await screen.findByText('Matérias (todas)'));
    const civil = screen.getByRole('checkbox', { name: 'Direito Civil', description: '3 questões' });
    const penal = screen.getByRole('checkbox', { name: 'Direito Penal', description: '1 questão' });
    await user.click(civil);
    expect(screen.getByText('3 questões disponíveis.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Selecionar todas' }));
    expect(civil).toBeChecked();
    expect(penal).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Limpar seleção' }));
    expect(civil).not.toBeChecked();
    expect(penal).not.toBeChecked();
    expect(screen.getByText('4 questões disponíveis.')).toBeVisible();
    expect(startAuthorialSession).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Selecionar todas' }));
    await user.click(screen.getByRole('button', { name: 'Iniciar simulado' }));
    expect(startAuthorialSession).toHaveBeenCalledWith({
        mode: 'simulation', source: 'authorial', quantity: 4, subject: undefined, subjects: ['civil', 'penal'], difficulty: undefined,
    });
});

it('no simulado misto, usa a disponibilidade de ambas as origens e exige autorais para o filtro', async () => {
    login();
    const user = userEvent.setup();
    renderWithProviders(<AuthorialSetup />, { route: '/ineditas?modo=misto' });
    expect(await screen.findByText(/4 autorais e 7 oficiais disponíveis/)).toBeVisible();
    await user.click(screen.getByText('Matérias (todas)'));
    await user.click(screen.getByRole('checkbox', { name: /Direito Penal/ }));
    const difficulty = screen.getByRole('combobox', { name: 'Dificuldade das autorais' });
    await user.selectOptions(difficulty, 'facil');
    expect(screen.getByText(/0 autorais e 2 oficiais disponíveis/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Iniciar simulado' })).toBeDisabled();
    await user.selectOptions(difficulty, 'dificil');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Quantidade de questões' }), '2');
    await user.click(screen.getByRole('button', { name: 'Iniciar simulado' }));
    expect(startAuthorialSession).toHaveBeenCalledWith({
        mode: 'simulation', source: 'mixed', quantity: 2, subject: undefined, subjects: ['penal'], difficulty: 'dificil',
    });
});

it('inicia revisão autoral pelo número real de erros pendentes', async () => {
    login();
    const user = userEvent.setup();
    renderWithProviders(<AuthorialSetup />, { route: '/ineditas?modo=revisao' });
    expect(await screen.findByText('2 questões para revisar.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Iniciar revisão' }));
    expect(startAuthorialSession).toHaveBeenCalledWith({
        mode: 'review', source: 'authorial', quantity: 2, subject: undefined, difficulty: undefined,
    });
});

it('leva à autenticação antes de buscar uma sessão privada', async () => {
    renderSession();
    expect(await screen.findByRole('heading', { name: 'Acessar conta' })).toBeVisible();
    expect(screen.getByTestId('location')).toHaveTextContent('/entrar?next=%2Fineditas%2Fsessao%2Fsessao-1');
    expect(getAuthorialSession).not.toHaveBeenCalled();
});

it('libera comentários somente após correção, omite brancos e permite rever cada alternativa', async () => {
    login();
    vi.mocked(correctAuthorialSession).mockResolvedValue({
        score: 0,
        total_questions: 2,
        answers: { 'AUT-ficticia-1': 'a' },
        solutions: {
            'AUT-ficticia-1': {
                correta: 'b',
                gabarito: {
                    resumo: 'Resumo de teste',
                    explicacao: 'Comentário de teste',
                    alternativas: { a: 'Fundamento A', b: 'Fundamento B', c: 'Fundamento C', d: 'Fundamento D' },
                },
                referencias: [{ titulo: 'Referência de teste', localizador: 'Seção de teste', trecho: 'Trecho de teste' }],
            },
            '45:2': { correta: 'b' },
        },
    });
    const user = userEvent.setup();
    renderSession();
    expect(await screen.findByText(/Autoral · Direito Civil · Média/)).toBeVisible();
    expect(screen.queryByText('Gabarito comentado')).toBeNull();
    await user.click(screen.getByRole('radio', { name: /Opção de teste A/ }));
    const navigation = within(screen.getByRole('navigation', { name: 'Navegação entre questões' }));
    expect(navigation.queryByRole('button', { name: 'Finalizar sessão' })).not.toBeInTheDocument();
    await user.click(navigation.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByText(/Oficial · 45º Exame da OAB/)).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Questão 2 de 2' })).toHaveFocus();
    expect(navigation.queryByRole('button', { name: 'Próxima' })).not.toBeInTheDocument();
    await user.click(navigation.getByRole('button', { name: 'Finalizar sessão' }));
    const dialog = screen.getByRole('dialog', { name: 'Finalizar e corrigir?' });
    expect(dialog).toHaveTextContent('1 questão ficará em branco');
    expect(correctAuthorialSession).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Corrigir sessão' }));
    expect(correctAuthorialSession).toHaveBeenCalledWith('sessao-1', { 'AUT-ficticia-1': 'a' });
    expect(await screen.findByRole('heading', { name: 'Resultado da sessão' })).toHaveFocus();
    expect(screen.getByText('0 / 2')).toBeVisible();
    expect(screen.getByText('Resposta: B')).toBeVisible();
    expect(screen.getByText('Fundamento D')).toBeVisible();
    const references = screen.getByText('Referências jurídicas e bibliográficas (1)');
    expect(references.parentElement).not.toHaveAttribute('open');
    await user.click(references);
    expect(references.parentElement).toHaveAttribute('open');
    expect(screen.getByText('Trecho de teste')).toBeVisible();
    await user.click(navigation.getByRole('button', { name: 'Próxima' }));
    expect(navigation.getByRole('button', { name: 'Próxima' })).toBeDisabled();
    expect(navigation.queryByRole('button', { name: 'Finalizar sessão' })).not.toBeInTheDocument();
});

it('permite cancelar e depois finalizar uma sessão autoral inteiramente em branco', async () => {
    login();
    vi.mocked(getAuthorialSession).mockResolvedValue({ ...session, mode: 'training', questions: session.questions.slice(0, 1) });
    vi.mocked(correctAuthorialSession).mockResolvedValue({
        score: 0,
        total_questions: 1,
        answers: {},
        solutions: { 'AUT-ficticia-1': { correta: 'b' } },
    });
    const user = userEvent.setup();
    renderSession();
    const navigation = within(await screen.findByRole('navigation', { name: 'Navegação entre questões' }));
    expect(navigation.queryByRole('button', { name: 'Próxima' })).not.toBeInTheDocument();
    const finish = navigation.getByRole('button', { name: 'Finalizar sessão' });
    await user.click(finish);
    let dialog = screen.getByRole('dialog', { name: 'Finalizar e corrigir?' });
    expect(dialog).toHaveTextContent('1 questão ficará em branco');
    await user.click(within(dialog).getByRole('button', { name: 'Continuar respondendo' }));
    expect(correctAuthorialSession).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Questão 1 de 1' })).toBeVisible();
    expect(finish).toHaveFocus();

    await user.keyboard('{Enter}');
    dialog = screen.getByRole('dialog', { name: 'Finalizar e corrigir?' });
    await user.click(within(dialog).getByRole('button', { name: 'Corrigir sessão' }));
    expect(await screen.findByRole('heading', { name: 'Resultado da sessão' })).toHaveFocus();
    expect(correctAuthorialSession).toHaveBeenCalledExactlyOnceWith('sessao-1', {});
});

it('retoma respostas ao recarregar e ignora rascunho de outra identidade ou login', async () => {
    login();
    const user = userEvent.setup();
    let page = renderSession();
    await user.click(await screen.findByRole('radio', { name: /Opção de teste C/ }));
    page.unmount();

    page = renderSession();
    expect(await screen.findByRole('radio', { name: /Opção de teste C/ })).toBeChecked();
    page.unmount();

    login('5', 'outro-login');
    renderSession();
    expect(await screen.findByRole('radio', { name: /Opção de teste C/ })).not.toBeChecked();
});
