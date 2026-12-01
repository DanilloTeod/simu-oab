/// <reference types="vite/client" />

declare module 'virtual:edicoes' {
    export const EDICOES: string[];
}

declare module '*.mp3' {
    const src: string;
    export default src;
}

interface ImportMetaEnv {
    /** ID de cliente OAuth do Google (login com Google). Opcional. */
    readonly VITE_GOOGLE_CLIENT_ID?: string;
}
