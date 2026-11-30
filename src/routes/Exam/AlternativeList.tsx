import { Icon } from '@/components/Icon/Icon';
import { getCorrectOption, isQuestionAnnulled } from '@/features/exam/exam';
import { OPTIONS, type Option, type Question } from '@/types/question';
import styles from './Exam.module.css';

interface Props {
    question: Question;
    selected: Option | undefined;
    revealed: boolean;
    onSelect(option: Option): void;
}

export function AlternativeList({ question, selected, revealed, onSelect }: Props) {
    const correct = getCorrectOption(question);
    const annulled = isQuestionAnnulled(question);

    return (
        <div className={styles.alternatives} role="radiogroup" aria-label="Alternativas">
            {OPTIONS.map(option => {
                const isSelected = selected === option;
                const isCorrect = revealed && !annulled && option === correct;
                const isWrong = revealed && isSelected && !annulled && option !== correct;
                const classes = [
                    styles.alternative,
                    isSelected && styles.selected,
                    isCorrect && styles.correct,
                    isWrong && styles.wrong,
                ].filter(Boolean).join(' ');
                return (
                    <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-disabled={revealed || undefined}
                        className={classes}
                        onClick={() => onSelect(option)}
                    >
                        <span className={styles.letter} aria-hidden="true">{option.toUpperCase()}</span>
                        <span className="visually-hidden">{option.toUpperCase()}. </span>
                        <span className={styles.alternativeText}>{question.alternativas[option]}</span>
                        {isCorrect && <span className={styles.tag}><Icon name="check" size={16} /> Correta</span>}
                        {isWrong && <span className={styles.tag}><Icon name="x" size={16} /> Sua resposta</span>}
                    </button>
                );
            })}
        </div>
    );
}
