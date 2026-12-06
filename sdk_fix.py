import re,sys
# usage: sdk_fix.py file line [line...]  -- transform requireHole(resolveBattleSubject({...}), "rolledDice") starting at given lines
p=sys.argv[1]; lines=[int(x) for x in sys.argv[2:]]
src=open(p).read()
starts=[]
offs=[0]
for l in src.split('\n'): offs.append(offs[-1]+len(l)+1)
for ln in sorted(lines, reverse=True):
    i=src.index('requireHole(', offs[ln-1])
    j=src.index('resolveBattleSubject({', i)
    # find matching close of the object
    k=j+len('resolveBattleSubject(')
    depth=0
    m=k
    while True:
        c=src[m]
        if c in '({[': depth+=1
        elif c in ')}]':
            depth-=1
            if depth==0: break
        m+=1
    obj=src[k:m+1]
    rest=src[m+1:]
    mm=re.match(r'\),\s*"rolledDice",?\s*\)', rest)
    assert mm, (ln, rest[:80])
    obj2=re.sub(r'(\s)fills:', r'\1prefixFills:', obj, count=1)
    if obj2==obj:
        obj2=obj.replace(' fills ', ' prefixFills: fills ').replace(', fills }', ', prefixFills: fills }').replace('\n'+' '*0,'\n')
    assert 'prefixFills' in obj2, obj
    src=src[:i]+'attackDamageUsesDecided('+obj2+').damage'+rest[mm.end():]
open(p,'w').write(src)
