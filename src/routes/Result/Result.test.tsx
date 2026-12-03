import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { expect, it, vi } from 'vitest';
import { useExam } from '@/features/exam/ExamContext';
import type { ExamAction } from '@/features/exam/examReducer';
import { makeQuestion } from '@/features/exam/testQuestions';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import type { Option, SimulationMode } from '@/types/question';
import Result from './Result';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/features/share/shareImage', () => ({ renderShareImage: vi.fn(async () => null) }));

const QUESTIONS = Array.from({ length: 80 }, (_, index) => makeQuestion(index + 1, 'a'));

/** Monta uma prova finalizada: `correct` acertos, `wrong` erros (B) e o resto em branco. */
interface FinishedProps { correct: number; wrong?: number; mode?: SimulationMode; by?: 'user' | 'timeout'; total?: number }

function Finished({ correct, wrong = 0, mode = 'full', by = 'user', total = 80 }: FinishedProps) {
    const { state, dispatch } = useExam();
    useEffect(() => {
        const actions: ExamAction[] = [{
            type: 'start', questions: QUESTIONS.slice(0, total), mode, edition: '47', subject: null,
            reviewQueue: [], timerDurationMinutes: null, now: Date.now(),
        }];
        for (let index = 0; index < correct + wrong; index++) {
            const option: Option = index < correct ? 'a' : 'b';
            actions.push({ type: 'goTo', index }, { type: 'answer', option });
        }
        actions.push({ type: 'finish', by });
        actions.forEach(dispatch);
    }, [dispatch, correct, wrong, mode, by, total]);
    return state?.status === 'finished' ? <Result /> : null;
}

it('52 de 80 na prova completa mostra 65% e acima da linha de aprovação', () => {
    renderWithProviders(<Finished correct={52} wrong={20} />);

    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByText('52 de 80')).toBeInTheDocument();
    expect(screen.getByText('Acima da linha de aprovação (50%)')).toBeInTheDocument();
});

it('abaixo de 50% mostra a faixa abaixo da linha', () => {
    renderWithProviders(<Finished correct={30} />);
    expect(screen.getByText('Abaixo da linha de aprovação (50%)')).toBeInTheDocument();
});

it('fora da prova completa não mostra a linha de aprovação', () => {
    renderWithProviders(<Finished correct={3} total={5} mode="subject" />);
    expect(screen.queryByText(/linha de aprovação/)).not.toBeInTheDocument();
});

it('prova encerrada pelo tempo mostra o aviso', () => {
    renderWithProviders(<Finished correct={1} by="timeout" />);
    expect(screen.getByText(/O tempo acabou\./)).toBeInTheDocument();
});

it('"Só erros" mostra só as erradas e as em branco', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Finished correct={2} wrong={1} total={4} mode="subject" />);
    const map = screen.getByRole('navigation', { name: 'Questões da prova' });
    expect(within(map).getAllByRole('button')).toHaveLength(4);

    await user.click(screen.getByRole('checkbox', { name: 'Só erros' }));

    const labels = within(map).getAllByRole('button').map(button => button.getAttribute('aria-label'));
    expect(labels).toEqual(['Questão 3, errou', 'Questão 4, em branco']);
    expect(screen.getByRole('heading', { name: /Questão 3/ })).toBeInTheDocument();
});

it('anterior e próxima percorrem as questões com a resposta comentada', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Finished correct={1} wrong={1} total={3} mode="subject" />);

    expect(screen.getByRole('heading', { name: /Questão 1/ })).toBeInTheDocument();
    expect(screen.getByText('Comentário 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByRole('heading', { name: /Questão 2/ })).toBeInTheDocument();
    expect(screen.getByText('Errou', { selector: 'span' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByRole('heading', { name: /Questão 1/ })).toBeInTheDocument();
});

it('mostra os botões Novo simulado e Revisar erros', () => {
    renderWithProviders(<Finished correct={1} total={2} mode="subject" />);
    expect(screen.getByRole('link', { name: 'Novo simulado' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Revisar erros' })).toHaveAttribute('href', '/?modo=revisao');
});

it('sem resultado em memória volta para o início', () => {
    renderWithProviders(<><Result /><LocationDisplay /></>, { route: '/resultado' });
    expect(screen.getByTestId('location')).toHaveTextContent('/');
    expect(screen.getByTestId('location')).not.toHaveTextContent('resultado');
});

it('visitante vê o convite com o número de questões erradas e volta ao resultado depois do cadastro', () => {
    renderWithProviders(<Finished correct={6} wrong={3} total={10} mode="quick" />);

    expect(screen.getByRole('heading', { name: 'Simulado rápido concluído' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Salve seu desempenho e revise as 4 questões que você errou' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', '/cadastro?next=%2Fresultado');
    expect(screen.getByRole('link', { name: 'Já tenho conta' })).toHaveAttribute('href', '/entrar?next=%2Fresultado');
});

it('com conta não mostra o convite, e todo simulado tem o cartão para compartilhar', () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    renderWithProviders(<Finished correct={46} wrong={34} />);

    expect(screen.queryByRole('link', { name: 'Criar conta grátis' })).not.toBeInTheDocument();
    const share = screen.getByRole('region', { name: 'Desafie seus amigos' });
    expect(share).toHaveTextContent('Fiz 46/80 no 47º Exame no Simu OAB: nota de aprovação na 1ª fase!');
    const colors = within(share).getAllByRole('radio');
    expect(colors.map(item => item.getAttribute('aria-label'))).toEqual(['Dourado', 'Azul', 'Verde claro', 'Vermelho', 'Rosa']);
    expect(within(share).getByRole('radio', { name: 'Dourado' })).toHaveAttribute('aria-checked', 'true');
    expect(within(share).getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=Fiz%2046%2F80/);
});

it('a revisão de erros não tem convite nem cartão', () => {
    renderWithProviders(<Finished correct={1} total={2} mode="review" />);
    expect(screen.queryByText('Desafie seus amigos')).not.toBeInTheDocument();
    expect(screen.queryByText(/Salve seu desempenho/)).not.toBeInTheDocument();
});

it('a prévia do cartão que não carrega some, sem mostrar o texto alternativo', async () => {
    const { renderShareImage } = await import('@/features/share/shareImage');
    vi.mocked(renderShareImage).mockResolvedValueOnce(new Blob(['x'], { type: 'image/png' }));
    renderWithProviders(<Finished correct={1} total={2} mode="subject" />);

    const preview = await screen.findByRole('img', { name: /Cartão do resultado/ });
    fireEvent.error(preview);

    expect(screen.queryByRole('img', { name: /Cartão do resultado/ })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Desafie seus amigos' })).toBeInTheDocument();
});

it('o site libera imagens blob: na política de segurança (prévia do cartão)', async () => {
    const { readFileSync } = await import('node:fs');
    const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] };
    const csp = config.headers.flatMap(rule => rule.headers).find(header => header.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp).toMatch(/img-src [^;]*\bblob:/);
});

it('as cores exclusivas do cartão só aparecem para quem recebeu a liberação', async () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    localStorage.setItem('extra_themes', JSON.stringify(['plum', 'card-white-gray']));
    const user = userEvent.setup();
    renderWithProviders(<Finished correct={3} total={10} mode="quick" />);

    const share = screen.getByRole('region', { name: 'Desafie seus amigos' });
    expect(within(share).queryByRole('radio', { name: 'Roxo e preto' })).not.toBeInTheDocument();
    await user.click(within(share).getByRole('radio', { name: 'Branco e cinza' }));

    expect(within(share).getByRole('radio', { name: 'Branco e cinza' })).toHaveAttribute('aria-checked', 'true');
    expect(localStorage.getItem('share_card_color')).toBe('card-white-gray');
});
