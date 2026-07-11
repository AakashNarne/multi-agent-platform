from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import (
    admin,
    agent_config,
    agents,
    assistant,
    billing,
    health,
    licenses,
    listings,
    metrics,
    orders,
    runs,
    templates,
    tools,
    triggers,
    workflows,
)

api_router_v1 = APIRouter()
api_router_v1.include_router(metrics.router)
api_router_v1.include_router(health.router)
api_router_v1.include_router(agents.router)
api_router_v1.include_router(agent_config.router)
api_router_v1.include_router(assistant.router)
api_router_v1.include_router(templates.router)
api_router_v1.include_router(runs.router)
api_router_v1.include_router(tools.router)
api_router_v1.include_router(workflows.router)
api_router_v1.include_router(workflows.ws_router)
api_router_v1.include_router(triggers.router)
api_router_v1.include_router(triggers.scheduler_router)
api_router_v1.include_router(listings.router)
api_router_v1.include_router(orders.router)
api_router_v1.include_router(billing.router)
api_router_v1.include_router(licenses.router)
api_router_v1.include_router(admin.router)
