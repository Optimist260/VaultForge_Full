import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from langchain_core.prompts import ChatPromptTemplate
from langchain_ollama import ChatOllama

IGNORE_DIRS = {".git", "build", "generated"}
MAX_READ_CHARS = 24000
MAX_TOOL_STEPS = 10


@dataclass
class AgentState:
    workspace_path: str
    instruction: str
    rules: list[str]
    logs: list[str] = field(default_factory=list)
    written_files: list[str] = field(default_factory=list)
    observations: list[str] = field(default_factory=list)


def _resolve_workspace(workspace_path: str) -> Path:
    workspace = Path(workspace_path).expanduser().resolve()
    if not workspace.exists() or not workspace.is_dir():
        raise ValueError(f"Workspace path is invalid: {workspace_path}")
    return workspace


def _resolve_within_workspace(workspace: Path, relative_path: str) -> Path:
    candidate = (workspace / relative_path).resolve()
    if workspace == candidate:
        return candidate

    if workspace not in candidate.parents:
        raise ValueError("Path escapes the workspace sandbox")

    return candidate


def list_directory_tool(workspace: Path, relative_path: str = ".") -> dict[str, Any]:
    target = _resolve_within_workspace(workspace, relative_path)
    if not target.exists() or not target.is_dir():
        raise ValueError(f"Directory does not exist: {relative_path}")

    entries: list[dict[str, str]] = []
    for child in sorted(target.iterdir(), key=lambda item: item.name.lower()):
        if child.name in IGNORE_DIRS:
            continue
        child_type = "dir" if child.is_dir() else "file"
        rel = str(child.relative_to(workspace)).replace("\\", "/")
        entries.append({"name": child.name, "path": rel, "type": child_type})

    return {
        "path": str(target.relative_to(workspace)).replace("\\", "/") if target != workspace else ".",
        "entries": entries,
    }


def read_file_tool(workspace: Path, relative_path: str) -> dict[str, Any]:
    target = _resolve_within_workspace(workspace, relative_path)
    if not target.exists() or not target.is_file():
        raise ValueError(f"File does not exist: {relative_path}")

    content = target.read_text(encoding="utf-8", errors="ignore")
    truncated = False
    if len(content) > MAX_READ_CHARS:
        content = content[:MAX_READ_CHARS]
        truncated = True

    return {
        "path": str(target.relative_to(workspace)).replace("\\", "/"),
        "content": content,
        "truncated": truncated,
    }


def write_file_tool(workspace: Path, relative_path: str, content: str) -> dict[str, Any]:
    generated_root = (workspace / "generated").resolve()
    generated_root.mkdir(parents=True, exist_ok=True)

    normalized_relative = str(relative_path).strip().replace("\\", "/")
    if normalized_relative.startswith("./"):
        normalized_relative = normalized_relative[2:]
    if normalized_relative.startswith("generated/"):
        normalized_relative = normalized_relative[len("generated/") :]

    if not normalized_relative:
        raise ValueError("write_file requires a relative path")

    if Path(normalized_relative).is_absolute():
        raise ValueError("write_file is sandboxed to generated/")

    target = (generated_root / normalized_relative).resolve()

    # Verify target is within generated_root; use common() to handle path comparison robustly
    try:
        target.relative_to(generated_root)
    except ValueError:
        raise ValueError("write_file is sandboxed to generated/")

    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")

    return {
        "path": str(target.relative_to(workspace)).replace("\\", "/"),
        "bytes_written": len(content.encode("utf-8")),
    }


def _safe_json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=True)


def _extract_json_dict(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw

    if not isinstance(raw, str):
        raise ValueError("Agent model returned non-text output")

    text = raw.strip()
    candidates: list[str] = [text]

    if text.startswith("```"):
        stripped = text
        stripped = stripped.removeprefix("```json").removeprefix("```")
        stripped = stripped.removesuffix("```").strip()
        if stripped:
            candidates.append(stripped)

    block = None
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        block = text[start : end + 1]
    if block:
        candidates.append(block)

    for candidate in candidates:
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            continue

    raise ValueError("Agent model did not return valid JSON")


def _build_system_prompt(rules: list[str]) -> str:
    normalized_rules = [rule.strip() for rule in rules if isinstance(rule, str) and rule.strip()]
    if not normalized_rules:
        normalized_rules = ["Preserve existing project style and conventions."]

    rendered_rules = "\n".join(f"- {rule}" for rule in normalized_rules)

    return (
        "You are an autonomous coding agent working inside a local project workspace.\n"
        "You must discover what to change using tools before writing files.\n"
        "Use this response JSON schema exactly:\n"
        "{\"tool\":\"list_directory|read_file|write_file|final\",\"args\":{...},\"content\":\"...\",\"summary\":\"...\"}\n"
        "Rules to obey:\n"
        f"{rendered_rules}\n"
        "Hard constraints:\n"
        "- Only use list_directory and read_file to inspect workspace.\n"
        "- Only use write_file to produce outputs in generated/. Provide paths relative to generated/ (for example, src/module.cpp), never an absolute path and never prefix generated/.\n"
        "- Never request paths outside workspace.\n"
        "- Keep edits focused on the user instruction.\n"
    )


def _build_human_prompt(state: AgentState, workspace: Path) -> str:
    observations = state.observations[-5:]
    obs_text = "\n".join(f"- {item}" for item in observations) if observations else "- none"

    return (
        f"Workspace path: {workspace}\n"
        f"User instruction: {state.instruction}\n"
        "Recent observations:\n"
        f"{obs_text}\n"
        "Decide one next action."
    )


def run_autonomous_agent(workspace_path: str, instruction: str, rules: list[str]) -> dict[str, Any]:
    workspace = _resolve_workspace(workspace_path)
    state = AgentState(workspace_path=str(workspace), instruction=instruction.strip(), rules=rules)

    if not state.instruction:
        raise ValueError("Instruction cannot be empty")

    llm = ChatOllama(model="mistral", temperature=0.0, format="json", num_predict=320, keep_alive="10m")
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", "{system_prompt}"),
            ("human", "{human_prompt}"),
        ]
    )
    chain = prompt | llm

    for _step in range(MAX_TOOL_STEPS):
        response = chain.invoke(
            {
                "system_prompt": _build_system_prompt(state.rules),
                "human_prompt": _build_human_prompt(state, workspace),
            }
        )

        payload = _extract_json_dict(response.content if hasattr(response, "content") else response)
        tool = str(payload.get("tool", "")).strip()
        args = payload.get("args") if isinstance(payload.get("args"), dict) else {}
        content = str(payload.get("content", "")).strip()

        if tool == "list_directory":
            rel = str(args.get("path", "."))
            output = list_directory_tool(workspace, rel)
            state.logs.append(f"list_directory: {rel}")
            state.observations.append(f"list_directory({rel}) -> {_safe_json(output)}")
            continue

        if tool == "read_file":
            rel = str(args.get("path", "")).strip()
            if not rel:
                state.observations.append("read_file missing path")
                state.logs.append("read_file: missing path")
                continue
            output = read_file_tool(workspace, rel)
            state.logs.append(f"read_file: {rel}")
            state.observations.append(f"read_file({rel}) -> {_safe_json(output)}")
            continue

        if tool == "write_file":
            rel = str(args.get("path", "")).strip()
            file_content = content if content else str(args.get("content", ""))
            if not rel:
                state.observations.append("write_file missing path")
                state.logs.append("write_file: missing path")
                continue
            output = write_file_tool(workspace, rel, file_content)
            state.logs.append(f"write_file: {output['path']}")
            state.written_files.append(output["path"])
            state.observations.append(f"write_file({rel}) -> {_safe_json(output)}")
            continue

        if tool == "final":
            summary = str(payload.get("summary") or "Agent command complete.")
            state.logs.append(summary)
            return {
                "summary": summary,
                "logs": state.logs,
                "written_files": list(dict.fromkeys(state.written_files)),
            }

        state.logs.append("Model returned unknown tool; requesting another step.")
        state.observations.append(f"unknown_tool -> {_safe_json(payload)}")

    timeout_summary = "Agent stopped after max planning steps."
    state.logs.append(timeout_summary)
    return {
        "summary": timeout_summary,
        "logs": state.logs,
        "written_files": list(dict.fromkeys(state.written_files)),
    }
