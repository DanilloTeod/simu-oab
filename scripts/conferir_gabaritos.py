"""Confere o campo "correta" de cada questão com o gabarito oficial da FGV.

Os gabaritos oficiais (prova Tipo 1) ficam em scripts/gabaritos_oficiais.json,
uma string de 80 letras por edição ("*" = questão anulada). Rode sempre que
adicionar ou mexer numa edição:

    python scripts/conferir_gabaritos.py

Sai com código 1 se encontrar alguma divergência.
"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PASTA_DADOS = RAIZ / "public" / "data"
OFICIAIS = json.loads((Path(__file__).resolve().parent / "gabaritos_oficiais.json").read_text(encoding="utf-8"))


def resposta_do_site(questao):
    correta = str(questao.get("correta") or "").strip().lower()
    if questao.get("anulada") or correta not in {"a", "b", "c", "d"}:
        return "*"
    return correta


def main():
    problemas = []
    for arquivo in sorted(PASTA_DADOS.glob("questoes_oab_*_tipo1.json")):
        edicao = arquivo.name.split("_")[2]
        oficial = OFICIAIS.get(edicao)
        if not oficial:
            problemas.append(f"{edicao}: sem gabarito oficial em gabaritos_oficiais.json")
            continue
        respostas = oficial["respostas"]
        pendentes = oficial.get("conferir_manualmente", {}).get("questoes", [])
        for questao in json.loads(arquivo.read_text(encoding="utf-8"))["questoes"]:
            site = resposta_do_site(questao)
            fgv = respostas[questao["id"] - 1]
            # Gabarito preliminar não mostra anulações: uma questão anulada
            # depois (no definitivo) aparece com letra no preliminar.
            if site == "*" and fgv != "*" and oficial["versao"] == "preliminar":
                continue
            if site != fgv and questao["id"] in pendentes:
                print(f"aviso: {edicao} questão {questao['id']}: site={site} oficial={fgv} (conferir manualmente)")
            elif site != fgv:
                problemas.append(f"{edicao} questão {questao['id']}: site={site} oficial={fgv}")

    for linha in problemas:
        print(linha)
    print(f"{len(problemas)} divergência(s).")
    sys.exit(1 if problemas else 0)


if __name__ == "__main__":
    main()
