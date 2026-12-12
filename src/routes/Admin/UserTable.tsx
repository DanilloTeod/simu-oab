import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { clearUserHistory, deleteUser, editUser, setRole, type DeleteSimulationsChoice, type RoleChoice } from '@/api/admin';
import { loadEditions } from '@/api/questions';
import type { AdminDashboard, AdminStudent, HistoryItem } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { Select } from '@/components/Select/Select';
import { QuestionReview } from '@/components/QuestionReview/QuestionReview';
import { useToast } from '@/components/Toast/ToastProvider';
import { authorialRunTitle } from '@/features/authorial/authorial';
import { initials } from '@/features/auth/session';
import { editionLabel, getSubjectLabel } from '@/features/exam/exam';
import { answerEdition, findAnswerQuestion, formatDate, isAuthorialAnswer, runEditions } from '@/routes/Account/format';
import type { Question } from '@/types/question';
import { can, useAdminAccess } from './access';
import styles from './Admin.module.css';
import { ClearHistoryDialog } from './ClearHistoryDialog';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { ThemeGrants } from './ThemeGrants';
import { UserForm } from './UserForm';

type Student = AdminStudent;

function subjectsOf(run: HistoryItem): string {
    const subjects = [...new Set(run.answers.map(answer => answer.subject).filter(Boolean))];
    return subjects.length ? subjects.map(getSubjectLabel).join(' · ') : 'Matéria não identificada';
}

export function Simulation({ run }: { run: HistoryItem }) {
    const [open, setOpen] = useState(false);
    const [questions, setQuestions] = useState<Map<string, Question[]> | null>(null);
    const title = run.authorial_session_id ? authorialRunTitle(run.authorial_mode, run.authorial_source) : editionLabel(run.edition);

    useEffect(() => {
        if (!open || questions) return;
        loadEditions(runEditions(run)).then(setQuestions, () => setQuestions(new Map()));
    }, [open, questions, run]);

    return (
        <li className={styles.simulation}>
            <button type="button" className={styles.simulationSummary} aria-expanded={open} onClick={() => setOpen(value => !value)}>
                <span>{title} · {formatDate(run.submitted_at)}</span>
                <strong>{run.score} / {run.total_questions}</strong>
            </button>
            {open && (
                <div className={styles.simulationContent}>
                    <p className={styles.muted}>{subjectsOf(run)}</p>
                    {!questions && <p className={styles.muted} role="status">Carregando questões...</p>}
                    {questions && run.answers.length === 0 && <p className={styles.muted}>Sem respostas registradas.</p>}
                    {questions && run.answers.map((answer, index) => isAuthorialAnswer(answer) ? (
                        <p key={answer.question_id} className={styles.muted}>
                            <strong>Questão autoral {answer.question_id}</strong> · {getSubjectLabel(answer.subject)}
                            {' · Alternativa '}{answer.selected_option.toUpperCase()}
                            {' · '}{answer.is_correct ? 'Acertou' : 'Errou'}
                        </p>
                    ) : (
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

/** Bloco do detalhe do aluno: título e explicação à esquerda, conteúdo à direita. */
function DetailGroup({ title, description, danger = false, children }: { title: string; description: ReactNode; danger?: boolean; children: ReactNode }) {
    const id = useId();
    return (
        <section className={`${styles.detailGroup} ${danger ? styles.detailDanger : ''}`} aria-labelledby={id}>
            <div className={styles.detailIntro}>
                <h3 id={id} className={styles.detailTitle}>{title}</h3>
                <p className={styles.detailDescription}>{description}</p>
            </div>
            <div className={styles.detailBody}>{children}</div>
        </section>
    );
}

function SimulationList({ runs, empty }: { runs: HistoryItem[]; empty: string }) {
    if (runs.length === 0) return <p className={styles.muted}>{empty}</p>;
    return (
        <ul className={styles.simulations}>
            {runs.map(simulation => <Simulation key={simulation.id} run={simulation} />)}
        </ul>
    );
}

function StudentSummary({ name, email, open, onToggle, count, children }: {
    name: string; email?: string; open: boolean; onToggle(): void; count: number; children?: ReactNode;
}) {
    const countLabel = `${count} ${count === 1 ? 'simulado' : 'simulados'}`;
    return (
        <button type="button" className={styles.studentSummary} aria-expanded={open} onClick={onToggle}>
            <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>
            <span className={styles.identity}>
                <strong>{name}</strong>
                {email && <span className={styles.muted}>{email}</span>}
                {children}
                <span className={styles.countInline}>{countLabel}</span>
            </span>
            <span className={styles.count}>{countLabel}</span>
            <Icon name="chevron-down" size={18} className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} />
        </button>
    );
}

/** Texto do papel da conta (badge e grupo Cargo). */
function roleLabel(student: Student): string {
    switch (student.role?.tipo) {
        case 'owner': return 'Owner';
        case 'admin': return 'Administrador';
        case 'cargo': return student.role.cargo_nome ?? 'Cargo';
        case 'aluno': return 'Estudante';
        default: return student.is_admin ? 'Administrador' : 'Estudante';
    }
}

function currentChoice(student: Student): string {
    if (student.role?.tipo === 'cargo' && student.role.cargo_id !== null) return String(student.role.cargo_id);
    if (student.role?.tipo === 'admin' || (!student.role && student.is_admin)) return 'admin';
    return 'aluno';
}

/** Grupo "Cargo" do detalhe do aluno: só owners escolhem; os outros só veem. */
function RolePicker({ student, onChanged }: { student: Student; onChanged(): void }) {
    const notify = useToast();
    const access = useAdminAccess();
    const [value, setValue] = useState(() => currentChoice(student));
    const [saving, setSaving] = useState(false);
    const isOwnerAccount = student.role?.tipo === 'owner';

    if (!access.owner || isOwnerAccount) {
        return (
            <p className={styles.muted}>
                {isOwnerAccount ? 'Owner: acesso a tudo. Definido no servidor.' : `Cargo atual: ${roleLabel(student)}. Só os owners mudam cargos.`}
            </p>
        );
    }

    const options = [
        { value: 'aluno', label: 'Estudante (sem acesso ao painel)' },
        { value: 'admin', label: 'Administrador (todas as áreas, menos Cargos)' },
        ...access.roles.map(role => ({ value: String(role.id), label: role.nome })),
    ];
    const dirty = value !== currentChoice(student);

    const save = async () => {
        const choice: RoleChoice = value === 'aluno' || value === 'admin' ? value : Number(value);
        setSaving(true);
        try {
            await setRole(student.id, choice);
            notify('Cargo atualizado.', 'success');
            onChanged();
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível mudar o cargo.', 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className={styles.inlineRow}>
            <Select label={`Cargo de ${student.name}`} options={options} value={value} onChange={event => setValue(event.target.value)} />
            <Button variant="secondary" disabled={!dirty} loading={saving} loadingLabel="Salvando..." onClick={save}>Salvar cargo</Button>
        </div>
    );
}

function StudentRow({ student, onChanged }: { student: Student; onChanged(): void }) {
    const notify = useToast();
    const [open, setOpen] = useState(false);
    const access = useAdminAccess();
    const canDelete = can(access, 'excluir_contas');
    const [busy, setBusy] = useState<'delete' | 'history' | null>(null);
    const [askingDelete, setAskingDelete] = useState(false);
    const [askingHistory, setAskingHistory] = useState(false);
    const simulationCount = student.simulations.length;

    const run = async (action: 'delete' | 'history', simulations?: DeleteSimulationsChoice) => {
        setBusy(action);
        try {
            if (action === 'history') {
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
        <li className={`${styles.student} ${open ? styles.studentOpen : ''}`}>
            <StudentSummary name={student.name} email={student.email} open={open} onToggle={() => setOpen(value => !value)} count={simulationCount}>
                <span className={styles.badges}>
                    <span className={student.online ? styles.badgeOnline : styles.badge}>{student.online ? 'Online' : 'Offline'}</span>
                    <span className={student.is_admin ? styles.badgeAdmin : styles.badge}>{roleLabel(student)}</span>
                    <span className={styles.lastAccess}>Último acesso: {student.last_access ? formatDate(student.last_access) : 'Nunca acessou'}</span>
                </span>
            </StudentSummary>
            {open && (
                <div className={styles.studentContent}>
                    <DetailGroup title="Dados da conta" description="Nome e e-mail de acesso. Deixe a senha em branco para não trocá-la.">
                        <UserForm
                            mode="edit"
                            label={`Editar conta de ${student.name}`}
                            initial={{ nome: student.name, email: student.email }}
                            onSubmit={async user => {
                                await editUser(student.id, user);
                                notify('Dados da conta atualizados.', 'success');
                                onChanged();
                            }}
                        />
                    </DetailGroup>
                    <DetailGroup title="Cargo" description="O cargo define quais áreas deste painel a conta pode abrir. Crie cargos na aba Cargos.">
                        <RolePicker key={currentChoice(student)} student={student} onChanged={onChanged} />
                    </DetailGroup>
                    <DetailGroup title="Aparência" description="Opções de cores além das básicas para esta conta.">
                        <ThemeGrants
                            key={(student.extra_themes ?? []).join(',')}
                            studentId={student.id}
                            studentName={student.name}
                            isAdmin={student.role ? student.role.tipo === 'owner' || student.role.tipo === 'admin' : student.is_admin}
                            granted={student.extra_themes ?? []}
                            onChanged={onChanged}
                        />
                    </DetailGroup>
                    <DetailGroup title="Simulados" description="Clique em um simulado para ver as respostas questão por questão.">
                        <SimulationList runs={student.simulations} empty="Este aluno ainda não realizou simulados." />
                    </DetailGroup>
                    <DetailGroup title="Zona de perigo" danger description="Ações que não dá para desfazer. Cada uma pede confirmação.">
                        <div className={styles.dangerList}>
                            <div className={styles.dangerItem}>
                                <span>
                                    <strong>Apagar histórico</strong>
                                    <span className={styles.muted}>Remove simulados e revisões, mas mantém a conta.</span>
                                </span>
                                <Button variant="danger" loading={busy === 'history'} loadingLabel="Apagando..." onClick={() => setAskingHistory(true)}>Apagar histórico</Button>
                            </div>
                            {canDelete && <div className={styles.dangerItem}>
                                <span>
                                    <strong>Excluir conta</strong>
                                    <span className={styles.muted}>Você escolhe se os simulados ficam com um identificador interno ou são apagados.</span>
                                </span>
                                <Button variant="danger" loading={busy === 'delete'} loadingLabel="Excluindo..." onClick={() => setAskingDelete(true)}>Excluir conta</Button>
                            </div>}
                        </div>
                    </DetailGroup>
                    {askingHistory && (
                        <ClearHistoryDialog
                            studentName={student.name}
                            simulationCount={simulationCount}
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
                            simulationCount={simulationCount}
                            onFinish={choice => {
                                setAskingDelete(false);
                                if (choice) run('delete', choice);
                            }}
                        />
                    )}
                </div>
            )}
        </li>
    );
}

type Filter = 'todos' | 'online' | 'admins';

const FILTERS: { id: Filter; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'online', label: 'Online' },
    { id: 'admins', label: 'Com acesso ao painel' },
];

function normalize(text: string): string {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function UserTable({ students, onChanged }: { students: Student[]; onChanged(): void }) {
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<Filter>('todos');
    const visible = useMemo(() => {
        const term = normalize(query.trim());
        return students.filter(student => {
            if (filter === 'online' && !student.online) return false;
            if (filter === 'admins' && !student.is_admin) return false;
            return !term || normalize(`${student.name} ${student.email}`).includes(term);
        });
    }, [students, query, filter]);

    return (
        <section className={styles.listSection} aria-labelledby="admin-students-title">
            <div className={styles.sectionHeading}>
                <div>
                    <h2 id="admin-students-title" className={styles.sectionTitle}>Alunos</h2>
                    <p className={styles.sectionHint}>Abra um aluno para editar a conta, ver os simulados ou excluir.</p>
                </div>
                <span className={styles.pill}>{students.length} cadastrados</span>
            </div>
            {students.length > 0 && (
                <div className={styles.toolbar}>
                    <label className={styles.search}>
                        <Icon name="search" size={17} />
                        <span className="visually-hidden">Buscar aluno</span>
                        <input type="search" placeholder="Buscar por nome ou e-mail" value={query} onChange={event => setQuery(event.target.value)} />
                    </label>
                    <div className={styles.filters} role="radiogroup" aria-label="Filtrar alunos">
                        {FILTERS.map(item => (
                            <button
                                key={item.id}
                                type="button"
                                role="radio"
                                aria-checked={filter === item.id}
                                className={`${styles.filter} ${filter === item.id ? styles.filterActive : ''}`}
                                onClick={() => setFilter(item.id)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            {students.length === 0 ? (
                <p className={styles.empty}>Nenhum aluno cadastrado.</p>
            ) : visible.length === 0 ? (
                <p className={styles.empty}>Nenhum aluno encontrado com esse filtro.</p>
            ) : (
                <ul className={styles.students}>
                    {visible.map(student => <StudentRow key={student.id} student={student} onChanged={onChanged} />)}
                </ul>
            )}
        </section>
    );
}

type DeletedStudent = NonNullable<AdminDashboard['deleted_students']>[number];

function DeletedRow({ account }: { account: DeletedStudent }) {
    const [open, setOpen] = useState(false);
    return (
        <li className={`${styles.student} ${open ? styles.studentOpen : ''}`}>
            <StudentSummary name={account.name} open={open} onToggle={() => setOpen(value => !value)} count={account.simulations.length}>
                <span className={styles.badges}><span className={styles.badge}>Conta excluída</span></span>
            </StudentSummary>
            {open && (
                <div className={styles.studentContent}>
                    <SimulationList runs={account.simulations} empty="Nenhum simulado mantido." />
                </div>
            )}
        </li>
    );
}

/** Contas excluídas, com os simulados mantidos (só leitura). */
export function DeletedAccounts({ accounts }: { accounts: DeletedStudent[] }) {
    return (
        <section className={styles.listSection} aria-labelledby="admin-deleted-title">
            <div className={styles.sectionHeading}>
                <div>
                    <h2 id="admin-deleted-title" className={styles.sectionTitle}>Contas excluídas</h2>
                    <p className={styles.sectionHint}>Contas apagadas e os simulados que foram mantidos. O nome e o email antigos aparecem só nas excluídas por aqui mantendo os simulados. Só leitura.</p>
                </div>
                <span className={styles.pill}>{accounts.length}</span>
            </div>
            {accounts.length === 0 ? (
                <p className={styles.empty}>Nenhuma conta excluída.</p>
            ) : (
                <ul className={styles.students}>
                    {accounts.map(account => <DeletedRow key={account.id} account={account} />)}
                </ul>
            )}
        </section>
    );
}
