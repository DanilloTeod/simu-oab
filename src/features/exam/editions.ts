// Padrão dos arquivos de questões em public/data.
export const EDITION_FILE_PATTERN = /^questoes_oab_(\d+)_tipo1\.json$/;

// Recebe nomes de arquivos e devolve as edições encontradas, em ordem crescente.
export function listEditions(fileNames: string[]): string[] {
    return [...new Set(
        fileNames
            .map(name => EDITION_FILE_PATTERN.exec(name)?.[1])
            .filter((edition): edition is string => Boolean(edition))
            .map(Number),
    )]
        .sort((a, b) => a - b)
        .map(String);
}
