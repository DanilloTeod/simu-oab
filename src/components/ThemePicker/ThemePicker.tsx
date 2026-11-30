import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/Icon/Icon';
import { useTheme } from '@/features/themes/ThemeContext';
import styles from './ThemePicker.module.css';

export function ThemePicker({ placement = 'up' }: { placement?: 'up' | 'down' }) {
    const { theme, available, setTheme } = useTheme();
    const [open, setOpen] = useState(false);
    const panelId = useId();
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointer = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <div className={styles.root} ref={rootRef}>
            <button
                type="button"
                className={styles.trigger}
                aria-label="Trocar tema"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpen(value => !value)}
            >
                <Icon name="moon" />
            </button>
            {open && (
                <div id={panelId} className={`${styles.panel} ${styles[placement]}`} role="group" aria-label="Escolha um tema">
                    {available.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            className={styles.option}
                            aria-pressed={theme === item.id}
                            onClick={() => setTheme(item.id)}
                        >
                            <span
                                className={styles.swatch}
                                style={{ background: `linear-gradient(135deg, ${item.swatch[0]} 50%, ${item.swatch[1]} 50%)` }}
                                aria-hidden="true"
                            />
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
