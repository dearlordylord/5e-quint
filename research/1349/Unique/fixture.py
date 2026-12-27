"""Run from the root of 7fc1b91ee8. Extract the production readied Ray transaction cases without the archive corruption tests."""
from pathlib import Path
import subprocess
directory=Path(__file__).resolve().parent
src=Path("packages/battle-runtime/src")
lines=(src/"battle-runtime-readied-attack-transaction.test.ts").read_bytes().splitlines(True)
fixture=b"".join(b"".join(lines[first-1:last]) for first,last in [(6,151),(1041,1151),(1192,1266),(1360,1591)])
test=src/"unique.test.ts"
with test.open("xb") as output:
    output.write(fixture)
subprocess.run(["git","apply",str(directory/"fixture.diff")],check=True)
assert test.read_bytes()==(directory/"unique.test.ts.fixture").read_bytes()
