"""Confere os gabaritos comentados de public/data.

Aponta:
  - comentário que parece ser de outra questão (fala mais de outra questão da
    mesma edição do que da própria);
  - comentário que discorda do gabarito (`correta`) ou de questão anulada sem o
    campo `aviso`, que mostra o alerta destacado no site;
  - blocos fora do formato (ver src/features/exam/comment.ts).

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
ITEM = re.compile(r"^- ([A-D](?:(?:, | e )[A-D])*): (corretas?|incorretas?)\b")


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
        texto = q.get("comentario") or ""
        if not texto.strip():
            problemas.append(f"{nome}: sem comentário")
            continue

        cv = vetor(palavras(texto), df, len(docs))
        mesma = [j for j, (e, _) in enumerate(questoes) if e == edicao]
        melhor = max(mesma, key=lambda j: cosseno(cv, vetores[j]))
        if melhor != i and cosseno(cv, vetores[melhor]) > 2 * cosseno(cv, vetores[i]):
            problemas.append(f"{nome}: comentário parece ser da Q{questoes[melhor][1]['id']}")

        correta = str(q.get("correta") or "").lower()
        anulada = q.get("anulada") is True or correta not in ("a", "b", "c", "d")
        diverge = False
        for bloco in texto.split("\n\n"):
            m = ITEM.match(bloco)
            if bloco.startswith("- ") and not m:
                problemas.append(f"{nome}: item fora do formato: {bloco[:60]!r}")
            if m and not anulada:
                letras = [l.lower() for l in re.findall("[A-D]", m.group(1))]
                if (correta in letras) != m.group(2).startswith("corret"):
                    diverge = True
        if (diverge or (anulada and ITEM.search(texto))) and not q.get("aviso"):
            problemas.append(f"{nome}: comentário diverge do gabarito ({correta or 'anulada'}) e não tem aviso")

    for p in problemas:
        print(p)
    print(f"{len(problemas)} problema(s) em {len(questoes)} questões.")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())
