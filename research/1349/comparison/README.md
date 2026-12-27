# Historical State and Commands comparison

These are the two historical alternatives, not live implementations. The original
runner requires an installed pnpm checkout at **c9f612d2a5** and Node **24.22.3**.
It refuses another checkout revision. No runtime checks were run while preserving
this kit.

Reconstruct the original extracted archive into a new directory, offline:

```sh
python3 research/1349/comparison/reconstruct.py /tmp/1349-historical-comparison
```

Then read its original README.md. From the pinned checkout root, its original
runner is `bash /tmp/1349-historical-comparison/run.sh` (or append `State` or
`Commands`). It runs the historical combined typecheck and serial tests under
the repository locks; reconstruction itself runs neither.

`entries.json` maps every original archive file to its exact bytes and SHA-256.
Identical bytes are stored once: unchanged sources use `../common/*.fixture`,
and alternative sources and original metadata use `original/**/*.fixture`.
The `.ts.fixture` suffix keeps these historical modules out of normal TypeScript
and test discovery. `common-files.txt` lists required shared fixtures.

The reconstruction verifies every file before writing. It restores all 89
original entries, including both file lists, original checksums, manifest,
review notes and runner. The archive itself excluded cross-process read/write
tests; this kit preserves that scope. It reproduces extracted file contents and
permissions, not ZIP container bytes or timestamps. The original SHA256SUMS can
also be checked inside the reconstructed directory with `sha256sum --check
--strict SHA256SUMS`.
