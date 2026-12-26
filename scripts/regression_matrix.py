"""Inventário offline de G33. Compara entradas e indexa recibos sem decidir o aceite."""
import hashlib
import json
from pathlib import Path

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


if __name__ == "__main__":
    print(json.dumps(inventory(), ensure_ascii=False, sort_keys=True, indent=2))
