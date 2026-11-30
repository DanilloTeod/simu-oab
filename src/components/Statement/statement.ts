export interface StatementPart {
    text: string;
    /** A frase que pede a resposta ("assinale a afirmativa correta"), mostrada em destaque. */
    command: boolean;
}

const COMMAND = /assinale|(é|está) corret[oa] afirmar|indique|marque/i;

/** Pede a resposta, ou termina sem ponto final e continua nas alternativas ("você deverá"). */
function isCommand(sentence: string) {
    return COMMAND.test(sentence) || !/[.!?)"”]$/.test(sentence);
}
/** Fim de frase seguido de nova frase com maiúscula ("... Lei. Sobre ..."), sem pegar "art. 5º". */
const SENTENCE_END = /(?<=[\p{Ll}\d)ºª"”])\.\s+(?=\p{Lu})/gu;

/** Divide o enunciado em parágrafos e separa o comando final, quando houver. */
export function splitStatement(text: string): StatementPart[] {
    const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
    if (lines.length === 0) return [];
    const parts: StatementPart[] = lines.map(line => ({ text: line, command: false }));
    const last = parts[parts.length - 1];

    if (parts.length > 1) {
        last.command = isCommand(last.text);
        return parts;
    }

    const breaks = [...last.text.matchAll(SENTENCE_END)];
    const cut = breaks[breaks.length - 1];
    if (cut?.index === undefined) return parts;
    const tail = last.text.slice(cut.index + cut[0].length);
    if (!isCommand(tail)) return parts;
    return [
        { text: last.text.slice(0, cut.index + 1), command: false },
        { text: tail, command: true },
    ];
}
