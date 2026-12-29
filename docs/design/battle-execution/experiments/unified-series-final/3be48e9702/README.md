# Four unchanged fixture series on 3be48e9702

All four original runners exit zero on exact `3be48e97026a238354890e0de29fb355a39c3d24`, tree `9a912220afafe93b2064ebfdfce61892e3bfe47f`. Every raw log matches e04 byte for byte. [Exit codes](exitcodes.txt), [comparisons](comparison.txt), [dispatch](dispatch.log) and [source manifest](source-manifest.json.gz) are retained. Before/after manifests matched; one compressed copy holds their common bytes. Source status is clean before and after.

The repeated configured sets remain 32/32 fully passing for ordered hit and 5/6 for primitives. Pressure retains 11,160 executions and 133 dialogues across 24 used-behavior sets. The older curated boundaries retain 41 trials over four configured sets. These measurements are not additive distinct-set counts. Spark still gives 14 HP instead of 18 after restoration and rename, and fresh caller-supplied identity can repeat damage. Process exit 0 records expected comparisons, not a repaired Spark.

This series adds zero sets, depth or closed failures. The newer Aura/Shield and replacement experiments are not included in these unchanged four logs. [The runner](run.sh) changes only the output path to ignored `.audit/1349-final-3be-series`, preserving the original commands and ordinary broad lock. Node 24.20.0 ran locally in the Mac-hosted Linux container. No offload was used.
