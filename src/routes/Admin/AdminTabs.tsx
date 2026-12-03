import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon, type IconName } from '@/components/Icon/Icon';
import styles from './Admin.module.css';

export interface AdminSection {
    id: string;
    title: string;
    description: string;
    icon: IconName;
}

export interface AdminTabItem<Id extends string> {
    id: Id;
    title: string;
    icon: IconName;
    section: string;
}

interface Props<Id extends string> {
    sections: AdminSection[];
    tabs: AdminTabItem<Id>[];
    active: Id | null;
    counts: Partial<Record<Id, number>>;
    /** Avisos que pedem ação (ex.: agradecimentos pendentes), somados na seção. */
    alerts: Partial<Record<Id, number>>;
    onSelect: (id: Id) => void;
}

/**
 * Navegação do painel em dois níveis:
 * 1. Seções (Contas, Emails e apoio, Novidades), como cartões lado a lado.
 * 2. Abas da seção escolhida. Quando não cabem, aparecem setas e um
 *    esmaecido nas bordas, e a roda do mouse rola a barra para o lado.
 */
export function AdminTabs<Id extends string>({ sections, tabs, active, counts, alerts, onSelect }: Props<Id>) {
    const bar = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ left: false, right: false });
    // Última aba aberta em cada seção, para voltar nela ao trocar de seção.
    const lastBySection = useRef<Record<string, Id>>({});

    const current = tabs.find(item => item.id === active) ?? tabs[0];
    const visibleSections = sections.filter(section => tabs.some(item => item.section === section.id));
    const sectionTabs = current ? tabs.filter(item => item.section === current.section) : [];
    if (current) lastBySection.current[current.section] = current.id;

    const measure = useCallback(() => {
        const el = bar.current;
        if (!el) return;
        const max = el.scrollWidth - el.clientWidth;
        setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft < max - 2 });
    }, []);

    useEffect(() => {
        const el = bar.current;
        if (!el) return;
        measure();
        el.addEventListener('scroll', measure, { passive: true });
        window.addEventListener('resize', measure);
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(el);
        const onWheel = (event: WheelEvent) => {
            if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
            const max = el.scrollWidth - el.clientWidth;
            if (max <= 0) return;
            if ((event.deltaY < 0 && el.scrollLeft <= 0) || (event.deltaY > 0 && el.scrollLeft >= max)) return;
            event.preventDefault();
            el.scrollLeft = Math.max(0, Math.min(max, el.scrollLeft + event.deltaY));
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => {
            el.removeEventListener('scroll', measure);
            el.removeEventListener('wheel', onWheel);
            window.removeEventListener('resize', measure);
            observer?.disconnect();
        };
    }, [measure, current?.section, sectionTabs.length]);

    // A aba escolhida sempre fica visível (ex.: abrir /admin?aba=cargos no celular).
    useEffect(() => {
        const el = bar.current?.querySelector<HTMLElement>('[aria-selected="true"]');
        el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }, [active]);

    if (!current) return null;

    const scrollBy = (direction: 1 | -1) => {
        const el = bar.current;
        if (!el) return;
        const amount = Math.max(160, el.clientWidth * 0.7) * direction;
        if (typeof el.scrollBy === 'function') el.scrollBy({ left: amount, behavior: 'smooth' });
        else el.scrollLeft += amount;
    };

    const openSection = (id: string) => {
        if (id === current.section) return;
        const remembered = lastBySection.current[id];
        const target = tabs.find(item => item.id === remembered) ?? tabs.find(item => item.section === id);
        if (target) onSelect(target.id);
    };

    // Setas do teclado, Home e End andam entre as abas da seção (padrão de tablist).
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const index = sectionTabs.findIndex(item => item.id === current.id);
        let next = -1;
        if (event.key === 'ArrowRight') next = (index + 1) % sectionTabs.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + sectionTabs.length) % sectionTabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = sectionTabs.length - 1;
        const target = sectionTabs[next];
        if (!target) return;
        event.preventDefault();
        onSelect(target.id);
        bar.current?.querySelector<HTMLElement>(`#admin-tab-${target.id}`)?.focus();
    };

    return (
        <nav className={styles.adminNav} aria-label="Áreas do painel">
            {visibleSections.length > 1 && (
                <div className={styles.sections} style={{ ['--sections' as string]: visibleSections.length }}>
                    {visibleSections.map(section => {
                        const selected = section.id === current.section;
                        const alert = tabs
                            .filter(item => item.section === section.id)
                            .reduce((sum, item) => sum + (alerts[item.id] ?? 0), 0);
                        return (
                            <button
                                key={section.id}
                                type="button"
                                className={`${styles.section} ${selected ? styles.sectionActive : ''}`}
                                aria-current={selected ? 'true' : undefined}
                                onClick={() => openSection(section.id)}
                            >
                                <span className={styles.sectionIcon} aria-hidden="true"><Icon name={section.icon} size={20} /></span>
                                <span className={styles.sectionText}>
                                    <span className={styles.sectionTitle}>{section.title}</span>
                                    <span className={styles.sectionDescription}>{section.description}</span>
                                </span>
                                {alert > 0 && (
                                    <span className={styles.sectionAlert} aria-label={`${alert} pendente${alert > 1 ? 's' : ''}`}>{alert}</span>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}

            {sectionTabs.length > 1 && (
                <div className={styles.tabsWrap} data-left={edges.left || undefined} data-right={edges.right || undefined}>
                    {edges.left && (
                        <button type="button" className={`${styles.tabArrow} ${styles.tabArrowLeft}`} onClick={() => scrollBy(-1)} aria-label="Ver abas anteriores" tabIndex={-1}>
                            <Icon name="chevron-left" size={18} />
                        </button>
                    )}
                    <div
                        ref={bar}
                        className={styles.tabs}
                        role="tablist"
                        aria-label={visibleSections.find(section => section.id === current.section)?.title ?? 'Seções do painel'}
                        onKeyDown={onKeyDown}
                    >
                        {sectionTabs.map(item => (
                            <button
                                key={item.id}
                                type="button"
                                role="tab"
                                id={`admin-tab-${item.id}`}
                                aria-selected={current.id === item.id}
                                aria-controls="admin-panel"
                                tabIndex={current.id === item.id ? 0 : -1}
                                className={`${styles.tab} ${current.id === item.id ? styles.tabActive : ''}`}
                                onClick={() => onSelect(item.id)}
                            >
                                <Icon name={item.icon} size={17} />
                                {item.title}
                                {counts[item.id] !== undefined && <span className={styles.tabCount}>{counts[item.id]}</span>}
                            </button>
                        ))}
                    </div>
                    {edges.right && (
                        <button type="button" className={`${styles.tabArrow} ${styles.tabArrowRight}`} onClick={() => scrollBy(1)} aria-label="Ver mais abas" tabIndex={-1}>
                            <Icon name="chevron-right" size={18} />
                        </button>
                    )}
                </div>
            )}
        </nav>
    );
}
