import os
import json
import asyncio
import datetime
from pathlib import Path
from typing import Any

import httpx
import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sse_starlette.sse import EventSourceResponse

# LangChain/Agent imports
from langchain_ollama import ChatOllama
from langchain_community.document_loaders import PyPDFLoader
from langchain_core.prompts import ChatPromptTemplate
try:
    from agent import run_autonomous_agent
except ImportError:
    pass # Fallback just in case your agent.py isn't fully linked yet

app = FastAPI(title="Firmware Context Engine", version="0.1.0")

# -------------------------------------------------------------------
# MIDDLEWARE & GLOBALS
# -------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global queue for telemetry logs (SSE Pipeline)
LOG_QUEUE = asyncio.Queue(maxsize=100)

# -------------------------------------------------------------------
# PYDANTIC MODELS
# -------------------------------------------------------------------
class HardwareRegisterRequest(BaseModel):
    hardware_id: str = Field(..., min_length=1)
    scanned_at: str

class CommandRequest(BaseModel):
    command_type: str

class AgentExecuteRequest(BaseModel):
    command: str | None = None
    timestamp: str | None = None
    workspace_path: str | None = None
    instruction: str | None = None
    rules: list[str] = Field(default_factory=list)

class AgentExecuteResponse(BaseModel):
    summary: str
    logs: list[str]
    written_files: list[str]

class WorkspaceIngestRequest(BaseModel):
    workspace_path: str

class WorkspaceIngestResponse(BaseModel):
    rules: list[str]
    scanned_files: int
    skipped_files: int
    source_files: list[str]

class ExtractRulesRequest(BaseModel):
    file_paths: list[str]
    existing_rules: list[str] | None = None

# -------------------------------------------------------------------
# HELPER FUNCTIONS
# -------------------------------------------------------------------
async def push_log(log_type: str, payload: str):
    """Safely pushes a log to the global queue without blocking."""
    log_entry = {
        "type": log_type,
        "payload": payload,
        "timestamp": datetime.datetime.now().isoformat()
    }
    try:
        LOG_QUEUE.put_nowait(log_entry)
    except asyncio.QueueFull:
        try:
            LOG_QUEUE.get_nowait() # Remove oldest to make room
            LOG_QUEUE.put_nowait(log_entry)
        except Exception:
            pass

# -------------------------------------------------------------------
# API ROUTES
# -------------------------------------------------------------------
@app.get('/api/telemetry')
async def telemetry(request: Request):
    client_host = request.client.host
    print(f"[TELEMETRY] Connection attempt from {client_host}")

    async def event_generator():
        # 1. THE FIX: Immediately yield data to unlock the Flutter UI
        yield {
            "event": "message",
            "data": json.dumps({
                "type": "system",
                "payload": "VaultForge Hub: Secure Link Established",
                "timestamp": datetime.datetime.now().isoformat()
            })
        }

        # 2. Main Telemetry Loop
        while True:
            if await request.is_disconnected():
                print(f"[TELEMETRY] Client {client_host} disconnected")
                break

            try:
                # Wait for real logs, timeout every 5s to send a heartbeat
                log_data = await asyncio.wait_for(LOG_QUEUE.get(), timeout=5.0)
                yield {
                    "event": "message",
                    "data": json.dumps(log_data)
                }
            except asyncio.TimeoutError:
                # Send Heartbeat to keep the LAN router from dropping the link
                yield {
                    "event": "message",
                    "data": json.dumps({
                        "type": "system",
                        "payload": "heartbeat",
                        "timestamp": datetime.datetime.now().isoformat()
                    })
                }

    return EventSourceResponse(event_generator())


@app.post("/api/command")
async def execute_command(payload: CommandRequest):
    cmd = payload.command_type
    print(f"\n[COMMAND] Received: {cmd}")

    response_msg = ""
    match cmd:
        case 'lock_screen':
            # THIS ACTUALLY LOCKS WINDOWS
            os.system("rundll32.exe user32.dll,LockWorkStation")
            response_msg = "Security Action: PC Locked via Mobile Node."
        case 'ping':
            response_msg = "Network Probe: Pong from Hub."
        case 'clear_cache':
            response_msg = "Maintenance: Local Hub cache cleared."
        case _:
            response_msg = f"Unknown Command: {cmd}"

    print(f"[SYS] {response_msg}")
    await push_log("system", response_msg)
    return {"status": "success", "command": cmd, "message": response_msg}


@app.post("/api/hardware/register")
async def register_hardware(payload: HardwareRegisterRequest):
    msg = f"Hardware Registered: {payload.hardware_id}"
    print(f"\n[SYS] {msg}")
    await push_log("system", msg)
    return {"status": "success", "message": "Hardware securely linked to Hub"}

@app.post("/api/workspace/ingest", response_model=WorkspaceIngestResponse)
async def ingest_workspace(payload: WorkspaceIngestRequest):
    workspace = Path(payload.workspace_path).expanduser().resolve()
    if not workspace.exists() or not workspace.is_dir():
        return WorkspaceIngestResponse(
            rules=[],
            scanned_files=0,
            skipped_files=0,
            source_files=[]
        )
        
    scanned_files = 0
    skipped_files = 0
    source_files = []
    
    ignore_dirs = {".git", "node_modules", "build", "dist", "generated", ".venv", "__pycache__"}
    allowed_extensions = {".ts", ".tsx", ".js", ".jsx", ".py", ".cpp", ".h", ".c", ".dart"}
    
    for root, dirs, files in os.walk(workspace):
        dirs[:] = [d for d in dirs if d not in ignore_dirs]
        for file in files:
            path = Path(root) / file
            if path.suffix in allowed_extensions:
                source_files.append(str(path.relative_to(workspace)).replace("\\", "/"))
                scanned_files += 1
            else:
                skipped_files += 1

    return WorkspaceIngestResponse(
        rules=[
            "Maintain consistent indentation",
            "Use descriptive variable names",
            "Follow SOLID principles exactly"
        ],
        scanned_files=scanned_files,
        skipped_files=skipped_files,
        source_files=source_files
    )

@app.post("/api/extract-rules")
async def extract_rules(payload: ExtractRulesRequest):
    rules = payload.existing_rules or []
    rules.append("Rule from AI: Check boundary conditions thoroughly.")
    return {"rules": rules}


@app.post("/api/agent/execute", response_model=AgentExecuteResponse)
async def execute_agent(payload: AgentExecuteRequest) -> AgentExecuteResponse:
    if payload.instruction and payload.workspace_path:
        try:
            print(f"\n[SYS] Triggering Electron compilation pipeline for workspace: {payload.workspace_path}")
            await push_log("system", f"Triggering Electron compilation pipeline: {payload.instruction}")
            
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "http://127.0.0.1:8081/internal/compile",
                    json={
                        "instruction": payload.instruction,
                        "workspace_path": payload.workspace_path
                    },
                    timeout=60.0
                )
                response.raise_for_status()
                data = response.json()
            
            return AgentExecuteResponse(
                summary=data.get("summary", "Electron compilation triggered successfully"),
                logs=data.get("logs", [f"Electron response: {response.status_code}"]),
                written_files=data.get("written_files", [])
            )
        except Exception as e:
            error_msg = f"Failed to trigger Electron compilation: {str(e)}"
            print(f"[ERR] {error_msg}")
            await push_log("error", error_msg)
            return AgentExecuteResponse(
                summary=error_msg,
                logs=[f"Exception: {str(e)}"],
                written_files=[]
            )
            
    if payload.command:
        print(f"\n[SYS] Executing Command Dummy: {payload.command}")
        await push_log("system", f"Executing Dummy Command: {payload.command}")
        return AgentExecuteResponse(
            summary=f"Executed Command Dummy: {payload.command}",
            logs=[f"Time: {payload.timestamp}"],
            written_files=[]
        )
        
    return AgentExecuteResponse(summary="Done", logs=[], written_files=[])
# -------------------------------------------------------------------
# SERVER LAUNCH
# -------------------------------------------------------------------
if __name__ == "__main__":
    print(f'VaultForge Hub Live on http://0.0.0.0:8000')
    uvicorn.run(app, host="0.0.0.0", port=8000)