import { useState } from 'react';
import { setExtraThemes } from '@/api/admin';
import { Button } from '@/components/Button/Button';
import { useToast } from '@/components/Toast/ToastProvider';
import { EXCLUSIVE_CARD_COLORS } from '@/features/share/cardColors';
import { EXTRA_THEMES } from '@/features/themes/themes';
import styles from './Admin.module.css';

interface Props {
    studentId: number;
    studentName: string;
    isAdmin: boolean;
    granted: readonly string[];
    onChanged(): void;
}

/** Libera para um aluno os temas que não fazem parte da lista básica. */
export function ThemeGrants({ studentId, studentName, isAdmin, granted, onChanged }: Props) {
    const notify = useToast();
    const [selected, setSelected] = useState<string[]>(() => [...granted]);
    const [saving, setSaving] = useState(false);
    const dirty = selected.length !== granted.length || selected.some(id => !granted.includes(id));

    const toggle = (id: string, on: boolean) => {
        setSelected(current => (on ? [...current, id] : current.filter(item => item !== id)));
    };

    const save = async () => {
        setSaving(true);
        try {
            const result = await setExtraThemes(studentId, selected);
            setSelected(result.extra_themes ?? selected);
            notify('Temas atualizados.', 'success');
            onChanged();
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível atualizar os temas.', 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <fieldset className={styles.themeGrants}>
            <legend className="visually-hidden">Temas extras de {studentName}</legend>
            {isAdmin ? (
                <p className={styles.muted}>Administradores já têm todos os temas e cores do cartão.</p>
            ) : (
                <>
                    <div className={styles.themeGrantList}>
                        {EXTRA_THEMES.map(theme => (
                            <label key={theme.id} className={styles.checkbox}>
                                <input
                                    type="checkbox"
                                    checked={selected.includes(theme.id)}
                                    onChange={event => toggle(theme.id, event.target.checked)}
                                />
                                <span
                                    className={styles.themeSwatch}
                                    style={{ background: `linear-gradient(135deg, ${theme.swatch[0]} 50%, ${theme.swatch[1]} 50%)` }}
                                    aria-hidden="true"
                                />
                                {theme.label}
                            </label>
                        ))}
                    </div>
                    <p className={styles.grantGroup}>Cores exclusivas do cartão de resultado</p>
                    <div className={styles.themeGrantList}>
                        {EXCLUSIVE_CARD_COLORS.map(color => (
                            <label key={color.id} className={styles.checkbox}>
                                <input
                                    type="checkbox"
                                    checked={selected.includes(color.id)}
                                    onChange={event => toggle(color.id, event.target.checked)}
                                />
                                <span
                                    className={styles.themeSwatch}
                                    style={{ background: `linear-gradient(135deg, ${color.top} 50%, ${color.accent} 50%)` }}
                                    aria-hidden="true"
                                />
                                {color.label}
                            </label>
                        ))}
                    </div>
                    <div className={styles.actions}>
                        <Button variant="secondary" disabled={!dirty} loading={saving} loadingLabel="Salvando..." onClick={save}>
                            Salvar temas
                        </Button>
                    </div>
                </>
            )}
        </fieldset>
    );
}
