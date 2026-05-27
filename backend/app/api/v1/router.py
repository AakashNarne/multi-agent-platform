from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import agents, health, runs, tools

api_router_v1 = APIRouter()
api_router_v1.include_router(health.router)
api_router_v1.include_router(agents.router)
api_router_v1.include_router(runs.router)
api_router_v1.include_router(tools.router)
