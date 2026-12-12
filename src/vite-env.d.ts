/// <reference types="vite/client" />

declare module 'virtual:edicoes' {
    export const EDICOES: string[];
    export const TOTAL_QUESTOES_OFICIAIS: number;
    export const MATERIAS: import('./features/exam/catalog').SubjectCount[];
    export const QUESTAO_EXEMPLO: import('./features/exam/catalog').SampleQuestion | null;
}

declare module 'virtual:indice-busca' {
    export const INDICE: import('./features/search/questionSearch').IndexEntry[];
}

declare module '*.mp3' {
    const src: string;
    export default src;
}

interface ImportMetaEnv {
    /** URL base da API Flask, sem barra no fim. Opcional. */
    readonly VITE_API_URL?: string;
    /** ID de cliente OAuth do Google (login com Google). Opcional. */
    readonly VITE_GOOGLE_CLIENT_ID?: string;
}
