// Quantas chamadas estão esperando o servidor voltar (ex.: Reload no
// PythonAnywhere). Enquanto houver alguma, o site mostra "Atualizando,
// tentando de novo…". Guardado fora do React para o cliente HTTP poder
// avisar sem depender de contexto; os componentes leem com useSyncExternalStore.

let waiting = 0;
const listeners = new Set<() => void>();

function emit() {
    listeners.forEach(listener => listener());
}

export const serverStatus = {
    /** Uma chamada começou a esperar; devolve a função que encerra a espera. */
    startWaiting(): () => void {
        waiting += 1;
        emit();
        let done = false;
        return () => {
            if (done) return;
            done = true;
            waiting -= 1;
            emit();
        };
    },
    isWaiting(): boolean {
        return waiting > 0;
    },
    subscribe(listener: () => void): () => void {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
};
