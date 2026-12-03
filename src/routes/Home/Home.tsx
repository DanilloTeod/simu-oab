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
import { QuickStart } from './QuickStart';
import { SampleQuestion } from './SampleQuestion';
import { StartCards } from './StartCards';

const MODE_PARAM: Record<string, SimulationMode> = { prova: 'full', revisao: 'review', materia: 'subject' };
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

export default function Home() {
    const { user } = useAuth();
    const [params] = useSearchParams();
    // Links como /?modo=materia levam direto ao cartão daquele tipo de simulado.
    const highlight = MODE_PARAM[params.get('modo') ?? ''] ?? null;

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
            <StartCards highlight={highlight} />
            {!user && <SampleQuestion />}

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
                            <Link className={styles.accentLink} to="/cadastro">Criar conta grátis</Link>
                            <Link className={styles.secondaryLink} to="/entrar">Já tenho conta</Link>
                        </div>
                    </Card>
                    <section className={styles.about} aria-labelledby="sobre-simulado">
                        <h2 id="sobre-simulado">Prepare-se para a 1ª fase do Exame de Ordem</h2>
                        <p>
                            Simulados gratuitos com as provas reais da OAB e o gabarito comentado de cada questão.
                            Veja também as <a href="/materias">questões por matéria</a>.
                        </p>
                    </section>
                </>
            )}
            <DonationButton place="inicio" />
            <SiteCredits />
        </div>
    );
}
