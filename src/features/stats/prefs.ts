// Como o aluno prefere ver o gráfico de estatísticas. Fica só neste navegador
// (é uma conveniência: sem ela, a tela abre no padrão).
import { useCallback, useState } from 'react';
import { CHART_VIEWS, PERIODS, type ChartView, type Period } from './insights';

export const STATS_PREFS_KEY = 'stats_prefs';
export const GOAL_OPTIONS = [55, 60, 65, 70, 75, 80, 90] as const;

export interface StatsPrefs {
    view: ChartView;
    period: Period;
    /** Matéria da visão "Matéria" (chave normalizada). */
    subject: string;
    /** Meta pessoal em %, ou null. */
    goal: number | null;
    trend: boolean;
    /** Ordem das barras por matéria. */
    order: 'pior' | 'melhor';
}

export const DEFAULT_STATS_PREFS: StatsPrefs = {
    view: 'simulado',
    period: 'tudo',
    subject: '',
    goal: null,
    trend: false,
    order: 'pior',
};

export function readStatsPrefs(): StatsPrefs {
    let saved: Partial<StatsPrefs> = {};
    try {
        saved = JSON.parse(localStorage.getItem(STATS_PREFS_KEY) ?? '{}') ?? {};
    } catch {
        saved = {};
    }
    const goal = Number(saved.goal);
    return {
        view: CHART_VIEWS.some(item => item.id === saved.view) ? saved.view! : DEFAULT_STATS_PREFS.view,
        period: PERIODS.some(item => item.id === saved.period) ? saved.period! : DEFAULT_STATS_PREFS.period,
        subject: typeof saved.subject === 'string' ? saved.subject : '',
        goal: Number.isInteger(goal) && goal > 0 && goal <= 100 ? goal : null,
        trend: saved.trend === true,
        order: saved.order === 'melhor' ? 'melhor' : 'pior',
    };
}

export function useStatsPrefs(): [StatsPrefs, (change: Partial<StatsPrefs>) => void] {
    const [prefs, setPrefs] = useState(readStatsPrefs);
    const update = useCallback((change: Partial<StatsPrefs>) => {
        setPrefs(current => {
            const next = { ...current, ...change };
            try {
                localStorage.setItem(STATS_PREFS_KEY, JSON.stringify(next));
            } catch {
                // Sem armazenamento (aba anônima, bloqueio): vale só nesta visita.
            }
            return next;
        });
    }, []);
    return [prefs, update];
}
