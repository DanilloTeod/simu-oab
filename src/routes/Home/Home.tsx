import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/Button/Button';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import { SiteCredits } from '@/components/AppLayout/SiteCredits';
import { Card } from '@/components/Card/Card';
import { DonationButton } from '@/components/Donation/DonationButton';
import { useAuth } from '@/features/auth/AuthContext';
import { useExam } from '@/features/exam/ExamContext';
import { loadExam } from '@/features/exam/examStorage';
import { InstallHint } from '@/features/pwa/InstallHint';
import { examTitle } from '@/routes/Exam/ExamHeader';
import type { SimulationMode } from '@/types/question';
import { DashboardPanels } from './DashboardPanels';
import styles from './Home.module.css';
import { ModeCards } from './ModeCards';
import { QuickStart } from './QuickStart';
import { StartForm } from './StartForm';

const MODE_PARAM: Record<string, SimulationMode> = { revisao: 'review', materia: 'subject' };
function ResumeBanner() {
    const { state, discard } = useExam();
    const confirm = useConfirm();
    // Se a prova só estava no sessionStorage (contexto vazio), limpar não re-renderiza sozinho.
    const [discarded, setDiscarded] = useState(false);
    // A prova fica no contexto (voltar pelo navegador) e no sessionStorage (recarregar a página).
    const active = state?.status === 'in_progress' ? state : loadExam();
    if (!active || discarded) return null;

    const askDiscard = async () => {
        const ok = await confirm({
            title: 'Cancelar o simulado?',
            message: 'As respostas deste simulado serão descartadas e ele não entra no seu histórico. Não dá para desfazer.',
            confirmLabel: 'Cancelar simulado',
            cancelLabel: 'Voltar',
            danger: true,
        });
        if (!ok) return;
        discard();
        setDiscarded(true);
    };

    return (
        <section className={styles.resume} aria-labelledby="resume-title">
            <div>
                <h2 id="resume-title" className={styles.panelTitle}>Você tem um simulado em andamento</h2>
                <p className={styles.muted}>{examTitle(active)}</p>
            </div>
            <div className={styles.resumeActions}>
                <Button variant="ghost" onClick={askDiscard}>Cancelar simulado</Button>
                <Link className={styles.primaryLink} to="/simulado">Continuar simulado</Link>
            </div>
        </section>
    );
}

const PARAM_FOR_MODE: Partial<Record<SimulationMode, string>> = { review: 'revisao', subject: 'materia' };

export default function Home() {
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();
    const mode = MODE_PARAM[params.get('modo') ?? ''] ?? 'full';

    const changeMode = (next: SimulationMode) => {
        const param = PARAM_FOR_MODE[next];
        setParams(param ? { modo: param } : {}, { replace: true });
    };

    return (
        <div className={styles.page}>
            <div className={styles.top}>
                <header className={styles.header}>
                    <h1 className={styles.title}>{user ? 'Bom te ver de novo.' : 'Treine para a 1ª fase da OAB.'}</h1>
                    <p className={styles.subtitle}>
                        {user
                            ? 'Escolha como quer praticar hoje.'
                            : 'Provas reais dos últimos exames, com gabarito comentado em cada questão.'}
                    </p>
                </header>
                <DonationButton place="topo" />
            </div>

            <ResumeBanner />
            <InstallHint />
            <QuickStart />
            <h2 className={styles.sectionTitle}>Ou monte o seu simulado</h2>
            <ModeCards value={mode} onChange={changeMode} />
            {/* key: o formulário recomeça limpo ao trocar de modo. */}
            <StartForm key={mode} mode={mode} />

            {user ? (
                <DashboardPanels />
            ) : (
                <>
                    <Card className={styles.invite} aria-labelledby="invite-title">
                        <div>
                            <h2 id="invite-title" className={styles.panelTitle}>Salve seu progresso</h2>
                            <p className={styles.muted}>
                                Com uma conta você guarda o histórico, acompanha o acerto por matéria e revisa as questões que errou.
                            </p>
                        </div>
                        <div className={styles.inviteActions}>
                            <Link className={styles.primaryLink} to="/cadastro">Criar conta grátis</Link>
                            <Link className={styles.secondaryLink} to="/entrar">Já tenho conta</Link>
                        </div>
                    </Card>
                    <section className={styles.about} aria-labelledby="sobre-simulado">
                        <h2 id="sobre-simulado">Prepare-se para a 1ª fase do Exame de Ordem</h2>
                        <p>
                            Pratique para a prova da OAB com questões de exames anteriores. Escolha a prova completa com 80 questões
                            ou um simulado por matéria, e selecione a edição desejada.
                        </p>
                        <h3>Como funciona o simulado</h3>
                        <p>
                            Responda às questões da edição escolhida, use o cronômetro opcional e confira seu desempenho ao concluir.
                            Na modalidade por matéria, todas as disciplinas disponíveis naquela edição podem ser selecionadas.
                        </p>
                    </section>
                </>
            )}
            <DonationButton place="inicio" />
            <SiteCredits />
        </div>
    );
}
