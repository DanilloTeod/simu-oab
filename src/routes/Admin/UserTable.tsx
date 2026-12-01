import { useEffect, useState } from 'react';
import { clearUserHistory, deleteUser, editUser, setAdmin, type DeleteSimulationsChoice } from '@/api/admin';
import { loadEditions } from '@/api/questions';
import type { AdminDashboard, HistoryItem } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { QuestionReview } from '@/components/QuestionReview/QuestionReview';
import { useToast } from '@/components/Toast/ToastProvider';
import { editionLabel, getSubjectLabel } from '@/features/exam/exam';
import { answerEdition, findAnswerQuestion, formatDate, runEditions } from '@/routes/Account/format';
import type { Question } from '@/types/question';
import styles from './Admin.module.css';
import { ClearHistoryDialog } from './ClearHistoryDialog';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { ThemeGrants } from './ThemeGrants';
import { UserForm } from './UserForm';

type Student = AdminDashboard['students'][number];

function subjectsOf(run: HistoryItem): string {
    const subjects = [...new Set(run.answers.map(answer => answer.subject).filter(Boolean))];
    return subjects.length ? subjects.map(getSubjectLabel).join(' · ') : 'Matéria não identificada';
}

export function Simulation({ run }: { run: HistoryItem }) {
    const [open, setOpen] = useState(false);
    const [questions, setQuestions] = useState<Map<string, Question[]> | null>(null);

    useEffect(() => {
        if (!open || questions) return;
        loadEditions(runEditions(run)).then(setQuestions, () => setQuestions(new Map()));
    }, [open, questions, run]);

    return (
        <li className={styles.simulation}>
            <button type="button" className={styles.simulationSummary} aria-expanded={open} onClick={() => setOpen(value => !value)}>
                <span>{editionLabel(run.edition)} · {formatDate(run.submitted_at)}</span>
                <strong>{run.score} / {run.total_questions}</strong>
            </button>
            {open && (
                <div className={styles.simulationContent}>
                    <p className={styles.muted}>{subjectsOf(run)}</p>
                    {!questions && <p className={styles.muted} role="status">Carregando questões...</p>}
                    {questions && run.answers.length === 0 && <p className={styles.muted}>Sem respostas registradas.</p>}
                    {questions && run.answers.map((answer, index) => (
                        <QuestionReview
                            key={`${answer.question_id}-${index}`}
                            heading={`Questão ${index + 1}`}
                            question={findAnswerQuestion(run, answer, questions)}
                            answer={answer.selected_option}
                            savedCorrect={answer.is_correct}
                            meta={`${editionLabel(answerEdition(run, answer))} · Questão original ${answer.question_id} · ${getSubjectLabel(answer.subject)}`}
                        />
                    ))}
                </div>
            )}
        </li>
    );
}

function StudentRow({ student, onChanged }: { student: Student; onChanged(): void }) {
    const notify = useToast();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState<'role' | 'delete' | 'history' | null>(null);
    const [askingDelete, setAskingDelete] = useState(false);
    const [askingHistory, setAskingHistory] = useState(false);

    const run = async (action: 'role' | 'delete' | 'history', simulations?: DeleteSimulationsChoice) => {
        setBusy(action);
        try {
            if (action === 'role') {
                const isAdmin = !student.is_admin;
                await setAdmin(student.id, isAdmin);
                notify(isAdmin ? 'Permissão de administrador concedida.' : 'Permissão de administrador removida.', 'success');
            } else if (action === 'history') {
                await clearUserHistory(student.id);
                notify(`Histórico de ${student.name} apagado.`, 'success');
            } else {
                await deleteUser(student.id, simulations ?? 'manter');
                notify(
                    simulations === 'apagar'
                        ? 'Conta e simulados excluídos.'
                        : `Conta excluída. Os simulados ficaram como userdeleted${student.id}.`,
                    'success',
                );
            }
            onChanged();
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível atualizar a conta.', 'error');
        } finally {
            setBusy(null);
        }
    };

    return (
        <li className={styles.student}>
            <button type="button" className={styles.studentSummary} aria-expanded={open} onClick={() => setOpen(value => !value)}>
                <span className={styles.identity}>
                    <strong>{student.name}</strong>
                    <span className={styles.muted}>{student.email}</span>
                    <span className={styles.badges}>
                        <span className={student.online ? styles.badgeOnline : styles.badge}>{student.online ? 'Online' : 'Offline'}</span>
                        <span className={styles.badge}>{student.is_admin ? 'Administrador' : 'Estudante'}</span>
                    </span>
                    <span className={styles.lastAccess}>Último acesso: {student.last_access ? formatDate(student.last_access) : 'Nunca acessou'}</span>
                </span>
                <span className={styles.count}>{student.simulations.length} simulados</span>
            </button>
            {open && (
                <div className={styles.studentContent}>
                    <div className={styles.actions}>
                        <Button variant="secondary" loading={busy === 'role'} loadingLabel="Salvando..." onClick={() => run('role')}>
                            {student.is_admin ? 'Remover administrador' : 'Tornar administrador'}
                        </Button>
                        <Button variant="secondary" aria-expanded={editing} onClick={() => setEditing(value => !value)}>Editar conta</Button>
                        <Button variant="danger" loading={busy === 'history'} loadingLabel="Apagando..." onClick={() => setAskingHistory(true)}>Apagar histórico</Button>
                        <Button variant="danger" loading={busy === 'delete'} loadingLabel="Excluindo..." onClick={() => setAskingDelete(true)}>Excluir conta</Button>
                    </div>
                    {askingHistory && (
                        <ClearHistoryDialog
                            studentName={student.name}
                            simulationCount={student.simulations.length}
                            onFinish={confirmed => {
                                setAskingHistory(false);
                                if (confirmed) run('history');
                            }}
                        />
                    )}
                    {askingDelete && (
                        <DeleteAccountDialog
                            studentId={student.id}
                            studentName={student.name}
                            simulationCount={student.simulations.length}
                            onFinish={choice => {
                                setAskingDelete(false);
                                if (choice) run('delete', choice);
                            }}
                        />
                    )}
                    {editing && (
                        <UserForm
                            mode="edit"
                            label={`Editar conta de ${student.name}`}
                            initial={{ nome: student.name, email: student.email }}
                            onSubmit={async user => {
                                await editUser(student.id, user);
                                notify('Dados da conta atualizados.', 'success');
                                setEditing(false);
                                onChanged();
                            }}
                        />
                    )}
                    <ThemeGrants
                        key={(student.extra_themes ?? []).join(',')}
                        studentId={student.id}
                        studentName={student.name}
                        isAdmin={student.is_admin}
                        granted={student.extra_themes ?? []}
                        onChanged={onChanged}
                    />
                    {student.simulations.length === 0 ? (
                        <p className={styles.muted}>Este aluno ainda não realizou simulados.</p>
                    ) : (
                        <ul className={styles.simulations}>
                            {student.simulations.map(simulation => <Simulation key={simulation.id} run={simulation} />)}
                        </ul>
                    )}
                </div>
            )}
        </li>
    );
}

export function UserTable({ students, onChanged }: { students: Student[]; onChanged(): void }) {
    return (
        <section className={styles.section} aria-labelledby="admin-students-title">
            <div className={styles.sectionHeading}>
                <h2 id="admin-students-title" className={styles.sectionTitle}>Alunos</h2>
                <span className={styles.muted}>{students.length} cadastrados</span>
            </div>
            {students.length === 0 ? (
                <p className={styles.muted}>Nenhum aluno cadastrado.</p>
            ) : (
                <ul className={styles.students}>
                    {students.map(student => <StudentRow key={student.id} student={student} onChanged={onChanged} />)}
                </ul>
            )}
        </section>
    );
}

type DeletedStudent = NonNullable<AdminDashboard['deleted_students']>[number];

function DeletedRow({ account }: { account: DeletedStudent }) {
    const [open, setOpen] = useState(false);
    return (
        <li className={styles.student}>
            <button type="button" className={styles.studentSummary} aria-expanded={open} onClick={() => setOpen(value => !value)}>
                <span className={styles.identity}>
                    <strong>{account.name}</strong>
                    <span className={styles.badges}><span className={styles.badge}>Conta excluída</span></span>
                </span>
                <span className={styles.count}>{account.simulations.length} simulados</span>
            </button>
            {open && (
                <div className={styles.studentContent}>
                    <ul className={styles.simulations}>
                        {account.simulations.map(simulation => <Simulation key={simulation.id} run={simulation} />)}
                    </ul>
                </div>
            )}
        </li>
    );
}

/** Contas excluídas cujos simulados foram mantidos (só leitura). */
export function DeletedAccounts({ accounts }: { accounts: DeletedStudent[] }) {
    if (accounts.length === 0) return null;
    return (
        <section className={styles.section} aria-labelledby="admin-deleted-title">
            <div className={styles.sectionHeading}>
                <h2 id="admin-deleted-title" className={styles.sectionTitle}>Contas excluídas</h2>
                <span className={styles.muted}>Simulados mantidos sem dados pessoais</span>
            </div>
            <ul className={styles.students}>
                {accounts.map(account => <DeletedRow key={account.id} account={account} />)}
            </ul>
        </section>
    );
}
