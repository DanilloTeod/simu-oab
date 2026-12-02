import { describe, expect, it } from 'vitest';
import { mobileDonationPlace } from './useDonation';

describe('mobileDonationPlace', () => {
    it('prefere o topo da home quando está marcado', () => {
        expect(mobileDonationPlace(['rodape', 'menu', 'inicio', 'topo'])).toBe('topo');
    });

    it('sem o topo, usa o rodapé', () => {
        expect(mobileDonationPlace(['inicio', 'rodape', 'menu'])).toBe('rodape');
    });

    it('o menu lateral nunca aparece no celular', () => {
        expect(mobileDonationPlace(['menu'])).toBeNull();
    });
});
