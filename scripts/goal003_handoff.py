"""Regenerar o índice e os dois relatórios completos do corte final, sem serviços."""
import argparse
import hashlib
import json
import re
import subprocess
from urllib.parse import unquote

import goal003_closure as ledger
import regression_matrix
import roadmap

ROOT = ledger.ROOT
DIR = ledger.DIRECTORY
SRC = ROOT / "scripts/goal003_reports"
GENERATED = frozenset([ledger.TARGET, *ledger.OUTPUTS])
ORIGINAL_ROOT = ledger.read(roadmap.checkpoint_file(DIR, "B00"))["baseline"][0]["repository"]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def receipt_paths(checkpoint):
    """Preferir o caminho integral quando o extrator histórico separa espaços ou colchetes."""
    paths = set()
    values = [*checkpoint["evidence"], *checkpoint["files"], checkpoint["report"]]
    for group in ("tests", "verification", "blockers"):
        values.extend(item.get("evidence", "") for item in checkpoint[group])
    for text in values:
        if not isinstance(text, str):
            continue
        if text.startswith(ORIGINAL_ROOT + "/Data Doc/"):
            text = "Data Doc/" + text.split("/Data Doc/", 1)[1]
        if text.startswith("Data Doc/Backup de Documentos/") or "[" in text and "]" in text and text.endswith(".tsx"):
            rel, problem = roadmap._repo_path(text)
            require(not problem and roadmap.evidence_exists(ROOT / rel), text)
            paths.add(rel)
        else:
            for ref in roadmap._path_candidates(text):
                if "/" not in ref:
                    continue
                rel, problem = roadmap._repo_path(ref)
                require(not problem and (roadmap.evidence_exists(ROOT / rel) or ROOT / rel in GENERATED), ref)
                paths.add(rel)
    return paths


def verify_sources(state):
    counts = state["progress"]
    require(counts["acceptedSteps"] == counts["steps"] == 52, "Etapas incompletas")
    require(counts["matrixAccepted"] == counts["matrixTotal"] == 111, "Regressão incompleta")
    require(regression_matrix.check()["passed"] == 111, "G33 divergente")
    states, errors = roadmap.load(DIR)
    require(not errors and not roadmap.contradictions(states), "Checkpoint inválido " + str(errors))
    for row in state["goals"]:
        receipt_paths(ledger.read(ROOT / row["checkpoint"]))
    critical = ledger.read(DIR / "G34_EVIDENCE.json")
    require(len(critical["checks"]) == 30 and critical["result"] == "validado", "Falta revisão G34")
    for key, result in critical["checks"].items():
        require(result["status"] == state["gateCriteria"][key]["status"] == "pass", key)
    for path, digest in critical["inputs"].items():
        require(ledger.sha(ROOT / path) == digest, path)
    final = ledger.read(DIR / "G35_EVIDENCE.json")
    checkpoint = ledger.read(DIR / "G35_CHECKPOINT.json")
    encoded = json.dumps(final["inputs"], ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    require(hashlib.sha256(encoded.encode()).hexdigest() == checkpoint["input_fingerprint"], "Entradas G35")
    require(final["tests"] == checkpoint["tests"] and final["verification"] == checkpoint["verification"],
            "Resultado de G35 divergente")
    for path, digest in final["inputs"].items():
        require(ledger.sha(ROOT / path) == digest, path)


def table(headers, rows):
    def fmt(value):
        if isinstance(value, list):
            return ", ".join(value) or "—"
        return value or "—"
    lines = ["| " + " | ".join(headers) + " |", "|" + "---|" * len(headers)]
    for row in rows:
        lines.append("| " + " | ".join(ledger.cell(fmt(part)) for part in row) + " |")
    return "\n".join(lines)


def trees(state):
    initial = state["goals"][0]["baseline"][0]["commit"]
    paths = ["forge/app", "workspace/app", "products/gastro-oceanica/app", "products/rumo/app"]
    paths += sorted(str(p.relative_to(ROOT)) for p in (ROOT / "packages").glob("orbit-*") if p.is_dir())
    rows = []
    for path in paths:
        objects = [ledger.git("rev-parse", f"{ref}:{path}") for ref in (initial, state["baseline"])]
        rows.append([path, *objects])
    return table(["Componente", "Árvore em B00", "Árvore em G34"], rows)


def architecture(state):
    registry = ledger.read(ledger.REF)
    atlas = json.loads(subprocess.check_output(
        ["node", str(SRC / "atlas.mjs"), state["baseline"], ledger.sha(ledger.REF)], cwd=ROOT))
    require([v["id"] for v in atlas["views"]] == [f"oam-{i}" for i in range(1, 16)], "Visões OAM")
    rows = []
    names = {}
    for node in registry["nodes"]:
        owner = node["ownership"]
        names[node["id"]] = node["label"]
        rows.append([node["id"], node["label"], node["acronym"], node["parent"], node["children"],
                     owner["module"], owner["version"], owner["runtime"], owner["source"],
                     node["dependencies"], node["status"]])
    sections = [table(["ID", "Nome", "Sigla", "Pai", "Filhos", "Módulo", "Versão", "Runtime",
                       "Fonte", "Dependências", "Estado"], rows)]
    additions = []
    for node in atlas["nodes"]:
        if node["id"] not in names:
            names[node["id"]] = node["label"]
            additions.append([node["id"], node["description"], node["parent"], node["inputs"],
                              node["outputs"], node["evidence"], node["layer"]])
    sections += ["### Complementos do Atlas no commit de G34",
                 table(["ID", "Contrato", "Pai", "Entradas", "Saídas", "Fonte", "Camada"], additions)]
    for view in atlas["views"]:
        lines = ["#### " + view["id"] + " · " + view["title"], "", "```mermaid", "flowchart LR"]
        ids = dict.fromkeys(item for path in view["paths"] for item in path)
        for item in ids:
            require(re.fullmatch("[a-z0-9_]+", item), item)
            label = names[item].replace('"', '#quot;')
            lines.append(f'  n_{item}["{label} ({item})"]')
        for path in view["paths"]:
            lines.append("  " + " --> ".join("n_" + item for item in path))
        sections.append("\n".join(lines + ["```"]))
    return "\n\n".join(sections)


def validate_links(path, body):
    for ref in re.findall(r'\]\(([^)]+)\)', body):
        target = (path.parent / unquote(ref.strip("<>"))).resolve()
        require(target.is_relative_to(ROOT) and (roadmap.evidence_exists(target) or target in GENERATED), f"{path.name} → {ref}")


def render(state):
    outputs = {ledger.TARGET: json.dumps(state, ensure_ascii=False, indent=2, sort_keys=True) + "\n"}
    for path in ledger.OUTPUTS:
        technical = "TECNICO" in path.name
        body = (SRC / ("tecnico.md.in" if technical else "executivo.md.in")).read_text(encoding="utf-8")
        if technical:
            body = body.replace("{{trees}}", trees(state)).replace("{{atlas}}", architecture(state))
        require("{{" not in body and ledger.MARK not in body, "Marcador inválido")
        body = body.rstrip() + "\n\n" + ledger.tables(state, technical) + "\n"
        validate_links(path, body)
        outputs[path] = body
    proofs = ledger.read(DIR / "G35_EVIDENCE.json")["outputs"]
    for path, body in outputs.items():
        require(hashlib.sha256(body.encode()).hexdigest() == proofs[ledger.location(path)], path.name)
    return outputs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--write", action="store_true")
    args = parser.parse_args()
    state = ledger.inventory()
    verify_sources(state)
    outputs = render(state)
    changed = [path for path, body in outputs.items() if not path.exists() or path.read_bytes() != body.encode()]
    if args.write:
        for path in changed:
            path.write_bytes(outputs[path].encode())
    print(json.dumps({"progress": state["progress"], "delta": [p.name for p in changed]}))
    if args.check and changed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
