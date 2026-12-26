"""Inventário offline de G33. --check verifica o corte registrado, inclusive se parcial."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

import roadmap


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def relative(path):
    return str(path.resolve().relative_to(roadmap.ROOT))


def inspect_inputs(evidence, hashes):
    inputs = evidence.get("inputs")
    if not isinstance(inputs, dict):
        return {"tracked": 0, "delta": {}}
    changed = {}
    history = {}
    # Retries can cite the previous regression and its reviewers. Their
    # historical hashes belong to the owner's cut, not to this output.
    receipts = roadmap.ROOT / roadmap.M["policy"]["checkpoint_path"]
    tracked = 0
    for name, expected in sorted(inputs.items()):
        if not isinstance(expected, str) or len(expected) != 64:
            continue
        file = roadmap.ROOT / name
        if file.parent == receipts and file.name in {
            "G33_CHECKPOINT.json", "G33_EVIDENCE.json",
            "G34_CHECKPOINT.json", "G34_EVIDENCE.json",
            "G35_CHECKPOINT.json", "G35_EVIDENCE.json",
        }:
            history[name] = expected
            continue
        if not file.resolve().is_relative_to(roadmap.ROOT):
            raise ValueError(f"Entrada fora do repositório em {evidence.get('goal')}")
        if name not in hashes:
            hashes[name] = sha(file) if file.is_file() else None
        tracked += 1
        if hashes[name] != expected:
            changed[name] = {"recorded": expected, "current": hashes[name]}
    return {"tracked": tracked, "delta": changed, "historical_closure": history}


def inventory():
    directory = roadmap.ROOT / roadmap.M["policy"]["checkpoint_path"]
    goal = roadmap.G["G33"]
    criteria = {criterion: [] for criterion in goal["tests"]}
    hashes, sources = {}, {}
    for owner in goal["review_dependencies"]:
        receipt = roadmap.checkpoint_file(directory, owner)
        checkpoint = json.loads(receipt.read_text(encoding="utf-8"))
        original = roadmap.historical(directory, owner)
        if original and sha(receipt) != original["sha256"]:
            raise ValueError(f"{owner}: hash histórico divergente")
        if checkpoint["goal"] != owner:
            raise ValueError(f"{owner}: identidade divergente")
        source = {"receipt": relative(receipt), "sha256": sha(receipt),
                  "status": checkpoint["status"], "tracked": 0, "delta": {}}
        evidence = receipt.with_name(owner + "_EVIDENCE.json")
        if evidence.is_file():
            source.update(evidence=relative(evidence), evidence_sha256=sha(evidence))
            source.update(inspect_inputs(json.loads(evidence.read_text(encoding="utf-8")), hashes))
        sources[owner] = source
        for test in checkpoint["tests"]:
            if test["id"] in criteria:
                criteria[test["id"]].append({"owner": owner, "status": test["status"],
                                            "type": test["type"], "evidence": test["evidence"]})
    if len(criteria) != roadmap.M["test_count"]:
        raise ValueError("Matriz de regressão incompleta")
    return {"sources": sources, "criteria": criteria}


def verify_cut(observed, evidence, checkpoint):
    """Aceites continuam com os donos. Uma mudança em recibo exige nova revisão."""
    if not (evidence["goal"] == checkpoint["goal"] == "G33"):
        raise ValueError("Identidade do corte de regressão divergente")
    recorded = evidence["inventory"]
    if observed != recorded:
        owners = sorted(owner for owner in set(observed["sources"]) | set(recorded["sources"])
                        if observed["sources"].get(owner) != recorded["sources"].get(owner))
        raise ValueError("Inventário divergente: " + (", ".join(owners) or "vínculos dos critérios"))

    criteria = observed["criteria"]
    checks = evidence["checks"]
    tests = checkpoint["tests"]
    expected = set(roadmap.G["G33"]["tests"])
    if set(checks) != expected or set(criteria) != expected or len(tests) != len(expected):
        raise ValueError("Critérios ausentes ou repetidos no corte de G33")
    if {test["id"]: test for test in tests} != checks:
        raise ValueError("Checkpoint e decisões de G33 divergentes")
    if any(checks[key]["id"] != key for key in checks):
        raise ValueError("Identidade de critério divergente")

    for key, owners in criteria.items():
        # T37 é a integração executada pelo próprio G33.
        if not owners and key != "T37":
            raise ValueError(f"{key}: proprietário ausente")
        if checks[key]["status"] == "pass" and any(row["status"] != "pass" for row in owners):
            raise ValueError(f"{key}: aceite incompatível com o recibo de origem")
    blocked = sorted(key for key, test in checks.items() if test["status"] == "blocked")
    passed = sum(test["status"] == "pass" for test in tests)
    index = evidence["criteriaIndex"]
    if (index["count"], index["passed"], index["blocked"]) != (len(tests), passed, blocked):
        raise ValueError("Contagem de G33 divergente")
    if checkpoint["status"] != evidence["result"] or (
        checkpoint["status"] in roadmap.GOOD and passed != len(tests)
    ):
        raise ValueError("Estado global incompatível com a regressão")
    required = set(checkpoint["reused_from"])
    for row in observed["sources"].values():
        required.add(row["receipt"])
        if "evidence" in row:
            required.add(row["evidence"])
    if not required.issubset(evidence["inputs"]):
        raise ValueError("Pin de origem ausente em G33")
    fingerprint = hashlib.sha256(json.dumps(evidence["inputs"], sort_keys=True).encode()).hexdigest()
    if checkpoint["input_fingerprint"] != fingerprint:
        raise ValueError("Assinatura das entradas de G33 divergente")
    return {"consistent": True, "status": checkpoint["status"], "owners": len(observed["sources"]),
            "criteria": len(tests), "passed": passed, "blocked": blocked}


def check():
    directory = roadmap.ROOT / roadmap.M["policy"]["checkpoint_path"]
    evidence = json.loads((directory / "G33_EVIDENCE.json").read_text(encoding="utf-8"))
    checkpoint = json.loads((directory / "G33_CHECKPOINT.json").read_text(encoding="utf-8"))
    summary = verify_cut(inventory(), evidence, checkpoint)
    changes = inspect_inputs(evidence, {})
    if changes["tracked"] != len(evidence["inputs"]):
        raise ValueError("Entrada sem hash verificável no corte vigente de G33")
    if changes["delta"]:
        raise ValueError("Entradas de G33 divergentes: " + ", ".join(changes["delta"]))
    return {**summary, "trackedInputs": changes["tracked"]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Conferir recibos atuais e os hashes de G33")
    try:
        output = check() if parser.parse_args().check else inventory()
    except (KeyError, TypeError, ValueError, OSError) as error:
        print(f"G33: {error}", file=sys.stderr)
        sys.exit(1)
    print(json.dumps(output, ensure_ascii=False, sort_keys=True, indent=2))
