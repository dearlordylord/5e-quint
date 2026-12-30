#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/port/port.py --generate
lake build +OracleRun:olean
lake env lean -DwarningAsError=true oracle/StableTurnContract.lean
python3 oracle/test_dice_inputs.py DiceInputs.test_group_partition_fixed_and_empty_contract
