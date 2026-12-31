import subprocess,json,re,difflib,collections
p='packages/mcp/src/play-session-continuation-descriptor.gen.ts'
def read(rev):
 s=subprocess.check_output(['git','show',f'{rev}:{p}'],text=True)
 m=re.search(r'parseContinuationDescriptors\(JSON\.parse\(("(?:\\.|[^"\\])*")\)\)',s)
 return s[:m.start()],json.loads(json.loads(m.group(1)))
h1,a=read('093e63252509c00996b824dad2df94f755669f1b');h2,b=read('f6c736a1d6283aeebffbf1acca5d26efe3cbaae8')
def signature(x):
 k=x['kind']; z=dict(x)
 if k=='object': z['fields']={n:{**v,'type':'REF'} for n,v in x['fields'].items()}
 elif k in ('array','set','some'):z['value']='REF'
 elif k=='map':z.update(key='REF',value='REF')
 elif k in ('union','template'):z['types']=['REF']*len(x['types'])
 elif k=='tuple':z['elements']=['REF']*len(x['elements'])
 elif k=='refined':z['type']=json.loads(signature(x['type']))
 return json.dumps(z,sort_keys=True)
sa=list(map(signature,a));sb=list(map(signature,b))
sm=difflib.SequenceMatcher(None,sa,sb,autojunk=False)
ops=sm.get_opcodes();mapping={i:j for tag,i1,i2,j1,j2 in ops if tag=='equal' for i,j in zip(range(i1,i2),range(j1,j2))}
print('header equal',h1==h2,'counts',len(a),len(b),'ops',[o for o in ops if o[0]!='equal'])
def remap(x):
 x=json.loads(json.dumps(x));k=x['kind']
 def m(i):return mapping.get(i,('unmapped',i))
 if k=='object':
  for v in x['fields'].values():v['type']=m(v['type'])
 elif k in ('array','set','some'):x['value']=m(x['value'])
 elif k=='map':x['key']=m(x['key']);x['value']=m(x['value'])
 elif k in ('union','template'):x['types']=list(map(m,x['types']))
 elif k=='tuple':x['elements']=list(map(m,x['elements']))
 elif k=='refined':x['type']=remap(x['type'])
 return x
mismatches=[(i,j,remap(a[i]),b[j]) for i,j in mapping.items() if remap(a[i])!=b[j]]
print('mapped nodes',len(mapping),'mismatches',len(mismatches))
for x in mismatches[:30]:print('MISMATCH',x)
for tag,i1,i2,j1,j2 in ops:
 if tag!='equal':
  print('DIFF',tag,i1,i2,j1,j2)
  for i in range(i1,i2):print('OLD',i,a[i])
  for j in range(j1,j2):print('NEW',j,b[j])
for idx,x in enumerate(b):
 if x.get('kind')=='object' and 'completion' in x['fields']:
  f=x['fields'];k=b[f['kind']['type']] if 'kind' in f else None
  if k and k.get('value')=='afterDamageSequence':
   print('AFTER',idx,x,'completion node',b[f['completion']['type']]); c=b[f['completion']['type']]
   for n,v in c['fields'].items():print('COMPLETION_FIELD',n,v,'node',b[v['type']])
mapping[9086]=9086;mapping[9150]=9154
mismatches=[]
for i,j in mapping.items():
 old=remap(a[i]);new=json.loads(json.dumps(b[j]))
 if i in (9086,9150):del new['fields']['completion']
 if old!=new:mismatches.append((i,j,old,new))
print('FINAL normalized equality excluding two additions:',len(mismatches),'mismatches; mappings',len(mapping))
for x in mismatches:print(x)
print('literal roll',b[7252],'carried false',b[444])
