"""Regressões da importação, com acervo sintético e edições descartáveis."""

import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

import importar_comentarios as importer


class ImportTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.data = self.root / "data"
        self.data.mkdir()
        self.audit = self.root / "audit"
        self.manifest = self.root / "selecao.json"
        self.backup = self.root / "backup"
        self.path = self.data / "questoes_oab_39_tipo1.json"
        original = {
            "id": 1, "materia": "civil", "correta": "a", "imagens": ["exemplo.png"],
            "enunciado": "Texto original.",
            "alternativas": {letter: f"Opção {letter}." for letter in "abcd"},
            "gabarito": {
                "resumo": "Comentário antigo", "explicacao": "Explicação anterior.",
                "alternativas": {letter: f"Motivo {letter}." for letter in "abcd"},
            },
        }
        self.base = json.dumps({"questoes": [original, {**original, "id": 2}]},
                               ensure_ascii=False).encode("utf-8")
        self.path.write_bytes(self.base)
        meta = {
            "id": "exemplo", "official_title": "Fonte sintética",
            "official_url": "https://example.org/lei", "consulted_on": date.today().isoformat(),
            "version": "teste", "verified_by": "teste", "consultation_evidence": "teste",
            "official_verified": True, "kind": "legislacao", "provisions": ["Art. 1º"],
            "validity": {"from": None, "to": None, "basis": "teste"}, "limitations": [],
        }
        for sid, role in (("exemplo", "epoca"), ("posterior", "posterior")):
            folder = self.audit / "sources" / sid
            payload = ("Fonte " + role).encode("utf-8")
            importer.write(folder / "metadata.json", {
                **meta, "id": sid, "content_sha256": importer.sha(payload),
            })
            (folder / "content.txt").write_bytes(payload)

        comment = {**original["gabarito"], "resumo": "Comentário integrado"}
        proposal = {
            "author": "fixture", "gabarito": comment, "source_ids": ["exemplo", "posterior"],
            "unresolved": [], "apparent_divergence": False,
            "analysis": dict.fromkeys(
                ("instituto", "regra", "excecoes", "aplicacao", "pegadinha", "atualizacoes", "temporal"),
                "Texto sintético.",
            ),
            "temporal": {
                "exam_date": "2023-01-01", "exam_date_evidence": "Teste", "applicability": "Teste",
                "source_assessments": {
                    "exemplo": {"role": "epoca", "reason": "Teste"},
                    "posterior": {"role": "posterior", "reason": "Teste"},
                },
            },
            "claims": [
                {"text": "Teste", "kind": "texto_legal", "source_ids": ["exemplo"],
                 "locator": "Art. 1º", "comment_path": field}
                for field in ["resumo", "explicacao", *(f"alternativas.{l}" for l in "abcd")]
            ],
            "alternative_analysis": {
                letter: {"reason": comment["alternativas"][letter], "error_or_fit": "Teste",
                         "source_ids": ["exemplo"]} for letter in "abcd"
            },
        }
        self.record_path = self.audit / "questions/39-tipo1-q1.json"
        self.record = {
            "key": "39-tipo1-q1", "identity": {"edition": 39, "type": 1, "id": 1},
            "skill_version": "1.0.0", "source_file": self.path.name, "original": original,
            "original_sha256": importer.digest(original), "classification": {"instituto": "Teste"},
            "status": "AGUARDANDO_REVISAO", "proposal": proposal,
        }
        self.record["proposal_sha256"] = importer.proposal_checks(self.record, self.audit)
        importer.write(self.record_path, self.record)
        self.row = {
            "key": "39-tipo1-q1", "edicao": 39, "tipo": 1, "id_original": 1,
            "arquivo_publico": self.path.name, "autor_proposta": "fixture",
            "status": "AGUARDANDO_REVISAO", "sha256_proposta": self.record["proposal_sha256"],
            "publicar_atualizacao": True,
        }
        self.write_manifest()

    def write_manifest(self):
        importer.write(self.manifest, {"total": 1, "propostas": [self.row]}, seal=False)

    def plan(self):
        return importer.plan(self.manifest, self.audit, self.data, ["39-tipo1-q1"])

    def test_dry_run_apply_idempotence_and_byte_exact_rollback(self):
        record_bytes = self.record_path.read_bytes()
        changes, report = self.plan()
        self.assertEqual(report["alterados"], 1)
        self.assertEqual(self.path.read_bytes(), self.base)
        importer.apply(self.data, changes, self.backup, "Autorização de teste")
        before, after = [json.loads(data)["questoes"] for data in changes[self.path.name]]
        importer.unchanged(before[0], after[0])
        self.assertEqual(before[1], after[1])
        comment = after[0]["gabarito"]
        self.assertEqual(comment["alternativas"], before[0]["gabarito"]["alternativas"])
        self.assertEqual(comment["referencias"][0]["localizadores"], ["Art. 1º"])
        self.assertEqual(len(comment["referencias"]), 1)
        self.assertEqual(len(comment["atualizacao"]["referencias"]), 1)
        self.assertEqual(self.record_path.read_bytes(), record_bytes)
        self.assertEqual(self.plan()[1]["existentes"], 1)
        self.assertEqual(importer.restore(self.data, self.backup), 1)
        self.assertEqual(importer.restore(self.data, self.backup), 0)
        self.assertEqual(self.path.read_bytes(), self.base)
        self.assertEqual(self.plan()[0], changes)

    def test_rejects_divergent_hash_and_unexpected_current_contents(self):
        self.row["sha256_proposta"] = "0" * 64
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            self.plan()
        self.row["sha256_proposta"] = self.record["proposal_sha256"]
        self.write_manifest()
        changed = json.loads(self.base)
        changed["questoes"][0]["correta"] = "b"
        self.path.write_text(json.dumps(changed), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "imutavel"):
            self.plan()

    def test_joint_claim_keeps_each_source_locator(self):
        proposal = self.record["proposal"]
        sources = {
            sid: importer.load_source(self.audit, sid) for sid in proposal["source_ids"]
        }
        sources["posterior"]["provisions"] = ["Art. 2º"]
        proposal["claims"] = [{
            "source_ids": ["exemplo", "posterior"], "locator": "Arts. 1º e 2º",
        }]
        comment = importer.public_comment(proposal, sources, show_update=True)
        self.assertEqual(comment["referencias"][0]["localizadores"], ["Art. 1º"])
        self.assertEqual(comment["atualizacao"]["referencias"][0]["localizadores"], ["Art. 2º"])

    def test_rollback_rejects_edition_with_later_edit(self):
        changes, _ = self.plan()
        importer.apply(self.data, changes, self.backup, "Autorização de teste")
        changed = self.path.read_bytes() + b"\n"
        self.path.write_bytes(changed)
        with self.assertRaisesRegex(ValueError, "Edição alterada"):
            importer.restore(self.data, self.backup)
        self.assertEqual(self.path.read_bytes(), changed)

    def test_failed_batch_restores_already_written_editions(self):
        changes, _ = self.plan()
        second = self.data / "questoes_oab_40_tipo1.json"
        second.write_bytes(self.base)
        changes[second.name] = changes[self.path.name]
        replace = importer.replace_bytes

        def fail_second(path, data):
            if path == second:
                raise OSError("Falha simulada na segunda edição")
            replace(path, data)

        with patch.object(importer, "replace_bytes", side_effect=fail_second):
            with self.assertRaisesRegex(OSError, "Falha simulada"):
                importer.apply(self.data, changes, self.backup, "Autorização de teste")
        self.assertEqual(self.path.read_bytes(), self.base)
        self.assertEqual(second.read_bytes(), self.base)
        self.assertEqual(importer.restore(self.data, self.backup), 0)


if __name__ == "__main__":
    unittest.main()
