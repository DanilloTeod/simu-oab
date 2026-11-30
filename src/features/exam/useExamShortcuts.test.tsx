import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useExamShortcuts, type ShortcutHandlers } from './useExamShortcuts';

function handlers(): ShortcutHandlers {
    return { answer: vi.fn(), next: vi.fn(), prev: vi.fn(), toggleMark: vi.fn(), reveal: vi.fn(), finish: vi.fn() };
}

function Harness({ h, enabled = true }: { h: ShortcutHandlers; enabled?: boolean }) {
    useExamShortcuts(h, enabled);
    return <input aria-label="campo" />;
}

it('A–D respondem, setas navegam, M marca, R mostra a resposta e F finaliza', () => {
    const h = handlers();
    render(<Harness h={h} />);

    fireEvent.keyDown(document.body, { key: 'c' });
    fireEvent.keyDown(document.body, { key: 'D' });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    fireEvent.keyDown(document.body, { key: 'm' });
    fireEvent.keyDown(document.body, { key: 'r' });
    fireEvent.keyDown(document.body, { key: 'f' });

    expect(h.answer).toHaveBeenNthCalledWith(1, 'c');
    expect(h.answer).toHaveBeenNthCalledWith(2, 'd');
    expect(h.next).toHaveBeenCalledTimes(1);
    expect(h.prev).toHaveBeenCalledTimes(1);
    expect(h.toggleMark).toHaveBeenCalledTimes(1);
    expect(h.reveal).toHaveBeenCalledTimes(1);
    expect(h.finish).toHaveBeenCalledTimes(1);
});

it('não age com o foco num campo de texto', () => {
    const h = handlers();
    const { getByLabelText } = render(<Harness h={h} />);

    fireEvent.keyDown(getByLabelText('campo'), { key: 'a' });
    fireEvent.keyDown(getByLabelText('campo'), { key: 'ArrowRight' });

    expect(h.answer).not.toHaveBeenCalled();
    expect(h.next).not.toHaveBeenCalled();
});

it('não age com Ctrl, Meta ou Alt pressionados', () => {
    const h = handlers();
    render(<Harness h={h} />);

    fireEvent.keyDown(document.body, { key: 'a', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'r', metaKey: true });
    fireEvent.keyDown(document.body, { key: 'f', altKey: true });

    expect(h.answer).not.toHaveBeenCalled();
    expect(h.reveal).not.toHaveBeenCalled();
    expect(h.finish).not.toHaveBeenCalled();
});

it('Shift+F não finaliza (fica reservado para o modo foco)', () => {
    const h = handlers();
    render(<Harness h={h} />);
    fireEvent.keyDown(document.body, { key: 'F', shiftKey: true });
    expect(h.finish).not.toHaveBeenCalled();
});

it('desligado não faz nada', () => {
    const h = handlers();
    render(<Harness h={h} enabled={false} />);
    fireEvent.keyDown(document.body, { key: 'a' });
    expect(h.answer).not.toHaveBeenCalled();
});
