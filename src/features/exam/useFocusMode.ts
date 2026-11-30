import { useCallback, useEffect, useState } from 'react';

export const FOCUS_MODE_KEY = 'exam_focus_mode';

function readFocusMode(): boolean {
    try {
        return localStorage.getItem(FOCUS_MODE_KEY) === 'on';
    } catch {
        return false;
    }
}

/**
 * Modo foco da prova (layout "C"). A preferência fica no localStorage e, enquanto
 * ligado, o <html> recebe data-focus="on" (paleta escura em focus.css). Ao desligar
 * ou sair da prova, o atributo sai e o tema escolhido volta.
 */
export function useFocusMode(): [on: boolean, toggle: () => void] {
    const [on, setOn] = useState(readFocusMode);

    useEffect(() => {
        const root = document.documentElement;
        if (on) root.dataset.focus = 'on';
        else delete root.dataset.focus;
        return () => {
            delete root.dataset.focus;
        };
    }, [on]);

    const toggle = useCallback(() => {
        setOn(current => {
            const next = !current;
            try {
                localStorage.setItem(FOCUS_MODE_KEY, next ? 'on' : 'off');
            } catch {
                // Sem armazenamento: vale só para esta visita.
            }
            return next;
        });
    }, []);

    return [on, toggle];
}
