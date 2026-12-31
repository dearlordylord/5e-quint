# Future MBT runner lifecycle guard

The executed 0326 runner remains unchanged in its own archive. Its EXIT trap lost a function-local output path and did not capture an automatic final source guard.

This proposed replacement keeps task-prefixed variables in scope and captures final source identity, status and hashes under the MBT lock before release. It writes exits and the archive before printing output. Later inspection caught two validator references to an undefined expected-count variable; this proposal corrects both.

Local shell lifecycle smoke exits 0 for unchanged source and 37 for altered source, retaining before/after metadata and the original exit. Bash syntax validation passes. These smoke tests do not execute Quint or production replay. The corrected full runner has not yet run MBT.

The next actual qualification must use the corrected runner and preserve its own exact source guard. Smoke results add zero mechanic sets, transitions or MBT cases.
