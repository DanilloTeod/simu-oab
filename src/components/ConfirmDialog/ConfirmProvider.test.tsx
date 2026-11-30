import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { ConfirmProvider, useConfirm } from './ConfirmProvider';

function Trigger() {
    const confirm = useConfirm();
    const [result, setResult] = useState('nada');
    return (
        <>
            <button
                type="button"
                onClick={async () => setResult(String(await confirm({ title: 'Finalizar a prova?', message: 'Confira antes.' })))}
            >
                abrir
            </button>
            <output>{result}</output>
        </>
    );
}

it('resolve true ao confirmar', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ConfirmProvider><Trigger /></ConfirmProvider></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'abrir' }));
    expect(screen.getByRole('dialog', { name: 'Finalizar a prova?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(screen.getByRole('status')).toHaveTextContent('true');
    expect(screen.queryByRole('dialog')).toBeNull();
});

it('resolve false com Esc', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ConfirmProvider><Trigger /></ConfirmProvider></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'abrir' }));
    await user.keyboard('{Escape}');

    expect(screen.getByRole('status')).toHaveTextContent('false');
});

it('resolve false ao cancelar', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ConfirmProvider><Trigger /></ConfirmProvider></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'abrir' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('status')).toHaveTextContent('false');
});
