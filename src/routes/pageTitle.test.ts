import { describe, expect, it } from 'vitest';
import { HOME_TITLE, pageTitle } from './pageTitle';

describe('pageTitle', () => {
    it('a tela inicial mantém o título de SEO', () => {
        expect(pageTitle('/')).toBe(HOME_TITLE);
    });

    it('as demais telas usam "<tela> · Simu OAB"', () => {
        expect(pageTitle('/simulado')).toBe('Simulado · Simu OAB');
        expect(pageTitle('/ineditas')).toBe('Questões inéditas · Simu OAB');
        expect(pageTitle('/ineditas/sessao/exemplo')).toBe('Sessão de questões inéditas · Simu OAB');
        expect(pageTitle('/conta/historico')).toBe('Histórico · Simu OAB');
        expect(pageTitle('/admin')).toBe('Painel administrativo · Simu OAB');
    });

    it('ignora a barra no fim do caminho', () => {
        expect(pageTitle('/entrar/')).toBe('Entrar · Simu OAB');
    });

    it('caminho desconhecido vira página não encontrada', () => {
        expect(pageTitle('/qualquer-coisa')).toBe('Página não encontrada · Simu OAB');
    });
});
