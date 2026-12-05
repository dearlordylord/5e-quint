import subprocess,pathlib,json,os,time,re,statistics,hashlib,resource
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--before',required=True,type=pathlib.Path)
parser.add_argument('--after',required=True,type=pathlib.Path)
parser.add_argument('--out',required=True,type=pathlib.Path)
parser.add_argument('--scope',choices=['all','eslint-self-tests','workspace-inventory','full-lint'],default='all')
parser.add_argument('--repetitions',type=int,choices=range(1,6),default=5)
args=parser.parse_args()
scopes=[('eslint-self-tests','check:eslint-rules:self-test'),('workspace-inventory','check:workspace-quality-inventory')]
if args.scope=='full-lint':scopes=[('full-lint','lint')]
elif args.scope!='all':scopes=[pair for pair in scopes if pair[0]==args.scope]
assert re.findall(r'^(?:#|ℹ) tests (\d+)', 'ℹ tests 20\n# tests 68', re.M)==['20','68']
BASE=args.before.resolve();AFTER=args.after.resolve();OUT=args.out.resolve();assert not OUT.exists();OUT.mkdir()
claim='Measure selected current public commands against base on identical native dependencies; do not infer an end-to-end CI speedup.'
meta={'claim':claim,'selectedScopes':[scope for scope,_ in scopes],'before':subprocess.check_output(['git','rev-parse','HEAD'],cwd=BASE,text=True).strip(),'after':subprocess.check_output(['git','rev-parse','HEAD'],cwd=AFTER,text=True).strip(),'startLoadAverage':os.getloadavg(),'logicalCpus':os.cpu_count(),'runtime':subprocess.check_output(['node','--version'],text=True).strip(),'platform':os.uname().sysname+' '+os.uname().machine,'cache':'Same native dependency bytes hardlinked with independent relative workspace symlinks; filesystem caches not flushed. CI=true; sequential alternating condition order.','limits':'External host load is uncontrolled. This measures command wall and child CPU time, not aggregate memory, unselected commands, full workspace tests or CI critical-path time. Full lint uses its ordinary uncached command and must finish formatting successfully.','samples':[]}
assert (BASE/'pnpm-lock.yaml').read_bytes()==(AFTER/'pnpm-lock.yaml').read_bytes()
for rep in range(1,args.repetitions+1):
 for scope,script in scopes:
  order=[('before',BASE),('after',AFTER)] if rep%2 else [('after',AFTER),('before',BASE)]
  for condition,root in order:
   scriptForCondition='check:explicit-call-results:self-test' if scope=='eslint-self-tests' and condition=='before' else script
   name=f'{scope}-{condition}-{rep}';log=OUT/(name+'.log');start=time.monotonic();cpuStart=resource.getrusage(resource.RUSAGE_CHILDREN)
   with log.open('w') as f:r=subprocess.run(['pnpm',scriptForCondition],cwd=root,env={**os.environ,'CI':'true'},stdout=f,stderr=subprocess.STDOUT,timeout=600 if scope=='full-lint' else 180)
   body=log.read_text();tests=[int(v) for v in re.findall(r'^(?:#|ℹ) tests (\d+)',body,re.M)];passes=[int(v) for v in re.findall(r'^(?:#|ℹ) pass (\d+)',body,re.M)];fails=[int(v) for v in re.findall(r'^(?:#|ℹ) fail (\d+)',body,re.M)];row={'scope':scope,'condition':condition,'replicate':rep,'command':['pnpm',scriptForCondition],'elapsedSeconds':time.monotonic()-start,'exit':r.returncode,'testCounts':tests,'passCounts':passes,'failureCounts':fails,'outputSha256':hashlib.sha256(body.encode()).hexdigest(),'childCpuUserSeconds':resource.getrusage(resource.RUSAGE_CHILDREN).ru_utime-cpuStart.ru_utime,'childCpuSystemSeconds':resource.getrusage(resource.RUSAGE_CHILDREN).ru_stime-cpuStart.ru_stime};meta['samples'].append(row)
   (OUT/'samples.json').write_text(json.dumps(meta,indent=2)+'\n')
   assert r.returncode==0,(name,log)
   assert not any(fails) and ((tests and tests==passes) or (scope=='workspace-inventory' and 'Workspace quality inventory and unimported-production coverage policy self-test passed.' in body) or (scope=='full-lint' and 'All matched files use Prettier code style!' in body)),(name,'missing/failed work count',log)
   print(name+' completed',flush=True)
meta['endLoadAverage']=os.getloadavg();meta['summary']={}
for scope,_ in scopes:
 meta['summary'][scope]={}
 for condition in ['before','after']:
  xs=[r['elapsedSeconds'] for r in meta['samples'] if r['scope']==scope and r['condition']==condition];meta['summary'][scope][condition]={'n':len(xs),'medianSeconds':statistics.median(xs),'minimumSeconds':min(xs),'maximumSeconds':max(xs)}
(OUT/'samples.json').write_text(json.dumps(meta,indent=2)+'\n');print(f'All {len(meta["samples"])} public command samples passed; results saved.',flush=True)
