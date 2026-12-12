import { useEffect, useState } from 'react';
import { EDICOES, MATERIAS, TOTAL_QUESTOES_OFICIAIS } from 'virtual:edicoes';
import { getPublicStats } from '@/api/publicStats';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { QUICK_SIZE } from '@/features/exam/exam';
import { useStartExam } from '@/features/exam/useStartExam';
import styles from './Home.module.css';

/** Abaixo disso o contador mais atrapalha do que ajuda, então fica escondido. */
export const MIN_SOLVED_TO_SHOW = 100;

const FIRST_EDITION = EDICOES[0] ?? '';
const LATEST_EDITION = EDICOES.at(-1) ?? '';

function useSolvedCount(): number | null {
    const [solved, setSolved] = useState<number | null>(null);
    useEffect(() => {
        let active = true;
        getPublicStats()
            .then(data => active && setSolved(data.questions_solved))
            .catch(() => undefined);
        return () => { active = false; };
    }, []);
    return solved;
}

/** Linha de confiança: até qual exame o banco vai e quantas questões já foram resolvidas. */
export function TrustLine() {
    const solved = useSolvedCount();
    const items = [
        EDICOES.length > 1
            ? `${EDICOES.length} provas, do ${FIRST_EDITION}º ao ${LATEST_EDITION}º Exame`
            : LATEST_EDITION && `${LATEST_EDITION}º Exame`,
        TOTAL_QUESTOES_OFICIAIS > 0 && `${TOTAL_QUESTOES_OFICIAIS.toLocaleString('pt-BR')} questões oficiais`,
        MATERIAS.length > 0 && `${MATERIAS.length.toLocaleString('pt-BR')} matérias para treino`,
        solved !== null && solved >= MIN_SOLVED_TO_SHOW && `${solved.toLocaleString('pt-BR')} questões resolvidas no site`,
    ].filter(Boolean) as string[];
    if (items.length === 0) return null;
    return (
        <ul className={styles.trust} aria-label="Sobre o banco de questões">
            {items.map(item => (
                <li key={item}><Icon name="check" /> {item}</li>
            ))}
        </ul>
    );
}

/** Botão de destaque: 10 questões sorteadas, sem cronômetro e sem precisar de conta. */
export function QuickStart() {
    const { user } = useAuth();
    const notify = useToast();
    const startExam = useStartExam();
    const [starting, setStarting] = useState(false);

    const start = async () => {
        setStarting(true);
        try {
            await startExam({ mode: 'quick', edition: '', subject: null, reviewQueue: [], timerDurationMinutes: null });
        } catch (erro) {
            notify(erro instanceof Error ? erro.message : 'Não foi possível iniciar o simulado.', 'error');
            setStarting(false);
        }
    };

    return (
        <section className={styles.quick} aria-labelledby="quick-title">
            <div className={styles.quickText}>
                <p className={styles.quickEyebrow}>
                    <Icon name="bolt" /> {user ? 'Para treinar em poucos minutos' : 'Comece agora, sem cadastro'}
                </p>
                <h2 id="quick-title" className={styles.quickTitle}>Simulado rápido</h2>
                <p className={styles.muted}>
                    {QUICK_SIZE} questões sorteadas de todas as matérias e edições, sem cronômetro. No fim você vê o
                    seu percentual e o gabarito comentado de cada uma.
                </p>
            </div>
            <Button size="lg" className={styles.quickButton} loading={starting} loadingLabel="Sorteando questões..." onClick={start}>
                Começar simulado rápido ({QUICK_SIZE} questões)
            </Button>
            <TrustLine />
        </section>
    );
}
