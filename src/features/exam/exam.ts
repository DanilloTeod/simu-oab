import { isOption, type Option, type Question, type SimulationMode } from '@/types/question';

const SUBJECT_ALIASES = new Map<string, string>([
    ['filosofia', 'filosofiadodireito'],
    ['processotrabalhista', 'processualtrabalho'],
    ['processualdotrabalho', 'processualtrabalho'],
    ['estatutodacriancaedoadolescente', 'eca'],
    // Uma edição separou Direito Internacional em privado e público (1 questão cada).
    ['internacionalprivado', 'internacional'],
    ['internacionalpublico', 'internacional'],
]);

const SUBJECT_LABELS: Record<string, string> = {
    administrativo: 'Direito Administrativo',
    ambiental: 'Direito Ambiental',
    civil: 'Direito Civil',
    constitucional: 'Direito Constitucional',
    consumidor: 'Direito do Consumidor',
    direitoshumanos: 'Direitos Humanos',
    eca: 'Estatuto da Criança e do Adolescente',
    eleitoral: 'Direito Eleitoral',
    empresarial: 'Direito Empresarial',
    etica: 'Ética Profissional',
    filosofiadodireito: 'Filosofia do Direito',
    financeiro: 'Direito Financeiro',
    internacionalprivado: 'Direito Internacional Privado',
    internacional: 'Direito Internacional',
    internacionalpublico: 'Direito Internacional Público',
    penal: 'Direito Penal',
    previdenciario: 'Direito Previdenciário',
    processualcivil: 'Direito Processual Civil',
    processualpenal: 'Direito Processual Penal',
    processualtrabalho: 'Direito Processual do Trabalho',
    trabalho: 'Direito do Trabalho',
    tributario: 'Direito Tributário',
};

export function normalizeSubject(subject: unknown): string {
    const normalized = String(subject ?? '').trim().toLowerCase();
    return SUBJECT_ALIASES.get(normalized) || normalized;
}

export function getExamSubjects(questions: Question[]): string[] {
    return [...new Set(
        questions
            .map(question => normalizeSubject(question.materia))
            .filter(Boolean)
    )].sort((a, b) => getSubjectLabel(a).localeCompare(getSubjectLabel(b), 'pt-BR'));
}

export function getSubjectLabel(subject: unknown): string {
    const normalized = normalizeSubject(subject);
    return SUBJECT_LABELS[normalized] || normalized;
}

export function getQuestionsForSimulation(
    questions: Question[],
    mode: SimulationMode,
    subject: string | null,
): Question[] {
    if (mode === 'full') return questions;
    const normalizedSubject = normalizeSubject(subject);
    return questions.filter(question =>
        normalizeSubject(question.materia) === normalizedSubject
    );
}

export interface TimerOption {
    minutes: number | null;
    label: string;
}

/** Ritmo da prova oficial: 5 horas (300 minutos) para 80 questões. */
export const OFFICIAL_MINUTES_PER_QUESTION = 300 / 80;
const EXTRA_STEP_MINUTES = 5;
const EXTRA_STEPS = 6;

/** Minutos proporcionais ao ritmo oficial, arredondados para cima (2 questões = 8 minutos). */
export function proportionalMinutes(questionCount: number): number {
    return Math.ceil(questionCount * OFFICIAL_MINUTES_PER_QUESTION);
}

/**
 * Tempos oferecidos no início do simulado. Por matéria, o tempo parte do ritmo
 * oficial para a quantidade real de questões e soma de 5 em 5 minutos, até 30 a mais.
 */
export function getTimerOptions(mode: SimulationMode, questionCount = 0): TimerOption[] {
    if (mode === 'full') {
        return [
            { minutes: 300, label: '5 horas — tempo oficial da prova' },
            { minutes: null, label: 'Sem limite (sem cronômetro)' },
        ];
    }

    const none: TimerOption = { minutes: null, label: 'Sem limite (sem cronômetro)' };
    if (questionCount <= 0) return [none];

    const base = proportionalMinutes(questionCount);
    const unit = questionCount === 1 ? 'questão' : 'questões';
    return [
        none,
        ...Array.from({ length: EXTRA_STEPS + 1 }, (_, index) => {
            const minutes = base + index * EXTRA_STEP_MINUTES;
            const reference = index === 0 ? ` — tempo proporcional a ${questionCount} ${unit}` : '';
            return { minutes, label: `${minutes} minutos${reference}` };
        }),
    ];
}

// Questões anuladas pela banca chegam com `anulada: true` ou com `correta`
// fora de a–d (null, 'anulada', '*'). No Exame da OAB, a questão anulada é
// pontuada para todos os candidatos. A mesma regra vale no backend.
export function isQuestionAnnulled(question: Question | null | undefined): boolean {
    if (!question) return false;
    return question.anulada === true || !getCorrectOption(question);
}

export function getCorrectOption(question: Question | null | undefined): Option | '' {
    if (!question || question.anulada === true) return '';
    const correta = String(question.correta ?? '').trim().toLowerCase();
    return isOption(correta) ? correta : '';
}

export function isAnswerCorrect(question: Question | null | undefined, answer: unknown): boolean {
    if (!question) return false;
    if (isQuestionAnnulled(question)) return true;
    return String(answer ?? '').trim().toLowerCase() === getCorrectOption(question);
}

// Treino por matéria com várias edições: a prova junta questões de todas as
// edições disponíveis. No estado da prova a edição fica como "varias"; no
// backend o simulado é salvo com edição 0 e cada resposta guarda a sua.
export const MULTI_EDITION = 'varias';
export const MULTI_EDITION_API = '0';

/** Quantidades oferecidas no treino por matéria com várias edições (o backend aceita até 80). */
export const SUBJECT_SIZE_OPTIONS: readonly number[] = [10, 20, 40, 80];

export function isMultiEdition(edition: unknown): boolean {
    const value = String(edition ?? '');
    return value === MULTI_EDITION || value === MULTI_EDITION_API;
}

/** Nome curto da edição de um simulado: "45º Exame", "Várias edições" ou "Revisão de erros". */
export function editionLabel(edition: unknown): string {
    if (edition === 'revisao') return 'Revisão de erros';
    if (isMultiEdition(edition)) return 'Várias edições';
    return `${String(edition)}º Exame`;
}

/** Questões válidas de uma matéria em várias edições (sem as anuladas), cada uma com a sua edição. */
export function getSubjectQuestionsAcrossEditions(
    questionsByEdition: Map<string, Question[]>,
    subject: string,
): Question[] {
    const subjectKey = normalizeSubject(subject);
    const result: Question[] = [];
    for (const [edition, questions] of questionsByEdition) {
        for (const question of questions) {
            if (normalizeSubject(question.materia) !== subjectKey || isQuestionAnnulled(question)) continue;
            result.push({ ...question, edicao: edition });
        }
    }
    return result;
}

/** Sorteia até `limit` questões (todas, se null), misturando as edições. */
export function pickRandomQuestions(
    questions: Question[],
    limit: number | null,
    random: () => number = Math.random,
): Question[] {
    const shuffled = [...questions];
    for (let index = shuffled.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
    }
    return limit === null ? shuffled : shuffled.slice(0, limit);
}
