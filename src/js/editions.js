// Padrão dos arquivos de questões em public/data.
export const EDITION_FILE_PATTERN = /^questoes_oab_(\d+)_tipo1\.json$/;

// Recebe nomes de arquivos e devolve as edições encontradas, em ordem crescente.
export function listEditions(fileNames) {
    return [...new Set(
        fileNames
            .map(name => EDITION_FILE_PATTERN.exec(name)?.[1])
            .filter(Boolean)
            .map(Number),
    )]
        .sort((a, b) => a - b)
        .map(String);
}
