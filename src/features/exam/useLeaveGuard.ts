import { useEffect } from 'react';

/** Pede confirmação do navegador ao fechar ou recarregar a aba no meio da prova. */
export function useLeaveGuard(active: boolean): void {
    useEffect(() => {
        if (!active) return;
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [active]);
}
