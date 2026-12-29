# Single-source Core qualification on 5155

Frozen source is `5155aac409cfbcef955189422829d5b5f22e28ce`, tree `bde12040ebe221c30839cc9e28a5b439d5cc711a`, on `1349-core-nonhit-scoped-move`. It combines EA with the independently reviewed MCP test strengthening and has exactly the b1ba tree. Surface Creation and the later sight experiment remain separate.

The [actual Rust bridge](mbt/README.md) passes all 54 trace/replay cases on this source, with initialization and 16 transitions in the scoped non-hit case. Independent receipt review confirms final identity, clean state and the 6,739 selected source-file hashes under the MBT lock. This repairs the automatic finish-guard gap in the earlier 0326 checkpoint.

The original MCP 44-case lane, Runtime 30-file lane with nine repeated fixture commands, and two full regenerations are not yet qualified here. Their server jobs continue after client transport interruption; no retry or automatic output pull is used. Earlier passes on other commits are not credited to this source. The repeated fixture commands must retain the known Spark failure separately from their process exits.

This checkpoint adds zero mechanic sets or shared depth. It does not authorize production switching, family migration, public acquisition or mixed collection mechanics. Production stays native.
