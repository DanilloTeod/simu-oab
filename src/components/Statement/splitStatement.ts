/** Divide o enunciado em parágrafos pelas quebras de linha, sem linhas vazias. */
export function splitStatement(text: string): string[] {
    return text.split('\n').map(line => line.trim()).filter(Boolean);
}
