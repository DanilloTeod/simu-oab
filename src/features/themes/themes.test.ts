import assert from 'node:assert/strict';
import { test } from 'vitest';
import { applySavedTheme, canUsePersonalTheme, setSiteTheme, THEMES } from './themes';

function configureBrowserStorage(values: Record<string, string> = {}) {
    localStorage.clear();
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
    delete document.documentElement.dataset.theme;
}

test('tema pessoal pode ser aplicado quando o backend concede a permissão', () => {
    configureBrowserStorage({
        token_oab: 'token',
        can_use_personal_theme: 'true',
    });

    assert.equal(canUsePersonalTheme(), true);
    assert.equal(setSiteTheme('personal'), true);
    assert.equal(document.documentElement.dataset.theme, 'personal');
});

test('tema pessoal é bloqueado sem a permissão do backend', () => {
    configureBrowserStorage({
        token_oab: 'token',
        user_name: 'Aluna de teste',
        site_theme: 'personal',
        can_use_personal_theme: 'false',
    });

    assert.equal(canUsePersonalTheme(), false);
    assert.equal(setSiteTheme('personal'), false);
    assert.equal(applySavedTheme(), 'ocean');
    assert.equal(document.documentElement.dataset.theme, 'ocean');
});

test('administradores também recebem a permissão do tema pessoal do backend', () => {
    configureBrowserStorage({
        token_oab: 'token',
        is_admin: 'true',
        can_use_personal_theme: 'true',
    });

    assert.equal(canUsePersonalTheme(), true);
});

test('novos temas escuros podem ser selecionados e persistidos', () => {
    configureBrowserStorage();
    const darkThemes = [
        'paper-dark',
        'mist-dark',
        'ocean-dark',
        'forest-dark',
        'sunset-dark',
    ];

    for (const theme of darkThemes) {
        assert.equal(setSiteTheme(theme), true);
        assert.equal(document.documentElement.dataset.theme, theme);
        assert.equal(applySavedTheme(), theme);
    }
});

test('valor legado purple vira plum', () => {
    configureBrowserStorage({ site_theme: 'purple' });

    assert.equal(applySavedTheme(), 'plum');
    assert.equal(document.documentElement.dataset.theme, 'plum');
});

test('tema pessoal salvo sem permissão volta para ocean', () => {
    configureBrowserStorage({ site_theme: 'personal' });

    assert.equal(applySavedTheme(), 'ocean');
});

test('tema desconhecido volta para ocean', () => {
    configureBrowserStorage({ site_theme: 'neon' });

    assert.equal(applySavedTheme(), 'ocean');
});

test('lista de temas mantém os 12 temas com os rótulos atuais', () => {
    assert.deepEqual(THEMES.map(theme => [theme.id, theme.label]), [
        ['paper', 'Papel'],
        ['mist', 'Névoa'],
        ['ocean', 'Oceano'],
        ['forest', 'Floresta'],
        ['plum', 'Ameixa'],
        ['sunset', 'Pôr do sol'],
        ['paper-dark', 'Papel escuro'],
        ['mist-dark', 'Névoa escura'],
        ['ocean-dark', 'Oceano noturno'],
        ['forest-dark', 'Floresta noturna'],
        ['sunset-dark', 'Pôr do sol noturno'],
        ['personal', 'Roxo personalizado'],
    ]);
});
