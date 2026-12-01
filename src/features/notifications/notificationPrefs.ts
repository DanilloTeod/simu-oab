// Preferência do aluno de receber (ou não) as notificações do site: os avisos que
// aparecem no canto da tela e o som que os acompanha. Fica salva neste navegador.

const STORAGE_KEY = 'site_notifications';

export function loadNotificationsEnabled(): boolean {
    try {
        return localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch {
        return true;
    }
}

export function saveNotificationsEnabled(enabled: boolean): void {
    try {
        if (enabled) localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, 'off');
    } catch {
        // Sem armazenamento: vale só para esta visita.
    }
}
