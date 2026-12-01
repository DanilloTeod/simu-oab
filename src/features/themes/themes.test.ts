import assert from 'node:assert/strict';
import { test } from 'vitest';
import { applySavedTheme, availableThemes, canUseTheme, EXTRA_THEMES, setSiteTheme, THEMES, unlockedThemes } from './themes';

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

    assert.equal(canUseTheme('personal'), true);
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

    assert.equal(canUseTheme('personal'), false);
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

    assert.equal(canUseTheme('personal'), true);
});

test('temas escuros podem ser selecionados e persistidos quando liberados', () => {
    configureBrowserStorage({
        token_oab: 'token',
        extra_themes: JSON.stringify(['mist-dark', 'forest-dark']),
    });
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

test('valor legado purple vira plum quando liberado', () => {
    configureBrowserStorage({ site_theme: 'purple', token_oab: 'token', extra_themes: '["plum"]' });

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

test('sem conta, só os seis temas básicos ficam disponíveis', () => {
    configureBrowserStorage();

    assert.deepEqual(availableThemes().map(theme => theme.id), [
        'paper', 'ocean', 'sunset', 'paper-dark', 'ocean-dark', 'sunset-dark',
    ]);
    assert.deepEqual(EXTRA_THEMES.map(theme => theme.id), [
        'mist', 'forest', 'plum', 'mist-dark', 'forest-dark', 'personal',
    ]);
    for (const theme of EXTRA_THEMES) assert.equal(setSiteTheme(theme.id), false);
});

test('temas liberados pelo backend entram na lista', () => {
    configureBrowserStorage({ token_oab: 'token', extra_themes: '["forest","neon"]' });

    assert.deepEqual(unlockedThemes(), ['forest']);
    assert.equal(availableThemes().some(theme => theme.id === 'forest'), true);
    assert.equal(availableThemes().some(theme => theme.id === 'plum'), false);
    assert.equal(setSiteTheme('forest'), true);
});

test('tema liberado salvo volta para ocean depois do logout ou da remoção', () => {
    configureBrowserStorage({ token_oab: 'token', extra_themes: '["plum"]', site_theme: 'plum' });
    assert.equal(applySavedTheme(), 'plum');

    localStorage.setItem('extra_themes', '[]');
    assert.equal(applySavedTheme(), 'ocean');
});

test('lista de temas extras corrompida é ignorada', () => {
    configureBrowserStorage({ token_oab: 'token', extra_themes: '{quebrado' });

    assert.deepEqual(unlockedThemes(), []);
});
