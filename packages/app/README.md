# @dnd/app

From the workspace root:

```sh
pnpm --filter @dnd/app dev
```

[Routes and page composition](src/entry.tsx) own the UI entry points. Configure
`VITE_ADMIN_MIRROR_URL` for the [MCP Admin Mirror](../mcp/README.md).

Derive Character Sheet capacities through the
[runtime projection](src/components/character-creation/characterCreationRuntime.ts);
keep stored play state and selections separate from derived capacities.
