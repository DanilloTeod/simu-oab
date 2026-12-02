import { describe, expect, it } from 'vitest';
import { isIos } from './InstallHint';
import { browserBottomInset } from './viewport';

describe('browserBottomInset', () => {
    it('mede quanto a barra do navegador cobre do fim da tela', () => {
        expect(browserBottomInset(800, { height: 750, offsetTop: 0, scale: 1 })).toBe(50);
    });

    it('ignora teclado aberto, zoom e telas sem barra', () => {
        expect(browserBottomInset(800, { height: 450, offsetTop: 0, scale: 1 })).toBe(0);
        expect(browserBottomInset(800, { height: 400, offsetTop: 100, scale: 2 })).toBe(0);
        expect(browserBottomInset(800, { height: 800, offsetTop: 0, scale: 1 })).toBe(0);
    });
});

describe('isIos', () => {
    it('reconhece iPhone e iPad (que se apresenta como Mac com toque)', () => {
        expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
        expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
        expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
        expect(isIos('Mozilla/5.0 (Linux; Android 14)', 5)).toBe(false);
    });
});
