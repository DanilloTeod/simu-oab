import type { SimulationMode } from '@/types/question';
import styles from './Home.module.css';

const MODES: { mode: SimulationMode; title: string; text: string }[] = [
    { mode: 'full', title: 'Prova completa', text: '80 questões da edição escolhida, com o tempo oficial de 5 horas.' },
    { mode: 'subject', title: 'Por matéria', text: 'Uma disciplina, com questões de todas as edições ou de uma só.' },
    { mode: 'review', title: 'Revisar erros', text: 'Refaça as questões que você errou até acertar.' },
];

export function ModeCards({ value, onChange }: { value: SimulationMode; onChange(mode: SimulationMode): void }) {
    return (
        <div className={styles.modes} role="group" aria-label="Tipo de simulado">
            {MODES.map(item => (
                <button
                    key={item.mode}
                    type="button"
                    className={styles.modeCard}
                    aria-pressed={value === item.mode}
                    onClick={() => onChange(item.mode)}
                >
                    <span className={styles.modeTitle}>{item.title}</span>
                    <span className={styles.modeText}>{item.text}</span>
                </button>
            ))}
        </div>
    );
}
