# Does the offered response retain the Ray's damage result?

At `fcfb506031aebb2513c9e61720749ce0a42e0a49` with Runtime from
`5cb133654af6f54a826625909919193ce7184e40`, the strengthened Quint comparison
passed the same five-step Rust replay. It read the damage result from the
current Runtime interrupt. The initial Ray question still retained the
Druid's Spike Growth damage. The open Rebuke, restoration and refusal each
retained Wizard → Fighter, 4 Cold damage, 4 HP lost and a hit. The result
was absent after the reply closed the response and after End Turn.
[Clean ARM log](clean-arm.log) · [Reach](clean-reach.jsonl)

The control swapped source and target only in the Ray's recorded damage
result. The source and target used to offer the Reaction and the actual HP
change stayed the same. The same replay stopped at the first Ray damage
answer. It still reported the Fighter's Rebuke offer and 14 HP, but the
record showed Fighter → Wizard. The only mismatched fields were source and
target. Restore, refusal, decline and End Turn were unexecuted in the control.
[Source patch](metadata-swap.diff) · [Control ARM log](swapped-arm.log)

Both runs used ARM Node 24.22.3 and the
[baseline command](../core-caller-baseline/README.md#reproduce) with Rust,
seed 1349, one trace and one sample. The control patch was applied and
removed in the isolated ARM checkout. Its
[reach file](swapped-reach.jsonl) is empty because the replay stopped at the
assertion. The original [early read control](../core-caller-baseline/README.md)
and the [first full candidate comparison](../core-caller-candidate/README.md)
remain receipts for their recorded revisions.
