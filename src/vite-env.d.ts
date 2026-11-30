/// <reference types="vite/client" />

declare module 'virtual:edicoes' {
    export const EDICOES: string[];
}

declare module '*.mp3' {
    const src: string;
    export default src;
}
