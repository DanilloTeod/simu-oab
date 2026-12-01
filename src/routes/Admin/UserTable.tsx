import { useEffect, useState } from 'react';
import { deleteUser, editUser, setAdmin } from '@/api/admin';
import { loadEditionQuestions } from '@/api/questions';
import type { AdminDashboard, HistoryItem } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import { QuestionReview } from '@/components/QuestionReview/QuestionReview';
import { useToast } from '@/components/Toast/ToastProvider';
import { getSubjectLabel } from '@/features/exam/exam';
import { formatDate } from '@/routes/Account/format';
import type { Question } from '@/types/question';
import styles from './Admin.module.css';
import { ThemeGrants } from './ThemeGrants';
import { UserForm } from './UserForm';

type Student = AdminDashboard['students'][number];

function subjectsOf(run: HistoryItem): string {
    const subjects = [...new Set(run.answers.map(answer => answer.subject).filter(Boolean))];
    return subjects.length ? subjects.map(getSubjectLabel).join(' · ') : 'Matéria não identificada';
}

function Simulation({ run }: { run: HistoryItem }) {
    const [open, setOpen] = useState(false);
    const [questions, setQuestions] = useState<Question[] | null>(null);

    useEffect(() => {
        if (!open || questions) return;
        loadEditionQuestions(String(run.edition)).then(setQuestions, () => setQuestions([]));
    }, [open, questions, run.edition]);

    return (
        <li className={styles.simulation}>
            <button type="button" className={styles.simulationSummary} aria-expanded={open} onClick={() => setOpen(value => !value)}>
                <span>{run.edition}º Exame · {formatDate(run.submitted_at)}</span>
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
                            question={questions.find(item => Number(item.id) === Number(answer.question_id) && (!answer.subject || item.materia === answer.subject))}
                            answer={answer.selected_option}
                            savedCorrect={answer.is_correct}
                            meta={`Questão original ${answer.question_id} · ${getSubjectLabel(answer.subject)}`}
                        />
                    ))}
                </div>
            )}
        </li>
    );
}

function StudentRow({ student, onChanged }: { student: Student; onChanged(): void }) {
    const confirm = useConfirm();
    const notify = useToast();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState<'role' | 'delete' | null>(null);

    const run = async (action: 'role' | 'delete') => {
        if (action === 'delete') {
            const ok = await confirm({
                title: `Excluir a conta de ${student.name}?`,
                message: 'Os dados pessoais serão removidos. Os simulados serão mantidos anonimizados, e a conta não poderá mais entrar.',
                confirmLabel: 'Excluir conta',
                danger: true,
            });
            if (!ok) return;
        }
        setBusy(action);
        try {
            if (action === 'role') {
                const isAdmin = !student.is_admin;
                await setAdmin(student.id, isAdmin);
                notify(isAdmin ? 'Permissão de administrador concedida.' : 'Permissão de administrador removida.', 'success');
            } else {
                await deleteUser(student.id);
                notify('Conta excluída e dados pessoais anonimizados.', 'success');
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
                        <Button variant="danger" loading={busy === 'delete'} loadingLabel="Excluindo..." onClick={() => run('delete')}>Excluir conta</Button>
                    </div>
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
