import { afterEach, expect, it } from 'vitest';
import { applySavedFont, DEFAULT_FONT, FONTS, setSiteFont } from './fonts';

afterEach(() => document.documentElement.removeAttribute('data-font'));

it('oferece a fonte padrão e a serifada', () => {
    expect(FONTS.map(font => font.id)).toEqual(['sans', 'serif']);
    expect(DEFAULT_FONT).toBe('sans');
});

it('escolher a serifada salva e aplica no <html>', () => {
    expect(setSiteFont('serif')).toBe(true);
    expect(localStorage.getItem('site_font')).toBe('serif');
    expect(document.documentElement.dataset.font).toBe('serif');
});

it('valor salvo inválido volta para a padrão', () => {
    localStorage.setItem('site_font', 'comic');
    expect(applySavedFont()).toBe('sans');
    expect(document.documentElement.dataset.font).toBe('sans');
    expect(setSiteFont('comic')).toBe(false);
});
