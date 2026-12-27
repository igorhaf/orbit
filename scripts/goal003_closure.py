"""Consolidar provas dos donos em G35, sem promover estados nem executar serviços."""
import argparse
import hashlib
import json
import subprocess
from collections import Counter
from pathlib import Path

import roadmap

ROOT = roadmap.ROOT
DIRECTORY = ROOT / roadmap.M["policy"]["checkpoint_path"]
TARGET = DIRECTORY / "G35_REQUIREMENTS_EVIDENCE.json"
MATRIX = DIRECTORY / "G33_EVIDENCE.json"
REF = ROOT / "workspace/app/apps/web/public/architecture-registry.json"
OUTPUTS = {
    ROOT / "Data Doc/GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md": "Parecer técnico",
    ROOT / "Data Doc/GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md": "Resumo para acompanhamento",
}
MARK = "## Inventário determinístico por etapa"
STOP = "<!-- end:goal003:ledger -->"


def sha(file):
    return hashlib.sha256(roadmap.evidence_bytes(file)).hexdigest()


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def location(path):
    return path.resolve().relative_to(ROOT).as_posix()


def git(*args):
    return subprocess.check_output(["git",*args],cwd=ROOT,encoding="utf-8").strip()


def linked(receipt, name):
    path = Path(name)
    if not roadmap.evidence_exists(path):
        path = receipt.parent / path.name
    if not roadmap.evidence_exists(path):
        raise FileNotFoundError(path)
    return path


def inventory():
    if not __debug__:
        raise ValueError("Execute com Python sem -O para verificar as invariantes da matriz.")
    source = read(MATRIX)
    cuts = source["inventory"]["sources"]
    gates = source["checks"]
    mapping = source["inventory"]["criteria"]
    assert set(gates) == set(mapping) == set(roadmap.G["G33"]["tests"])
    assert set(cuts) == set(roadmap.G) - {"G33","G34","G35"}
    assert len(gates) == roadmap.M["test_count"]
    tracked = [MATRIX, REF, Path(__file__), ROOT/"roadmap/manifest.json",
               ROOT/"roadmap/MATRIZ_ACEITE.md", ROOT/"Data Doc/GOAL_001_COVERAGE_MATRIX.json"]
    rows, validation = [], {}
    for owner, contract in roadmap.G.items():
        checkpoint = roadmap.checkpoint_file(DIRECTORY,owner)
        facts = read(checkpoint)
        final = owner == "G35"
        if owner in cuts:
            assert sha(checkpoint) == cuts[owner]["sha256"], owner
        entry = {"id":owner, "title":contract["title"]}
        for field in ("model","model_id","effort","speed"):
            entry[field]=facts[field]
        entry.update(status=facts["status"], checkpoint=location(checkpoint),
                     report=location(linked(checkpoint,facts["report"])),
                     baseline=facts["baseline"], blockers=facts["blockers"])
        actual = {test["id"]:test for test in facts["tests"]}
        assert set(contract["tests"]) <= set(actual), owner
        entry["criteria"] = [
            {key:actual[test][key] for key in ("id","type","status","reason","evidence") if key in actual[test]}
            for test in contract["tests"]
        ]
        entry["files"] = sorted(set(facts["files"]))
        if not final:
            tracked.extend([checkpoint,ROOT/entry["report"]])
            entry["receiptCommit"] = git("log","-1","--format=%H","--",location(checkpoint))
            assert entry["receiptCommit"]
            if entry["status"] in roadmap.GOOD:
                assert not entry["blockers"]
        else:
            # O recibo do agregador referencia o ledger. O hash dele fecharia um ciclo.
            validation[owner] = {k:entry[k] for k in ("id","status","criteria","blockers","baseline")}
            entry["receiptCommit"] = None
        rows.append(entry)
    blocked = sorted(key for key, item in gates.items() if item["status"]=="blocked")
    counts = Counter(row["status"] for row in rows)
    passed = sum(item['status']=='pass' for item in gates.values())
    accepted = sum(row["status"] in roadmap.GOOD for row in rows)
    assert len(rows)==len(roadmap.G)
    assert all(value["status"] in roadmap.REVIEWED for value in rows)
    final = next(item for item in rows if item["id"]=="G35")
    if final["status"] in roadmap.GOOD:
        if blocked or accepted!=len(rows) or any(t["status"]!="pass" for t in final["criteria"]):
            raise ValueError("G35 exige a matriz e as dependências de fechamento.")
    checked = [row for row in rows if row["status"] in roadmap.GOOD]
    credits = sum(roadmap.G[row["id"]]["reference_credits"] for row in checked)
    total = sum(goal["reference_credits"] for goal in roadmap.G.values())
    receipt = {location(path):sha(path) for path in sorted(set(tracked))}
    root = rows[-1]["baseline"][0]["commit"]
    return {"schemaVersion":1,"program":"GOAL 003 consolidado / handoff GOAL 004",
            "revision":roadmap.M["revision"],"baseline":root,
            "sourceHashes":receipt,"totals":dict(sorted(counts.items())),
            "progress":{"acceptedSteps":accepted,"steps":len(rows),"percent":round(100*accepted/len(rows),1),
                        "acceptedCredits":credits,"totalCredits":total,"creditPercent":round(100*credits/total,1),
                        "matrixAccepted":passed,"matrixTotal":len(gates),"pending":blocked},
            "goals":rows, "gateCriteria":gates,"aggregateDecision":validation,
            "limitations":["Os proprietários preservam o escopo de cada prova.",
                "A matriz de G33 pode aceitar um critério cujo responsável anterior tem outras pendências.",
                "O recibo do próprio G35 fica fora de sourceHashes para manter a reprodução determinística.",
                "O commit do recibo aponta para o último registro de evidência, inclusive a importação de acervo. Não equivale a uma tag publicada."]}


def cell(v):
    return str(v).replace("|","&#124;").replace("\n"," ").strip()


def tables(state, technical):
    lines = [MARK, "", "Os nomes de etapas apontam para os relatórios dos responsáveis. "
             "O hash é o commit que registrou o recibo. No acervo histórico, pode corresponder à consolidação.",
             "", "| Etapa | Entrega e evidência | Estado | Registro Git |",
             "|---|---|---|---|"]
    for row in state["goals"]:
        ref = row["receiptCommit"]
        trace = f"`{ref[:10]}`" if ref else "este corte"
        link = row["report"].removeprefix("Data Doc/").replace(" ","%20")
        lines.append(f"| {row['id']} | [{cell(row['title'])}]({link}) | {cell(row['status'])} | {trace} |")
    if technical:
        lines.extend(["", "### Matriz de aceite por ID", "",
                      "Escopo do titular e da regressão G33. Os limites deste aceite, os deltas e as pendências de G35 ficam discriminados no capítulo de validação.",
                      "", "| ID | Resultado | Modo | Registro |", "|---|---|---|---|"])
        for key,check in sorted(state["gateCriteria"].items()):
            lines.append(f"| {key} | {check['status']} | {check['type']} | {cell(check['reason'])} |")
        lines.extend(["", "### Contrato dos componentes", "",
                      "O arquivo JSON versionado no Workspace contém a hierarquia, a proveniência, as regras, os consumidores e o histórico. O campo evidence em cada nó localiza sua fonte.",
                      "", "| Componente | Responsabilidade | Entrada | Saída | Evidência |", "|---|---|---|---|---|"])
        registry = read(REF)
        for node in registry["nodes"]:
            io = node["interface"]
            lines.append("| "+" | ".join(cell(part) for part in
                (node["id"], node["responsibility"], io["input"], io["output"], node["evidence"]))+" |")
        lines.extend(["", "### Visões canônicas e as jornadas anexas", "",
                      "Sequências extraídas da projeção cuja igualdade com o registro foi conferida em P15."])
        for view in registry["views"]:
            lines.extend(["", "#### "+view["title"], ""])
            lines.extend("- "+" → ".join(route) for route in view["paths"])
    return "\n".join([*lines, "", STOP])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    flags = parser.add_mutually_exclusive_group()
    flags.add_argument("--write",action="store_true",help="Gravar inventário e blocos demarcados de G35.")
    flags.add_argument("--check",action="store_true",help="Verificar os três arquivos sem escrever.")
    args = parser.parse_args()
    state = inventory()
    outputs = {TARGET:json.dumps(state,ensure_ascii=False,indent=2,sort_keys=True)+"\n"}
    for path in OUTPUTS:
        old = roadmap.evidence_bytes(path).decode("utf-8")
        if old.count(MARK)!=1 or old.count(STOP)!=1 or old.index(MARK)>=old.index(STOP):
            raise ValueError(f"Seção ausente ou repetida em {path.name}")
        outputs[path] = old[:old.index(MARK)] + tables(state, "TECNICO" in path.name) + old[old.index(STOP)+len(STOP):]
    changed = [location(path) for path,body in outputs.items() if roadmap.evidence_bytes(path)!=body.encode()]
    if args.write:
        for path,body in outputs.items():
            if location(path) in changed:
                path.write_text(body, encoding="utf-8")
    print(json.dumps({"progress":state["progress"],"totals":state["totals"],"delta":changed},ensure_ascii=False))
    if args.check and changed:
        raise SystemExit(1)


if __name__=="__main__":
    main()
