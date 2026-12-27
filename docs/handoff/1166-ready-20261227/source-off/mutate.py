import pathlib,sys,hashlib
E=pathlib.Path("/srv/evidence/igor-a-1166-cda-sourceoff-v1");p=pathlib.Path("packages/character-battle-runtime/src/battle-feature-prepared-spell-accesses.ts")
b=(E/'original.ts').read_bytes();assert hashlib.sha256(b).hexdigest()=='fe2f20c30bfcaee84e1b9f31c39523ded41df18a0b05dfcc3db267d2000ba530'
if sys.argv[1]=='omit':
 assert p.read_bytes()==b
 old=b'(unit.mechanics.family === "passive" ||\n      unit.mechanics.family === "chosen_prepared_spell_access")'
 assert b.count(old)==1
 p.write_bytes(b.replace(old,b'unit.mechanics.family === "passive"'))
 assert hashlib.sha256(p.read_bytes()).hexdigest()=='7d2a5b1691729b868bd91e203ba57bbf68a683ea836eabe38d97e8b7e8978333'
else:p.write_bytes(b)
