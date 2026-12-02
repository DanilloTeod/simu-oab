import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { getEmailTemplatePreview, getEmailTemplates, sendTestEmail } from '@/api/admin';
import { renderWithProviders } from '@/test/renderApp';
import { EmailTemplates } from './EmailTemplates';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/admin', () => ({
    getEmailTemplates: vi.fn(async () => ({
        modelos: [
            { id: 'agradecimento', nome: 'Agradecimento ao apoiador', destinatario: 'Quem fez um Pix.', assunto: 'Obrigado' },
            { id: 'redefinir-senha', nome: 'Redefinição de senha', destinatario: 'Quem esqueceu.', assunto: 'Redefinição de senha' },
        ],
        email_configurado: true,
        seu_email: 'admin@example.com',
    })),
    getEmailTemplatePreview: vi.fn(async (id: string) => ({ assunto: `Assunto ${id}`, html: '<p>oi</p>', texto: 'oi' })),
    sendTestEmail: vi.fn(async () => ({ mensagem: 'Email de teste enviado para admin@example.com.' })),
}));

it('mostra a prévia de cada email e envia o teste para o admin', async () => {
    const user = userEvent.setup();
    renderWithProviders(<EmailTemplates />);

    expect(await screen.findByText('Assunto agradecimento')).toBeInTheDocument();
    expect(getEmailTemplates).toHaveBeenCalled();
    expect(screen.getByTitle('Prévia: Agradecimento ao apoiador')).toHaveAttribute('sandbox', '');

    await user.click(screen.getByRole('button', { name: /redefinição de senha/i }));
    expect(await screen.findByText('Assunto redefinir-senha')).toBeInTheDocument();
    expect(getEmailTemplatePreview).toHaveBeenLastCalledWith('redefinir-senha');

    const field = screen.getByLabelText('Enviar teste para');
    expect(field).toHaveValue('admin@example.com');
    await user.clear(field);
    await user.type(field, 'outro@example.com');
    await user.click(screen.getByRole('button', { name: /enviar teste/i }));
    expect(sendTestEmail).toHaveBeenCalledWith('redefinir-senha', 'outro@example.com');
    const toast = await screen.findByText('Email de teste enviado para admin@example.com.');
    expect(within(toast.closest('section')!).getByText(/enviado/)).toBeInTheDocument();
});
