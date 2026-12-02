import { expect, it } from 'vitest';
import { buildShareContent, missingForPassing, reachesPassingScore } from './shareText';

it('a nota de aprovação da 1ª fase é 40 de 80, sem arredondar', () => {
    expect(reachesPassingScore(40, 80)).toBe(true);
    expect(reachesPassingScore(39, 80)).toBe(false);
    expect(missingForPassing(37, 80)).toBe(3);
    expect(missingForPassing(52, 80)).toBe(0);
});

it('prova completa com nota de aprovação ganha o selo', () => {
    const content = buildShareContent({ mode: 'full', edition: '47', subject: null, correct: 46, total: 80 });
    expect(content.headline).toBe('Fiz 46/80 no 47º Exame');
    expect(content.title).toBe('47º Exame da OAB');
    expect(content.badge).toBe('Nota de aprovação na 1ª fase!');
    expect(content.tag).toBe('Nota de aprovação ✓');
    expect(content.percentage).toBe(58);
    expect(content.message).toBe(
        'Fiz 46/80 no 47º Exame no Simu OAB: nota de aprovação na 1ª fase!\n'
        + 'Consegue bater minha nota? Treine grátis com provas reais da OAB e gabarito comentado: https://simu-oab.vercel.app',
    );
});

it('abaixo da nota de aprovação mostra quantos acertos faltaram', () => {
    const content = buildShareContent({ mode: 'full', edition: '47', subject: null, correct: 39, total: 80 });
    expect(content.badge).toBeNull();
    expect(content.tag).toBe('Faltou 1 acerto');
    expect(content.message).toMatch(/^Fiz 39\/80 no 47º Exame no Simu OAB \(49% de acertos\)\./);
});

it('simulado rápido e por matéria nunca falam em aprovação', () => {
    const quick = buildShareContent({ mode: 'quick', edition: 'varias', subject: null, correct: 9, total: 10 });
    expect(quick.headline).toBe('Acertei 9 de 10 no simulado rápido');
    expect([quick.badge, quick.showPassLine, quick.tag]).toEqual([null, false, 'Várias matérias']);
    const subject = buildShareContent({ mode: 'subject', edition: 'varias', subject: 'penal', correct: 7, total: 10 });
    expect(subject.headline).toMatch(/^Acertei 7 de 10 em /);
    expect(subject.tag).toBe('Várias edições');
});
