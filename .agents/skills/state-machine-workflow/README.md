# Explicit task-controller workflows

This experimental CLI records and checks transitions for a selected local workflow. Its
viewer only inspects state; opening it does not authorize or execute work. The
project skill is no longer automatically discoverable. Existing stores and the
manual CLI remain available.

This is a standalone Node 24 package outside the root pnpm workspace. Install
its pinned dependencies separately, then use an explicit CLI directory:

```sh
pnpm --dir .agents/skills/state-machine-workflow install --ignore-workspace --frozen-lockfile
node .agents/skills/state-machine-workflow/run.mjs machine --help
node .agents/skills/state-machine-workflow/run.mjs machine SOURCE.sqlite inspect INSTANCE
node .agents/skills/state-machine-workflow/run.mjs migrate describe SOURCE.sqlite INSTANCE
```

Stores bind mutations to a runtime digest that includes the CLI. Even an output
format change can require migration. An older store remains inspectable; use its
matching old runtime to stop it if needed, rather than bypassing that binding.

Migration requires a stopped source and a new destination. Review the old and new
control meanings and the described `sourceRuntime`, `sourceDefinitionHash`, and
`sourceRevision` before writing the migration plan, including its `reason`.

```sh
node .agents/skills/state-machine-workflow/run.mjs migrate SOURCE.sqlite NEW_DESTINATION.sqlite INSTANCE PLAN.json
```

Keep the original database. Inspect the new instance's state, facts, and
operations; reconcile unknown external outcomes against actual artifacts before
resuming under the existing authorization. Revision and digest checks establish
binding, not the truth of submitted evidence or permission for external effects.
