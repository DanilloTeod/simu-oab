import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Gabarito } from '@/features/exam/comment';
import { Comment } from './Comment';

const base: Gabarito = {
    resumo: 'O protesto interrompeu a prescrição',
    explicacao: 'O protesto cambial interrompe a prescrição.',
    lei: { fonte: 'CC, art. 202, III', texto: 'por protesto cambial' },
    alternativas: { a: 'Prazo errado.', b: 'Não se aplica.', c: 'Correta: protesto interrompe.', d: 'Só vale no regresso.' },
};

describe('Comment', () => {
    it('mostra resposta, resumo, explicação, fonte e uma linha por alternativa', () => {
        render(<Comment question={{ correta: 'c', gabarito: base }} />);
        expect(screen.getByText('Resposta: C')).toBeInTheDocument();
        expect(screen.getByText('O protesto interrompeu a prescrição')).toBeInTheDocument();
        expect(screen.getByText('CC, art. 202, III:')).toBeInTheDocument();
        const items = within(screen.getByRole('list', { name: 'Alternativas' })).getAllByRole('listitem');
        expect(items).toHaveLength(4);
        expect(items[2]).toHaveTextContent('✓C (correta) Protesto interrompe.');
        expect(items[0]).toHaveTextContent('✗A (incorreta) Prazo errado.');
        expect(screen.queryByRole('note')).not.toBeInTheDocument();
    });

    it('mostra a caixa de divergência e marca a letra do curso', () => {
        const gabarito = { ...base, divergencia: { curso: 'a' as const, motivo: 'O curso leu o artigo errado.' } };
        render(<Comment question={{ correta: 'c', gabarito }} />);
        const note = screen.getByRole('note');
        expect(note).toHaveTextContent('Atenção: a FGV e o curso preparatório divergem');
        expect(note).toHaveTextContent('Gabarito oficial FGVLetra C');
        expect(note).toHaveTextContent('Curso preparatórioLetra A');
        expect(note).toHaveTextContent('Por quê: O curso leu o artigo errado.');
        expect(note).toHaveTextContent('A explicação abaixo segue o gabarito oficial da FGV.');
        expect(screen.getAllByText('o curso marcou esta')).toHaveLength(1);
    });

    it('questão anulada mostra o selo e a caixa sem gabarito oficial', () => {
        const gabarito = { ...base, divergencia: { curso: null, motivo: 'A FGV anulou a questão.' } };
        render(<Comment question={{ correta: null, anulada: true, gabarito }} />);
        expect(screen.getByText('Anulada', { selector: 'span' })).toBeInTheDocument();
        expect(screen.getByRole('note')).toHaveTextContent('Atenção: questão anulada pela FGV');
        expect(screen.queryByText('o curso marcou esta')).not.toBeInTheDocument();
    });

    it('sem gabarito comentado avisa que não está disponível', () => {
        render(<Comment question={{ correta: 'a' }} />);
        expect(screen.getByText('Gabarito comentado não disponível.')).toBeInTheDocument();
    });
});
