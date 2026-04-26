import os
import json
import asyncio
import datetime
from pathlib import Path
from typing import Any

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


@app.post("/api/agent/execute", response_model=AgentExecuteResponse)
async def execute_agent(payload: AgentExecuteRequest) -> AgentExecuteResponse:
    if payload.command:
        print(f"\n[SYS] Executing: {payload.command}")
        await push_log("system", f"Executing: {payload.command}")
        return AgentExecuteResponse(
            summary=f"Executed: {payload.command}",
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