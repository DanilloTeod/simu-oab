"""Confere os gabaritos comentados de public/data (campo `gabarito`).

Aponta:
  - questão sem `gabarito` ou com campo obrigatório vazio (resumo, explicacao,
    uma frase para cada alternativa a-d);
  - sobra do formato antigo (`comentario` ou `aviso`);
  - `lei` sem fonte ou texto, ou com texto longo demais (mais de 700 caracteres);
  - questão anulada sem `divergencia`, ou `divergencia` sem motivo;
  - `divergencia.curso` que não é letra a-d nem null, ou igual ao gabarito da FGV;
  - frase que diz "Correta" numa alternativa que não é a do gabarito da FGV;
  - gabarito comentado que parece ser de outra questão da mesma edição.

O formato está descrito em src/features/exam/comment.ts.

Uso: python scripts/conferir_comentarios.py
"""
import json
import math
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

PASTA_DADOS = Path(__file__).resolve().parent.parent / "public" / "data"
LETRAS = ("a", "b", "c", "d")
MAX_LEI = 700


def palavras(texto):
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return re.findall(r"[a-z]{4,}", texto)


def vetor(lista, df, total):
    contagem = Counter(lista)
    v = {p: (1 + math.log(n)) * math.log(total / (1 + df[p])) for p, n in contagem.items() if p in df}
    norma = math.sqrt(sum(x * x for x in v.values())) or 1
    return {p: x / norma for p, x in v.items()}


def cosseno(a, b):
    return sum(x * b.get(p, 0) for p, x in a.items())


def texto_do_gabarito(g):
    partes = [g.get("resumo", ""), g.get("explicacao", ""), *g.get("alternativas", {}).values()]
    if g.get("lei"):
        partes.append(g["lei"].get("texto", ""))
    return " ".join(partes)


def conferir_campos(nome, q):
    problemas = []
    if "comentario" in q or "aviso" in q:
        problemas.append(f"{nome}: ainda tem campo do formato antigo (comentario/aviso)")
    g = q.get("gabarito")
    if not isinstance(g, dict):
        return problemas + [f"{nome}: sem gabarito comentado"]

    for campo in ("resumo", "explicacao"):
        if not str(g.get(campo) or "").strip():
            problemas.append(f"{nome}: gabarito sem {campo}")
    alternativas = g.get("alternativas") or {}
    faltando = [l for l in LETRAS if not str(alternativas.get(l) or "").strip()]
    if faltando:
        problemas.append(f"{nome}: alternativas sem frase: {', '.join(faltando)}")

    lei = g.get("lei")
    if lei is not None:
        if not str(lei.get("fonte") or "").strip() or not str(lei.get("texto") or "").strip():
            problemas.append(f"{nome}: lei sem fonte ou texto")
        elif len(lei["texto"]) > MAX_LEI:
            problemas.append(f"{nome}: texto da lei com {len(lei['texto'])} caracteres (máx. {MAX_LEI})")

    correta = str(q.get("correta") or "").lower()
    anulada = q.get("anulada") is True or correta not in LETRAS
    div = g.get("divergencia")
    if anulada and not div:
        problemas.append(f"{nome}: questão anulada sem divergencia")
    if div is not None:
        curso = div.get("curso")
        if curso is not None and curso not in LETRAS:
            problemas.append(f"{nome}: divergencia.curso inválido: {curso!r}")
        if not anulada and curso == correta:
            problemas.append(f"{nome}: divergencia.curso igual ao gabarito da FGV")
        if not str(div.get("motivo") or "").strip():
            problemas.append(f"{nome}: divergencia sem motivo")

    if not anulada:
        for letra in LETRAS:
            if letra != correta and re.match(r"Correta\b", str(alternativas.get(letra) or "")):
                problemas.append(f"{nome}: alternativa {letra.upper()} diz Correta, mas a FGV deu {correta.upper()}")
    return problemas


def main():
    questoes = []
    for arquivo in sorted(PASTA_DADOS.glob("questoes_oab_*_tipo1.json")):
        edicao = re.search(r"_(\d+)_", arquivo.name).group(1)
        for q in json.loads(arquivo.read_text(encoding="utf-8"))["questoes"]:
            questoes.append((edicao, q))

    docs = [palavras(q["enunciado"] + " " + " ".join(q["alternativas"].values())) for _, q in questoes]
    df = Counter(p for d in docs for p in set(d))
    vetores = [vetor(d, df, len(docs)) for d in docs]
    problemas = []

    for i, (edicao, q) in enumerate(questoes):
        nome = f"{edicao}º Q{q['id']}"
        problemas += conferir_campos(nome, q)
        g = q.get("gabarito")
        if not isinstance(g, dict):
            continue
        cv = vetor(palavras(texto_do_gabarito(g)), df, len(docs))
        mesma = [j for j, (e, _) in enumerate(questoes) if e == edicao]
        melhor = max(mesma, key=lambda j: cosseno(cv, vetores[j]))
        if melhor != i and cosseno(cv, vetores[melhor]) > 2 * cosseno(cv, vetores[i]):
            problemas.append(f"{nome}: gabarito comentado parece ser da Q{questoes[melhor][1]['id']}")

    for p in problemas:
        print(p)
    print(f"{len(problemas)} problema(s) em {len(questoes)} questões.")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
