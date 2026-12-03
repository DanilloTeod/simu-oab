import { useState, type FormEvent } from 'react';
import { createRole, deleteRole, updateRole, type AdminAreaInfo, type AdminPerson, type AdminRole, type AdminRoles } from '@/api/admin';
import type { AdminArea } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { SettingsGroup } from '@/routes/Account/SettingsGroup';
import styles from './Admin.module.css';

function message(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
}

function people(list: AdminPerson[], empty: string) {
    if (list.length === 0) return <p className={styles.muted}>{empty}</p>;
    return (
        <ul className={styles.roleMembers}>
            {list.map(person => (
                <li key={person.id}><strong>{person.name}</strong> <span className={styles.muted}>{person.email}</span></li>
            ))}
        </ul>
    );
}

/** Nome + caixas das áreas. Usado para criar e para editar um cargo. */
function RoleForm({ areas, initial, submitLabel, onSubmit, onCancel }: {
    areas: AdminAreaInfo[];
    initial?: AdminRole;
    submitLabel: string;
    onSubmit(nome: string, permissoes: AdminArea[]): Promise<void>;
    onCancel?(): void;
}) {
    const [nome, setNome] = useState(initial?.nome ?? '');
    const [selected, setSelected] = useState<AdminArea[]>(initial?.permissoes ?? []);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const toggle = (id: AdminArea, on: boolean) => {
        setSelected(current => (on ? [...current, id] : current.filter(item => item !== id)));
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setError('');
        setSaving(true);
        try {
            await onSubmit(nome.trim(), areas.map(area => area.id).filter(id => selected.includes(id)));
            if (!initial) {
                setNome('');
                setSelected([]);
            }
        } catch (err) {
            setError(message(err, 'Não foi possível salvar o cargo.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className={styles.userForm} onSubmit={submit} aria-label={initial ? `Editar cargo ${initial.nome}` : 'Novo cargo'}>
            <TextField label="Nome do cargo" maxLength={60} required value={nome} onChange={event => setNome(event.target.value)} placeholder="Ex.: Suporte, Financeiro" />
            <fieldset className={styles.roleAreas}>
                <legend className={styles.grantGroup}>O que este cargo pode abrir no painel</legend>
                {areas.map(area => (
                    <label key={area.id} className={styles.roleArea}>
                        <input type="checkbox" checked={selected.includes(area.id)} onChange={event => toggle(area.id, event.target.checked)} />
                        <span>
                            <strong>{area.nome}</strong>
                            <span className={styles.muted}>{area.descricao}</span>
                        </span>
                    </label>
                ))}
            </fieldset>
            {error && <p className={styles.formError} role="alert">{error}</p>}
            <div className={styles.formActions}>
                {onCancel && <Button variant="secondary" onClick={onCancel}>Cancelar</Button>}
                <Button type="submit" variant={initial ? 'secondary' : 'primary'} loading={saving} loadingLabel="Salvando...">{submitLabel}</Button>
            </div>
        </form>
    );
}

function RoleCard({ role, areas, onChanged }: { role: AdminRole; areas: AdminAreaInfo[]; onChanged(): void }) {
    const notify = useToast();
    const confirm = useConfirm();
    const [editing, setEditing] = useState(false);
    const names = areas.filter(area => role.permissoes.includes(area.id)).map(area => area.nome);

    const remove = async () => {
        const members = role.membros.length;
        const ok = await confirm({
            title: `Excluir o cargo ${role.nome}?`,
            message: members
                ? `${members === 1 ? '1 pessoa perde' : `${members} pessoas perdem`} o acesso ao painel e volta${members === 1 ? '' : 'm'} a ser aluno.`
                : 'Ninguém tem este cargo agora.',
            confirmLabel: 'Excluir cargo',
            danger: true,
        });
        if (!ok) return;
        try {
            await deleteRole(role.id);
            notify('Cargo excluído.', 'success');
            onChanged();
        } catch (err) {
            notify(message(err, 'Não foi possível excluir o cargo.'), 'error');
        }
    };

    return (
        <li className={styles.roleCard}>
            {editing ? (
                <RoleForm
                    areas={areas}
                    initial={role}
                    submitLabel="Salvar cargo"
                    onCancel={() => setEditing(false)}
                    onSubmit={async (nome, permissoes) => {
                        await updateRole(role.id, { nome, permissoes });
                        notify('Cargo atualizado.', 'success');
                        setEditing(false);
                        onChanged();
                    }}
                />
            ) : (
                <>
                    <div className={styles.inlineRow}>
                        <strong className={styles.roleName}>{role.nome}</strong>
                        <span className={styles.actions}>
                            <Button variant="secondary" onClick={() => setEditing(true)}>Editar</Button>
                            <Button variant="danger" onClick={remove}>Excluir</Button>
                        </span>
                    </div>
                    <p className={styles.muted}>{names.length ? names.join(' · ') : 'Nenhuma área marcada (não abre o painel).'}</p>
                    <p className={styles.grantGroup}>Quem tem este cargo</p>
                    {people(role.membros, 'Ninguém ainda. Dê o cargo na aba Alunos, abrindo o aluno.')}
                </>
            )}
        </li>
    );
}

/** Aba Cargos (só owners): cria cargos com as áreas do painel e mostra quem tem cada um. */
export function RolesTab({ data, onChanged }: { data: AdminRoles | 'error' | null; onChanged(): void }) {
    const notify = useToast();

    if (data === 'error') return <p className={styles.muted} role="alert">Não foi possível carregar os cargos.</p>;
    if (!data) return <p className={styles.muted} role="status">Carregando cargos...</p>;

    return (
        <div className={styles.settings}>
            <SettingsGroup
                id="admin-roles-hierarchy"
                title="Quem manda no painel"
                description="Owners veem tudo e são os únicos que criam cargos e dão cargos às contas. Administradores veem todas as áreas, menos esta. Os owners são definidos no servidor."
            >
                <p className={styles.grantGroup}>Owners</p>
                {people(data.owners, 'Nenhum owner encontrado.')}
                <p className={styles.grantGroup}>Administradores (acesso total)</p>
                {people(data.administradores, 'Nenhum além dos owners.')}
            </SettingsGroup>
            <SettingsGroup
                id="admin-roles-list"
                title="Cargos"
                description="Cada cargo libera só as áreas marcadas. Para dar um cargo, abra o aluno na aba Alunos e escolha em Cargo."
            >
                {data.cargos.length === 0
                    ? <p className={styles.muted}>Nenhum cargo criado ainda.</p>
                    : (
                        <ul className={styles.roleList}>
                            {data.cargos.map(role => <RoleCard key={role.id} role={role} areas={data.areas} onChanged={onChanged} />)}
                        </ul>
                    )}
            </SettingsGroup>
            <SettingsGroup id="admin-roles-new" title="Novo cargo" description="Dê um nome e marque o que a pessoa pode abrir.">
                <RoleForm
                    areas={data.areas}
                    submitLabel="Criar cargo"
                    onSubmit={async (nome, permissoes) => {
                        await createRole(nome, permissoes);
                        notify('Cargo criado.', 'success');
                        onChanged();
                    }}
                />
            </SettingsGroup>
        </div>
    );
}
