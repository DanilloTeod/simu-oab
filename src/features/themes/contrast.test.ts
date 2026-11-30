import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { THEMES } from './themes';

const readCss = (file: string) =>
    readFileSync(join(process.cwd(), 'src/styles', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const css = readCss('tokens.css') + readCss('focus.css');

function blockVariables(selector: string): Record<string, string> {
    const vars: Record<string, string> = {};
    const pattern = /([^{}]+)\{([^}]*)\}/g;
    for (const match of css.matchAll(pattern)) {
        const selectors = match[1].split(',').map(item => item.trim());
        if (!selectors.includes(selector)) continue;
        for (const decl of match[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
            vars[decl[1]] = decl[2].trim();
        }
    }
    return vars;
}

function themeVariables(id: string): Record<string, string> {
    return {
        ...blockVariables(':root'),
        ...blockVariables(`:root[data-theme="${id}"]`),
        ...(id.endsWith('-dark') ? blockVariables(':root[data-theme$="-dark"]') : {}),
    };
}

function luminance(hex: string): number {
    const value = hex.replace('#', '');
    const channels = [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16) / 255);
    const [r, g, b] = channels.map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
}

const PAIRS: [string, string][] = [
    ['--theme-text', '--theme-page'],
    ['--theme-text', '--theme-surface'],
    ['--theme-muted', '--theme-surface'],
    ['--theme-muted', '--theme-page'],
    ['--theme-accent-text', '--theme-surface'],
    ['--theme-accent-contrast', '--theme-accent'],
    ['--theme-nav-text', '--theme-nav-bg'],
    ['--theme-nav-muted', '--theme-nav-bg'],
    ['--theme-input-text', '--theme-input-bg'],
    ['--theme-success-text', '--theme-surface'],
    ['--theme-warning-text', '--theme-surface'],
    ['--theme-danger-text', '--theme-surface'],
];

for (const theme of THEMES) {
    it.each(PAIRS)(`tema ${theme.id}: %s sobre %s tem contraste de pelo menos 4,5:1`, (fg, bg) => {
        const vars = themeVariables(theme.id);
        expect(vars[fg], `${fg} definido`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(vars[bg], `${bg} definido`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(contrastRatio(vars[fg], vars[bg])).toBeGreaterThanOrEqual(4.5);
    });
}

it('modo foco: texto e acento sobre o fundo têm contraste suficiente', () => {
    const vars = blockVariables(':root[data-focus="on"]');
    expect(contrastRatio(vars['--theme-text'], vars['--theme-page'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(vars['--theme-muted'], vars['--theme-surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(vars['--theme-accent-contrast'], vars['--theme-accent'])).toBeGreaterThanOrEqual(4.5);
});
