import { useEffect, useRef } from 'react';
import { isOption, type Option } from '@/types/question';

export interface ShortcutHandlers {
    answer(option: Option): void;
    next(): void;
    prev(): void;
    toggleMark(): void;
    reveal(): void;
    finish(): void;
    /** Shift+F: liga/desliga o modo foco. */
    toggleFocus?(): void;
}

function isTyping(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
}

/**
 * Atalhos da prova: A–D respondem, ←/→ navegam, M marca, R mostra a resposta, F finaliza,
 * Shift+F alterna o modo foco.
 * Não agem enquanto o aluno digita num campo ou usa Ctrl/Cmd/Alt (atalhos do navegador).
 */
export function useExamShortcuts(handlers: ShortcutHandlers, enabled: boolean): void {
    const ref = useRef(handlers);
    ref.current = handlers;

    useEffect(() => {
        if (!enabled) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
            // Um diálogo aberto (ex.: confirmação) tem prioridade sobre os atalhos.
            if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
            const key = event.key.toLowerCase();
            const h = ref.current;

            if (isOption(key) && !event.shiftKey) h.answer(key);
            else if (event.key === 'ArrowRight') h.next();
            else if (event.key === 'ArrowLeft') h.prev();
            else if (key === 'm' && !event.shiftKey) h.toggleMark();
            else if (key === 'r' && !event.shiftKey) h.reveal();
            else if (key === 'f' && !event.shiftKey) h.finish();
            else if (key === 'f' && event.shiftKey && h.toggleFocus) h.toggleFocus();
            else return;
            event.preventDefault();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [enabled]);
}
