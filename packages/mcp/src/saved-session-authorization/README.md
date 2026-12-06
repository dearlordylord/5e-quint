# Saved-session authorization

Keep saving optional and credential-free. Any future recovery mechanism must
remain optional and separate from that default; lost browser and client
authorization can leave saved games unrecoverable.

Keep Play Session and authorization state in separate SQLite databases.
Generate the deployment secret once, store it in protected environment
configuration, and keep it stable across releases. For local HTTPS development,
use a stable tunnel origin for the same public HTTP entrypoint.

Keep anonymous-user deletion disabled until deletion can cascade to saved Play
Sessions. Remove the `better-call@1.4.0` declaration patch after an upstream
release includes its optional OpenAPI `items` correction.
