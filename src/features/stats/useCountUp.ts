import { useEffect, useState } from 'react';

function prefersMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Número que sobe de 0 até `target` ao abrir a tela (instantâneo com "reduzir movimento"). */
export function useCountUp(target: number, duration = 700): number {
    const [value, setValue] = useState(() => (prefersMotion() ? 0 : target));
    useEffect(() => {
        if (!prefersMotion()) {
            setValue(target);
            return;
        }
        let frame = 0;
        const start = performance.now();
        const tick = (now: number) => {
            const progress = Math.min(1, (now - start) / duration);
            const eased = 1 - (1 - progress) ** 3;
            setValue(target * eased);
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [target, duration]);
    return value;
}
