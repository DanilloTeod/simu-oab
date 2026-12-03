import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Comment } from './Comment';

const comentario = 'Intro.\n\n- C: incorreta. Texto C.\n\n- D: correta. Texto D.';

describe('Comment', () => {
    it('destaca o gabarito da FGV quando o curso diverge', () => {
        render(<Comment question={{ correta: 'c', comentario, aviso: 'O curso defende a letra D porque sim.' }} />);
        expect(screen.getByRole('note')).toHaveTextContent('Gabarito oficial da FGV: letra C');
        expect(screen.getByRole('note')).toHaveTextContent('O curso defende a letra D porque sim.');
        expect(screen.getByText('Correta pela FGV (o curso diz incorreta)')).toBeInTheDocument();
        expect(screen.getByText('Incorreta pela FGV (o curso diz correta)')).toBeInTheDocument();
    });

    it('mostra as alternativas em lista sem aviso quando o curso concorda', () => {
        render(<Comment question={{ correta: 'd', comentario }} />);
        expect(screen.queryByRole('note')).not.toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(2);
        expect(screen.getByText('Correta')).toBeInTheDocument();
    });

    it('avisa quando a questão foi anulada', () => {
        render(<Comment question={{ correta: null, anulada: true, comentario, aviso: 'Anulada.' }} />);
        expect(screen.getByRole('note')).toHaveTextContent('Questão anulada pela banca');
        expect(screen.getByText('Para o curso: correta')).toBeInTheDocument();
    });
});
