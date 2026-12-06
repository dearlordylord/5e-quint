# Verification input and evidence gaps

Checks must admit every input their contract covers, including relevant
untracked, ignored, generated, installed, or external inputs. Read tracked files
from the working tree so unstaged edits remain visible. Keep probe output outside
admitted source inputs and retain clean-worktree admission where required.

Before declaring implementation ready for integration, run
`pnpm typecheck:affected --base <base-revision>` against a base preceding the
implementation changes. This caller protocol is not enforced by the command
itself and does not replace final combined qualification.

## Reuse Past A Successful Stage

Reuse a passed stage only when its relevant source, generated artifacts,
configuration, dependencies, external inputs and session preconditions remain
unchanged. Commit identity alone does not determine manual reuse. Automated
source receipts conservatively include HEAD; they do not certify the other inputs.

Combined acceptance must cover every required scope with passing evidence and
no failed or unexecuted obligation. A focused rerun proves only its own scope;
never relabel the original failed milestone as a passing full run.
