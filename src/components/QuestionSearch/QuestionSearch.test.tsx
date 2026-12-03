import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { loadEditionQuestions } from '@/api/questions';
import { AppLayout } from '@/components/AppLayout/AppLayout';
import { makeGabarito, makeQuestion } from '@/features/exam/testQuestions';
import { renderWithProviders } from '@/test/renderApp';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/donation', () => ({ getPublicDonation: vi.fn(async () => ({ ativo: false })) }));
vi.mock('@/api/questions', () => ({ loadEditionQuestions: vi.fn() }));
vi.mock('virtual:indice-busca', () => ({
    INDICE: [
        ['41', 36, 'civil', 'Questão anterior.'],
        ['41', 37, 'civil', 'Joana quer a usucapião extraordinária do imóvel.'],
        ['41', 38, 'penal', 'Carlos foi denunciado por furto.'],
    ],
}));

beforeEach(() => {
    vi.mocked(loadEditionQuestions).mockResolvedValue([
        makeQuestion(36, 'a', { materia: 'civil', enunciado: 'Questão anterior.' }),
        makeQuestion(37, 'c', { materia: 'civil', enunciado: 'Joana quer a usucapião extraordinária do imóvel.', gabarito: makeGabarito('Art. 1.238 do Código Civil.') }),
        makeQuestion(38, 'b', { materia: 'penal', enunciado: 'Carlos foi denunciado por furto.' }),
    ]);
});

function renderLayout() {
    return renderWithProviders(
        <Routes>
            <Route element={<AppLayout />}>
                <Route index element={<p>Início</p>} />
            </Route>
        </Routes>,
    );
}

it('Ctrl+K abre a busca, acha pela edição e número e mostra o gabarito comentado', async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.keyboard('{Control>}k{/Control}');
    const dialog = screen.getByRole('dialog', { name: 'Buscar questões' });
    await user.type(within(dialog).getByRole('combobox'), '41 37');
    const option = await within(dialog).findByRole('option', { name: /41º Exame · Questão 37/ });
    expect(option).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Enter}');
    expect(await within(dialog).findByText('Joana quer a usucapião extraordinária do imóvel.')).toBeInTheDocument();
    expect(loadEditionQuestions).toHaveBeenCalledWith('41');

    // Tenta responder: errou a B, gabarito C com o comentário.
    await user.click(within(dialog).getByRole('button', { name: /^B/ }));
    expect(within(dialog).getByText('Errou')).toBeInTheDocument();
    expect(within(dialog).getByText('Art. 1.238 do Código Civil.')).toBeInTheDocument();

    // Próxima questão da mesma edição e volta para os resultados com Esc.
    await user.click(within(dialog).getByRole('button', { name: 'Próxima' }));
    expect(await within(dialog).findByText('Carlos foi denunciado por furto.')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(within(dialog).getByRole('combobox')).toHaveValue('41 37');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('o botão do menu abre a busca e acha por trecho do enunciado', async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getAllByRole('button', { name: /buscar questões/i })[0]);
    const dialog = screen.getByRole('dialog', { name: 'Buscar questões' });
    await user.clear(within(dialog).getByRole('combobox'));
    await user.type(within(dialog).getByRole('combobox'), 'usucapiao');
    const options = await within(dialog).findAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0].querySelector('mark')).toHaveTextContent('usucapião');

    // Sem responder: só mostra o gabarito, sem etiqueta "Em branco".
    await user.click(options[0]);
    await user.click(await within(dialog).findByRole('button', { name: 'Ver gabarito comentado' }));
    expect(within(dialog).getByText('Gabarito')).toBeInTheDocument();
    expect(within(dialog).queryByText('Em branco')).not.toBeInTheDocument();
});
