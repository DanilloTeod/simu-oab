// Nomes das matérias. Sem imports, porque o build (vite.config.ts) também usa este arquivo
// para gerar as páginas estáticas de cada matéria.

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

export function getSubjectLabel(subject: unknown): string {
    const normalized = normalizeSubject(subject);
    return SUBJECT_LABELS[normalized] || normalized;
}

