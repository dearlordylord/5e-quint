import hashlib,json,os,pathlib,re,resource,signal,statistics,subprocess,sys,time
root=pathlib.Path.cwd(); contract=json.loads((root/'scripts/instruction-audit/wayfinder-check-cost-contract.json').read_text()); out=pathlib.Path('/tmp/dnd-wayfinder-check-cost-samples.json')
for name,digest in contract['sourceSha256'].items():
 assert hashlib.sha256((root/name).read_bytes()).hexdigest()==digest,name
start=time.perf_counter();rows=[];warmups=[]
payload={'revision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),'contract':'scripts/instruction-audit/wayfinder-check-cost-contract.json','contractSha256':hashlib.sha256((root/'scripts/instruction-audit/wayfinder-check-cost-contract.json').read_bytes()).hexdigest(),'status':'running','warmups':warmups,'runs':rows}
def save():out.write_text(json.dumps(payload,indent=2)+'\n')
def run(condition,pair,warmup=False):
 remaining=90-(time.perf_counter()-start)
 if remaining<=0:raise TimeoutError('total budget exhausted')
 before=resource.getrusage(resource.RUSAGE_CHILDREN);tick=time.perf_counter();load=os.getloadavg()
 p=subprocess.Popen(contract['conditions'][condition],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,start_new_session=True)
 try:stdout,stderr=p.communicate(timeout=min(30,remaining))
 except subprocess.TimeoutExpired:
  os.killpg(p.pid,signal.SIGTERM)
  try:stdout,stderr=p.communicate(timeout=5)
  except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);stdout,stderr=p.communicate()
  payload['failedCommand']={'condition':condition,'pid':p.pid,'timeout':True};save();raise TimeoutError('run timeout')
 after=resource.getrusage(resource.RUSAGE_CHILDREN);match=re.search(r'(?:^|\n)(?:#|ℹ) tests (\d+)',stdout)
 row={'condition':condition,'pair':pair,'wallSeconds':time.perf_counter()-tick,'cpuSeconds':after.ru_utime-before.ru_utime+after.ru_stime-before.ru_stime,'exitCode':p.returncode,'tests':int(match.group(1)) if match else None,'hostLoad':load}
 (warmups if warmup else rows).append(row);save()
 if p.returncode!=0 or row['tests']!=(55 if condition=='baseline' else 60):
  payload['status']='incomplete';payload['failedOutput']=(stdout+'\n'+stderr)[-6000:];save();sys.exit(137 if p.returncode in [-9,137] else 1)
try:
 save()
 for c in contract['warmups']:run(c,0,True)
 for i,pair in enumerate(contract['pairs'],1):
  for c in pair:run(c,i)
 for name,digest in contract['sourceSha256'].items():assert hashlib.sha256((root/name).read_bytes()).hexdigest()==digest,name
 summary={}
 for metric in ['wallSeconds','cpuSeconds']:
  a=[r[metric] for r in rows if r['condition']=='baseline'];b=[r[metric] for r in rows if r['condition']=='candidate']
  d=[next(r[metric] for r in rows if r['pair']==i and r['condition']=='candidate')-next(r[metric] for r in rows if r['pair']==i and r['condition']=='baseline') for i in range(1,6)]
  summary[metric]={'baselineMedian':statistics.median(a),'candidateMedian':statistics.median(b),'differenceOfMedians':statistics.median(b)-statistics.median(a),'medianPairedDelta':statistics.median(d),'baselineRange':[min(a),max(a)],'candidateRange':[min(b),max(b)],'pairedDeltas':d}
 payload.update(status='complete',summary=summary,totalSeconds=time.perf_counter()-start,scope='Same-tree Node test body; five added cases; excludes pnpm startup, whole CI, final combined scope and peak memory.');save();print(json.dumps({'status':'complete','summary':summary,'totalSeconds':payload['totalSeconds']},indent=2))
except Exception as e:payload['status']='incomplete';payload['failure']=str(e);save();raise
