# Pinned Downfallx SRD defect evidence

The [original defect index](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/docs/research/srd-5.2.1-downfallx-defect-index.md)
retains exact upstream links, local correction claims and physical PDF pages for
DX-001–007. Findings concern Downfallx commit
`1b4b99dcb786cdd1a2fb26f8acec1551191f1ca4`, not an exhaustive upstream audit or
current upstream state. Local corrections do not imply upstream changes. Pony,
Giant Octopus and the retired PDF-generated candidate are separate comparisons,
not Downfallx findings.

The [four-version extraction study](https://github.com/dearlordylord/5e-quint/blob/73d7acf98eec024d841f7f9f86c1e8f6a64f95b5/docs/research/srd-5.2.1-downfallx-comparison.md)
explains why the former generator was retired despite improving its own quality
metric. Its comparative results and metric limitations are historical evidence,
not a current corpus fidelity certificate.

[The verifier](../../scripts/srd521/verify.mjs) and
[table-layout evaluator](../../scripts/srd521/table-layout.mjs) own current
Telekinesis text admission, selected PDF/text assertions and recognized HTML
layout checks. The pinned PDF identity belongs to
[pdf-source.json](../../scripts/srd521/pdf-source.json); these checks are reached
through the existing conditional Quality workflow.
They do not prove every numeric value, full page transcription, upstream tree
absence, arbitrary HTML fidelity or runtime support.

## Unresolved exact-correction acceptance

The original DX-002–005 correction claims retain these independent acceptance
requirements; this prose cleanup does not qualify them:

- **DX-002, Ancient Red Dragon:** separate ability labels, scores, modifiers and
  saving throws. PDF physical page 319 gives STR `30 / +10 / +10`, DEX
  `10 / +0 / +7`, CON `29 / +9 / +9`.
- **DX-003, Remorhaz:** separate the shifted/combined ability cells. PDF physical
  page 319 gives STR `24 / +7 / +7`, DEX `13 / +1 / +1`, CON `21 / +5 / +5`.
- **DX-004, Will-o’-Wisp:** preserve STR score `1`, not the upstream shifted `-5`.
  The ability row on physical page 342 gives STR `1 / -5 / -5`, DEX
  `28 / +9 / +9`, CON `10 / +0 / +0`; the stat block starts on page 341.
- **DX-005:** the complete legal-page transcription from physical PDF page 1
  belongs in the local corpus. A legal-grant phrase assertion does not prove
  full-page fidelity. The historical claim that the pinned upstream rules tree
  lacks this page is distinct from its README attribution/license discussion.

The acceptance sources are the [official PDF](../../.references/SRD_CC_v5.2.1.pdf),
[local monster corpus](../../.references/srd-5.2.1/monsters-A-Z.md) and
[local legal page](../../.references/srd-5.2.1/legal.md). General corpus overlap,
layout validity and Surface projection parity do not establish these exact
PDF-to-source corrections. No new game-rule interpretation or enforcement is
introduced here.
