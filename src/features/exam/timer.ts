/** Segundos restantes até o prazo (arredondado para cima, nunca negativo). */
export function secondsLeft(deadline: number | null, now: number = Date.now()): number | null {
    if (!deadline) return null;
    return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function formatTime(seconds: number, withHours = false): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    if (withHours) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        return `${pad(hours)}:${pad(minutes)}:${pad(seconds % 60)}`;
    }
    return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}
