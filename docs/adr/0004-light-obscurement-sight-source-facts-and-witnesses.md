# Separate durable sources from table-supplied sight

Battle Runtime stores durable facts about light emitters and obscurement sources.
The Table supplies cover and directional sight when a rule asks for those
observations. A persistent pairwise sight cache would duplicate the Table's
answers and become stale as the scene changes. A single visibility field would
merge different rules that special senses can affect differently.

A Runtime Hole identifies the question and any rule-derived requirement. Its fill
supplies the observation; Battle Runtime applies the mechanical consequence.
A geometry engine inside the runtime would move map adjudication across that
boundary.

The [spatial modeling frontier](../../ARCHITECTURE.md#spatial-modeling-frontier)
owns the current boundary. The original list of deferred senses is omitted
because later implementations changed their coverage.
