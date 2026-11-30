import { expect, it } from 'vitest';
import { formatTime, secondsLeft } from './timer';

it('formatTime mostra horas quando pedido', () => {
    expect(formatTime(3725, true)).toBe('01:02:05');
});

it('formatTime sem horas mostra minutos e segundos', () => {
    expect(formatTime(65)).toBe('01:05');
});

it('secondsLeft sem prazo devolve null', () => {
    expect(secondsLeft(null)).toBeNull();
});

it('secondsLeft arredonda para cima e nunca fica negativo', () => {
    expect(secondsLeft(10_500, 10_000)).toBe(1);
    expect(secondsLeft(9_000, 10_000)).toBe(0);
});
