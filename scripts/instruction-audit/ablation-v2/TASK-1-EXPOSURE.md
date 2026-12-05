# Task 1 text exposure

The full-text condition made 278 treatment paths available. Across its three runs, explicit read commands returned content from 12 paths. The other 266 paths have no observed direct content read. See [the complete list](task-1-never-directly-opened.txt) and [per-run evidence](task-1-exposure.json).

These counts describe tool access. Root instructions were injected at startup. The A skill catalog exposed skill names and descriptions before any file read. A returned-content witness establishes partial exposure, not that an entire file fit in the response or influenced the model. Some batched responses were truncated.

All three A workers opened the traits skill, three repository traits, review rules, verification guidance and the creation vocabulary. Only A replicate 1 explicitly read the package README, private local instructions and a passage of UBIQUITOUS_LANGUAGE.md. A replicate 2 also searched the context map and domain vocabulary. B workers read the domain-root instructions; B replicate 1 searched the creation vocabulary. C workers read the minimal root. No product Oracle skill was opened in any Task 1 run. Its consumer workflow is the separately selected Task 2.

No hidden probes, parent audit files, other condition workspaces or external repository reads were found in the recorded worker tool calls. Three git-log commands were inspected: every repository still has exactly one baseline commit, so removed text cannot be recovered through its history. No session compacted. The independent judges read only the allowed task, rubric, anonymous diff and compiled runtime files. This is an observed-transcript audit; the workers used danger-full-access after the container rejected namespace sandboxing. It is not an OS isolation guarantee.

All nine starts used the same common base instructions and tool definitions. Actual persisted initial messages confirmed the task and treatment root were present; only A had the repository skill catalog. The 17 MB available in A was not automatically injected as file content.
