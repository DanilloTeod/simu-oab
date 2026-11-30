import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useExam } from '@/features/exam/ExamContext';
import { makeQuestion } from '@/features/exam/testQuestions';
import { renderWithProviders } from '@/test/renderApp';
import Exam from './Exam';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/exams', () => ({ submitExam: vi.fn(async () => undefined) }));
vi.mock('@/api/review', () => ({ submitReview: vi.fn() }));
vi.mock('@/api/questions', () => ({ loadEditionQuestions: vi.fn(), loadReviewQuestions: vi.fn() }));

const QUESTIONS = Array.from({ length: 6 }, (_, index) => makeQuestion(index + 1, 'a'));

function Started() {
    const { state, dispatch } = useExam();
    useEffect(() => {
        dispatch({
            type: 'start', questions: QUESTIONS, mode: 'full', edition: '47', subject: null,
            reviewQueue: [], timerDurationMinutes: 300, now: Date.now(),
        });
    }, [dispatch]);
    return state ? <Exam /> : null;
}

afterEach(() => document.documentElement.removeAttribute('data-focus'));

it('ligar o modo foco aplica a paleta e esconde o mapa lateral', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);
    expect(screen.getByRole('navigation', { name: 'Mapa da prova' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Modo foco' }));

    expect(document.documentElement.dataset.focus).toBe('on');
    expect(localStorage.getItem('exam_focus_mode')).toBe('on');
    expect(screen.queryByRole('navigation', { name: 'Mapa da prova' })).not.toBeInTheDocument();
    expect(screen.getByText('01/06')).toBeInTheDocument();
    expect(screen.getByRole('timer', { name: 'Tempo restante' })).toHaveTextContent(/^0?4:59:5\d$|^05:00:00$/);
});

it('no modo foco o mapa abre por um botão', async () => {
    const user = userEvent.setup();
    localStorage.setItem('exam_focus_mode', 'on');
    renderWithProviders(<Started />);

    await user.click(screen.getByRole('button', { name: 'Mapa' }));
    const map = screen.getByRole('navigation', { name: 'Mapa da prova' });
    await user.click(within(map).getByRole('button', { name: /^Questão 4\b/ }));

    expect(screen.getByRole('heading', { name: /Questão 4/ })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Mapa da prova' })).not.toBeInTheDocument();
});

it('a preferência sobrevive a um remount', () => {
    localStorage.setItem('exam_focus_mode', 'on');
    const { unmount } = renderWithProviders(<Started />);
    expect(document.documentElement.dataset.focus).toBe('on');

    unmount();
    expect(document.documentElement.dataset.focus).toBeUndefined();

    renderWithProviders(<Started />);
    expect(document.documentElement.dataset.focus).toBe('on');
    expect(screen.getByRole('button', { name: 'Modo foco' })).toHaveAttribute('aria-pressed', 'true');
});

it('Shift+F alterna o modo foco e f continua finalizando', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    await user.keyboard('{Shift>}F{/Shift}');
    expect(document.documentElement.dataset.focus).toBe('on');
    await user.keyboard('{Shift>}F{/Shift}');
    expect(document.documentElement.dataset.focus).toBeUndefined();
    expect(localStorage.getItem('exam_focus_mode')).toBe('off');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
