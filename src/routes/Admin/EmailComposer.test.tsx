import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createCustomEmail, previewCustomEmail, sendCustomEmailBatch } from '@/api/admin';
import { renderWithProviders } from '@/test/renderApp';
import { EmailsTab } from './EmailsTab';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
const cota = { limite_24h: 400, usados_24h: 0, disponiveis: 400, libera_em: null };
const enviado = {
    id: 7, assunto: 'Novidade', titulo: '', corpo: 'Oi', botao_texto: '', botao_url: '', publico: 'selecionados',
    status: 'concluido', total: 1, enviados: 1, falhas: 0, ignorados: 0, pendentes: 0, criado_em: null, concluido_em: null,
};
vi.mock('@/api/admin', () => ({
    getEmailTemplates: vi.fn(async () => ({ modelos: [], email_configurado: true, seu_email: 'admin@example.com' })),
    getEmailTemplatePreview: vi.fn(),
    sendTestEmail: vi.fn(),
    getCustomEmails: vi.fn(async () => ({ comunicados: [], cota, email_configurado: true })),
    previewCustomEmail: vi.fn(async () => ({ assunto: 'Novidade', html: '<p>oi</p>', destinatarios: 1, ignorados: 0, cota })),
    sendCustomEmailTest: vi.fn(async () => ({ mensagem: 'ok' })),
    createCustomEmail: vi.fn(async () => ({ comunicado: { ...enviado, status: 'pendente', enviados: 0, pendentes: 1 }, cota })),
    sendCustomEmailBatch: vi.fn(async () => ({ comunicado: enviado, cota, situacao: 'fim' })),
    cancelCustomEmail: vi.fn(),
}));

const students = [
    { id: 2, name: 'Ana Souza', email: 'ana@example.com', is_admin: false, online: false, last_access: null, accepts_notices: true, simulations: [] },
    { id: 3, name: 'Bruno Lima', email: 'bruno@example.com', is_admin: false, online: false, last_access: null, accepts_notices: false, simulations: [] },
];

it('abre "Escrever email", escolhe um aluno, confere a prévia e envia em lotes', async () => {
    const user = userEvent.setup();
    localStorage.clear();
    renderWithProviders(<EmailsTab students={students} />, { route: '/admin?aba=emails' });

    expect(screen.getByRole('button', { name: /testar modelos/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /escrever email/i }));

    await user.click(screen.getByRole('radio', { name: /alunos escolhidos/i }));
    expect(screen.getByText('sem avisos')).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText('Buscar por nome ou email'), 'ana');
    await user.click(screen.getByRole('checkbox'));

    await user.type(screen.getByLabelText('Assunto'), 'Novidade');
    await user.type(screen.getByLabelText('Texto'), 'Oi');
    await waitFor(() => expect(previewCustomEmail).toHaveBeenCalled());
    expect(previewCustomEmail).toHaveBeenLastCalledWith(expect.objectContaining({ publico: 'selecionados', estudante_ids: [2] }));

    await user.click(await screen.findByRole('button', { name: 'Enviar para 1 aluno' }));
    await user.click(await screen.findByRole('button', { name: 'Enviar agora' }));
    await waitFor(() => expect(sendCustomEmailBatch).toHaveBeenCalledWith(7));
    expect(createCustomEmail).toHaveBeenCalledWith(expect.objectContaining({ assunto: 'Novidade' }), 1);
    expect(await screen.findByText('Email enviado para 1 aluno.')).toBeInTheDocument();
});
