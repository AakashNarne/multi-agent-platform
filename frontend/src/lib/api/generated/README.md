# Generated API types

`schema.ts` in this directory is **generated** from the backend's OpenAPI document. **Do not hand-edit.**

Regenerate:

```bash
# Backend must be running at NEXT_PUBLIC_API_URL (default http://localhost:8000).
pnpm generate
```

The regenerated file is then consumed by `openapi-fetch` in `../client.ts`. If you need a new field, change the FastAPI Pydantic schema and rerun `pnpm generate`.
