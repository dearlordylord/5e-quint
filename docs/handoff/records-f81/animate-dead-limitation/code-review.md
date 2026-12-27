# Animate Dead limitation comments — independent CODE review

**ACCEPT**, comment-only scope. Inspected exact base `76c1147941c7ae4468d713f2fb9fc73692ad6b12` in `/tmp/igor-a-records-menu` and its one-file diff. Before SHA256 `f52ae83f0fdc44f71d9a86ef7ed9bc69809108298360a492d7840d01add04a45`; after `81210f0c4fdc2849151018432c98a2e771765eab35272e81facf95a49ffbcd69` independently rehashed. Removing only whole-line Dhall comments leaves exactly identical bytes, independently checked.

The header now correctly separates the animation menu (1 at slot3, +2 per higher slot) from reasserted control (4 at slot3, +2 per higher slot). The inline comment places the limitation beside `maxReassertPerCast = 4`: that scalar records the base-slot number and cannot represent the higher-slot formula. It does not claim the higher-slot control limit is implemented. The existing PARTIAL/caller distinction and 24-hour control cycle remain explicit. No count, schema, generated JSON, option, engine procedure or public behavior changed.

This is truthful disclosure of the existing representation limitation, not a fix or gameplay qualification. No tests/compiler/SDK/regeneration were run by this reviewer. Owner’s instruction to include the comment in the next overall Records regeneration is retained; no extra standalone campaign is requested. One independent nonauthor CODE role.
