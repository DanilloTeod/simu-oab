import { useEffect, useRef, useState } from 'react';
import { secondsLeft } from './timer';

/** Segundos restantes até o prazo, atualizados a cada segundo. Chama onExpire uma vez ao chegar a zero. */
export function useCountdown(deadline: number | null, onExpire: () => void): number | null {
    const [seconds, setSeconds] = useState(() => secondsLeft(deadline));
    const onExpireRef = useRef(onExpire);
    onExpireRef.current = onExpire;

    useEffect(() => {
        if (deadline === null) {
            setSeconds(null);
            return;
        }
        let expired = false;
        const tick = () => {
            const left = secondsLeft(deadline) ?? 0;
            setSeconds(left);
            if (left === 0 && !expired) {
                expired = true;
                onExpireRef.current();
            }
        };
        tick();
        const interval = window.setInterval(tick, 1000);
        return () => window.clearInterval(interval);
    }, [deadline]);

    return seconds;
}
