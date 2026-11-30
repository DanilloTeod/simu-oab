/**
 * Divide o comentário em parágrafos, começando um novo em cada
 * "A alternativa X está ..." (mesmo destaque do app antigo).
 */
export function splitComment(text: string): { lead: string | null; body: string }[] {
    const parts = text.split(/(?=A alternativa [A-D] está)/i).map(part => part.trim()).filter(Boolean);
    return parts.map(part => {
        const match = /^(A alternativa [A-D] está)/i.exec(part);
        return match ? { lead: match[1], body: part.slice(match[1].length) } : { lead: null, body: part };
    });
}
