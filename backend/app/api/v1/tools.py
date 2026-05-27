from __future__ import annotations

from fastapi import APIRouter

from app.schemas.tool import ToolSchema
from app.tools import list_tools

router = APIRouter(prefix="/tools", tags=["tools"])


@router.get("", response_model=list[ToolSchema])
async def list_registered_tools() -> list[ToolSchema]:
    return [
        ToolSchema(name=t.name, description=t.description, parameters=t.parameters)
        for t in list_tools()
    ]
