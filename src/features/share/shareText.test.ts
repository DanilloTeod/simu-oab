import { expect, it } from 'vitest';
import { buildShareContent } from './shareText';

it('prova completa com nota de aprovação ganha o selo', () => {
    const content = buildShareContent({ mode: 'full', edition: '47', subject: null, correct: 46, total: 80 });
    expect(content.headline).toBe('Fiz 46/80 no 47º Exame');
    expect(content.badge).toBe('Nota de aprovação na 1ª fase!');
    expect(content.percentage).toBe(58);
    expect(content.message).toBe(
        'Fiz 46/80 no 47º Exame no Simu OAB: nota de aprovação na 1ª fase!\n'
        + 'Nível Prata. Consegue bater minha nota? Treine grátis com provas reais da OAB e gabarito comentado: https://simu-oab.vercel.app',
    );
});

it('abaixo da nota de aprovação não tem selo e mostra o percentual', () => {
    const content = buildShareContent({ mode: 'full', edition: '47', subject: null, correct: 30, total: 80 });
    expect(content.badge).toBeNull();
    expect(content.message).toMatch(/^Fiz 30\/80 no 47º Exame no Simu OAB \(38% de acertos\)\./);
});

it('simulado rápido e por matéria nunca falam em aprovação', () => {
    const quick = buildShareContent({ mode: 'quick', edition: 'varias', subject: null, correct: 9, total: 10 });
    expect(quick.headline).toBe('Acertei 9 de 10 no simulado rápido');
    expect(quick.badge).toBeNull();
    const subject = buildShareContent({ mode: 'subject', edition: 'varias', subject: 'penal', correct: 7, total: 10 });
    expect(subject.headline).toMatch(/^Acertei 7 de 10 em /);
    expect(subject.context).toMatch(/Várias edições$/);
});

it('a faixa da nota escolhe a frase do cartão', () => {
    const at = (correct: number) => buildShareContent({ mode: 'quick', edition: 'varias', subject: null, correct, total: 10 });
    expect([at(8).title, at(5).title, at(3).title, at(1).title])
        .toEqual(['Consegue me bater?', 'Duvido você bater.', 'Quase lá. E você?', 'Bora treinar junto?']);
    expect([at(8).level, at(5).level, at(3).level, at(1).level])
        .toEqual(['Nível Ouro', 'Nível Prata', 'Nível Bronze', 'Nível Iniciante']);
    expect(at(8).stats).toEqual([{ label: 'Acertos', value: '8/10' }, { label: 'Modo', value: 'Simulado rápido' }]);
});
