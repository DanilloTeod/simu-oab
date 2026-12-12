"""Integra comentários selados com autorização local, mantendo o acervo intacto."""

import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
from collections import Counter, defaultdict
from contextlib import ExitStack
from functools import cache
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / ".agents/skills/oab-question-audit/scripts"))
from audit_common import (AUDIT, DATA, digest, filename, key, load_source, lock,
                          nonempty, proposal_checks, read, record_checks, require,
                          run_cli, sync_dir, unchanged, write)

R9 = AUDIT / "local/r9-propostas-integracao.json"
PENDING_R9 = {"39-tipo1-q10", "43-tipo1-q9", "44-tipo1-q10", "45-tipo1-q10"}
# Na R9, o campo atualizacoes também contém histórico anterior à prova e notas de
# trabalho. Esta seleção identifica as notas posteriores a exibir, sem editar seu texto.
UPDATES_R9 = {
    "39-tipo1-q31", "39-tipo1-q54", "39-tipo1-q62", "40-tipo1-q59",
    "40-tipo1-q60", "41-tipo1-q33", "41-tipo1-q57", "41-tipo1-q62",
    "42-tipo1-q60", "43-tipo1-q75", "44-tipo1-q59", "46-tipo1-q6",
    "46-tipo1-q61", "46-tipo1-q66", "47-tipo1-q38", "47-tipo1-q73",
}
EDITION_FILE = re.compile(r"questoes_oab_[1-9]\d*_tipo[1-9]\d*\.json")


def reference(meta, locators):
    item = {"titulo": meta["official_title"], "localizadores": list(locators)}
    url = meta.get("official_url")
    if biblio := meta.get("bibliographic"):
        item["bibliografia"] = {
            dest: biblio[src] for src, dest in (
                ("author", "autor"), ("title", "obra"), ("edition", "edicao"),
                ("translation", "traducao"), ("publisher", "editora"),
                ("year", "ano"), ("source_level", "natureza"),
            ) if biblio[src] is not None
        }
        if biblio["locator"] not in item["localizadores"]:
            item["localizadores"].append(biblio["locator"])
        url = biblio["url"] or url
    if url:
        item["url"] = url
    return item


def public_comment(proposal, sources, show_update):
    comment = dict(proposal["gabarito"])
    locators = defaultdict(dict)
    for claim in proposal["claims"]:
        source_ids = claim["source_ids"]
        if len(source_ids) == 1:
            locators[source_ids[0]][claim["locator"]] = None
        else:
            for sid in source_ids:
                locators.setdefault(sid, {})
    for details in proposal["alternative_analysis"].values():
        for sid in details["source_ids"]:
            locators.setdefault(sid, {})

    roles = proposal["temporal"]["source_assessments"]
    def is_post_exam(sid):
        return roles[sid]["role"] == "posterior" and sources[sid]["kind"] != "documento_prova"

    comment["referencias"] = [
        reference(sources[sid], values or sources[sid]["provisions"])
        for sid, values in locators.items() if not is_post_exam(sid)
    ]
    if show_update:
        update = {"texto": proposal["analysis"]["atualizacoes"]}
        refs = [reference(meta, locators.get(sid) or meta["provisions"])
                for sid, meta in sources.items() if is_post_exam(sid)]
        if refs:
            update["referencias"] = refs
        comment["atualizacao"] = update
    return comment


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encoded_like(doc, original):
    newline = "\r\n" if b"\r\n" in original else "\n"
    text = json.dumps(doc, ensure_ascii=False, indent=2, allow_nan=False).replace("\n", newline)
    if original.endswith(b"\n"):
        text += newline
    return text.encode("utf-8")


def load_edition(path):
    raw = path.read_bytes()
    doc = read(path)
    questions = doc["questoes"]
    ids = [q["id"] for q in questions]
    require(all(type(i) is int and i > 0 for i in ids) and len(set(ids)) == len(ids),
            "IDs inválidos/duplicados em " + path.name)
    return raw, doc, dict(zip(ids, questions))


def plan(manifest_path, audit_root, data_dir, selected, *, r9=False):
    manifest = read(manifest_path)
    rows = manifest["propostas"]
    entries = {row["key"]: row for row in rows}
    require(len(entries) == len(rows) == manifest["total"], "Total ou chaves do manifesto inválidos")
    chosen = set(selected or entries)
    require(chosen and chosen <= entries.keys(), "Questão selecionada ausente do manifesto")
    if r9:
        require(len(entries) == 716 and not PENDING_R9 & entries.keys(),
                "Manifesto R9 divergente")

    @cache
    def edition(name):
        return load_edition(data_dir / name)

    @cache
    def source(root, sid):
        return load_source(root, sid)

    if r9:
        existing = set()
        for number in range(39, 48):
            _, _, questions = edition(filename(number, 1))
            require(set(questions) == set(range(1, 81)), f"IDs divergentes no Exame {number}")
            existing.update(key(number, 1, qid) for qid in questions)
        require(existing == entries.keys() | PENDING_R9, "Cobertura dos 720 registros divergente")
        for ident in sorted(PENDING_R9):
            record = read(audit_root / "questions" / (ident + ".json"), checked=True)
            record_checks(record)
            _, _, questions = edition(record["source_file"])
            require(record["key"] == ident and record["status"] == "AGUARDANDO_FONTE"
                    and digest(questions[record["identity"]["id"]]) == record["original_sha256"],
                    ident + ": pendência alterada")

    counts = Counter()
    modified = set()
    for ident in sorted(chosen):
        row = entries[ident]
        parts = row["edicao"], row["tipo"], row["id_original"]
        name = filename(*parts[:2])
        require(ident == key(*parts) and row["arquivo_publico"] == name,
                "Identidade do manifesto divergente")
        record = read(audit_root / "questions" / (ident + ".json"), checked=True)
        require(record["key"] == ident and row["status"] == record["status"] == "AGUARDANDO_REVISAO"
                and row["autor_proposta"] == record["proposal"]["author"],
                ident + ": proposta ou estado divergente")
        actual = proposal_checks(record, audit_root, source_loader=source)
        require(actual == record["proposal_sha256"] == row["sha256_proposta"],
                ident + ": SHA-256 da proposta divergente")
        proposal = record["proposal"]
        show_update = ident in UPDATES_R9 if r9 else row.get("publicar_atualizacao", False)
        require(type(show_update) is bool, ident + ": publicar_atualizacao deve ser booleano")
        sources = {sid: source(audit_root, sid) for sid in proposal["source_ids"]}
        comment = public_comment(proposal, sources, show_update)

        _, _, questions = edition(name)
        current = questions[parts[2]]
        unchanged(record["original"], current)
        if current.get("gabarito") == comment:
            counts["existentes"] += 1
            continue
        previous = row.get("sha256_anterior", record["original_sha256"]) if not r9 else record["original_sha256"]
        require(digest(current) == previous, ident + ": comentário atual diverge da base esperada")
        current["gabarito"] = comment
        modified.add(name)
        counts["alterados"] += 1

    changes = {}
    for name in sorted(modified):
        original, doc, _ = edition(name)
        changes[name] = (original, encoded_like(doc, original))
    return changes, dict(autenticados=len(chosen), alterados=counts["alterados"],
                         existentes=counts["existentes"], edicoes=len(changes))


def replace_bytes(path, data):
    fd, temp = tempfile.mkstemp(prefix=".comentarios-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp, path)
        sync_dir(path.parent)
    finally:
        Path(temp).unlink(missing_ok=True)


def restore(data_dir, backup):
    journal = read(backup / "manifesto.json", checked=True)
    require(journal["versao"] == 1 and journal["arquivos"], "Manifesto de backup inválido")
    originals = {}
    with ExitStack() as locks:
        for name, hashes in sorted(journal["arquivos"].items()):
            require(EDITION_FILE.fullmatch(name), "Nome de edição inválido no backup")
            target = data_dir / name
            locks.enter_context(lock(str(target) + ".audit.lock"))
            original = (backup / name).read_bytes()
            require(sha(original) == hashes["antes"], "Backup foi alterado: " + name)
            current = sha(target.read_bytes())
            require(current in (hashes["antes"], hashes["depois"]),
                    "Edição alterada após a importação: " + name)
            if current != hashes["antes"]:
                originals[target] = original
        for target, original in originals.items():
            replace_bytes(target, original)
    return len(originals)


def apply(data_dir, changes, backup, authorization):
    require(nonempty(authorization), "Use --autorizacao com a referência da autorização local")
    backup = backup.resolve()
    require(not backup.is_relative_to(data_dir.resolve())
            and not backup.is_relative_to(REPO / "public"),
            "O backup precisa ficar fora dos dados públicos")
    if not changes:
        return
    journal = {"versao": 1, "autorizacao": authorization, "arquivos": {}}
    with ExitStack() as locks:
        for name, (before, after) in changes.items():
            target = data_dir / name
            locks.enter_context(lock(str(target) + ".audit.lock"))
            require(target.read_bytes() == before, "Edição alterada durante a importação: " + name)
            journal["arquivos"][name] = {"antes": sha(before), "depois": sha(after)}

        backup.mkdir(parents=True, exist_ok=False)
        for name, (before, _) in changes.items():
            replace_bytes(backup / name, before)
        write(backup / "manifesto.json", journal, new=True)

        try:
            for name, (_, after) in changes.items():
                replace_bytes(data_dir / name, after)
        except BaseException:
            for name, (before, after) in changes.items():
                target = data_dir / name
                if target.read_bytes() == after:
                    replace_bytes(target, before)
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=DATA)
    parser.add_argument("--audit-root", type=Path, default=AUDIT)
    operations = parser.add_subparsers(dest="operacao", required=True)
    for op in ("dry-run", "aplicar"):
        command = operations.add_parser(op)
        command.add_argument("--manifesto", type=Path)
        command.add_argument("--questao", action="append")
        if op == "aplicar":
            command.add_argument("--backup", type=Path, required=True)
            command.add_argument("--autorizacao", required=True)
    rollback = operations.add_parser("rollback")
    rollback.add_argument("--backup", type=Path, required=True)
    args = parser.parse_args()
    if args.operacao == "rollback":
        print(f"Rollback concluído. Edições restauradas: {restore(args.data_dir, args.backup)}.")
        return
    manifest = args.manifesto or args.audit_root / "local" / R9.name
    changes, summary = plan(manifest, args.audit_root, args.data_dir, args.questao,
                            r9=manifest.name == R9.name)
    if args.operacao == "aplicar":
        apply(args.data_dir, changes, args.backup, args.autorizacao)
    print(json.dumps({"operacao": args.operacao, **summary}, ensure_ascii=False))


if __name__ == "__main__":
    run_cli(main)
