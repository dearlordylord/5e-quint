import subprocess,pathlib,time,json,datetime,hashlib,os,signal
E=pathlib.Path('/srv/evidence/igor-a-1166-cda-sourceoff-v1');R=pathlib.Path('/srv/w/igor-a-1166-source-668');deadline=float((E/'budget-deadline.epoch').read_text())
receipt={'source':'cda08483e8de5c6766a70ebcbb4dec0d18ec605a','stages':[],'executionBudgetSeconds':900,'budgetIncludesInstall':False}
status=90
receipt['allProcessGroupsSettled']=True
def interrupted(signum,frame):raise InterruptedError('signal '+str(signum))
signal.signal(signal.SIGTERM,interrupted)
signal.signal(signal.SIGINT,interrupted)

def save():(E/'owning-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
def exact(cmd,expected):
 value=subprocess.check_output(cmd,cwd=R,text=True).strip();assert value==expected,(cmd,value,expected);return value
try:
 receipt['node']=exact(['node','--version'],'v24.22.3');receipt['pnpm']=exact(['pnpm','--version'],'10.29.3');receipt['projectNode']=exact(['pnpm','exec','node','--version'],'v24.22.3')
 commands=json.loads((E/'commands.json').read_text())
 for command in commands:
  label=command['label'];cmd=command['command'];cwd=R/command['cwd']
  if command.get('kind')=='vitest':cmd=['/srv/run-remote.sh','vitest','6',str(max(1,int(deadline-time.time()-45))),str(cwd),*cmd]
  left=deadline-time.time();assert left>0,'overall 900-second budget exhausted'

  stage={'label':label,'command':cmd,'cwd':str(cwd),'startedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat()};receipt['stages'].append(stage);save()
  with (E/(label+'.log')).open('x') as log:
   assert left>60,'insufficient overall budget including child settlement'
   p=subprocess.Popen(cmd,cwd=cwd,stdin=subprocess.DEVNULL,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
   receipt['allProcessGroupsSettled']=False;stage['pgid']=p.pid;save()
   error=None
   try:code=p.wait(timeout=left-45)
   except BaseException as ex:error=ex;code=90
   finally:
    def members():
     result=[]
     for entry in pathlib.Path('/proc').iterdir():
      if not entry.name.isdigit():continue
      try:
       raw=(entry/'stat').read_text();fields=raw[raw.rfind(')')+2:].split()
       if int(fields[2])==p.pid:result.append({'pid':int(entry.name),'state':fields[0]})
      except (FileNotFoundError,ProcessLookupError,PermissionError):pass
     return result
    for sig in (signal.SIGTERM,signal.SIGINT):signal.signal(sig,signal.SIG_IGN)
    events=[]
    for sig in (None,signal.SIGTERM,signal.SIGKILL):
     live=members();events.append({'signal':int(sig) if sig else None,'members':live})
     if not live:break
     if sig:
      try:os.killpg(p.pid,sig)
      except ProcessLookupError:pass
     until=time.monotonic()+(1 if sig is None else 8)
     while members() and time.monotonic()<until:
      p.poll();time.sleep(.1)
    p.poll();remaining=members();stage['settlementEvents']=events;stage['remainingGroupMembers']=remaining
    receipt['allProcessGroupsSettled']=not remaining;save()
    for sig in (signal.SIGTERM,signal.SIGINT):signal.signal(sig,interrupted)
    if remaining:raise RuntimeError('process group not empty after bounded settlement')
    p.wait()
   if error:raise error
  stage['exit']=code;stage['finishedUTC']=datetime.datetime.now(datetime.timezone.utc).isoformat();save()
  if code != command.get('expectedExit',0):status=code or 90;break
  if command.get('kind')=='vitest':
   data=json.loads((E/(label+'.json')).read_text());stage['selectedFiles']=[{'path':r['name'],'assertions':len(r['assertionResults']),'failed':sum(a['status']=='failed' for a in r['assertionResults'])} for r in data['testResults']];stage['counts']={k:data.get(k) for k in ['numTotalTests','numPassedTests','numFailedTests','numPendingTests','success']};save()
   assert data['numTotalTests']==2 and len(data['testResults'])==1,'incorrect selection'
   assert data['numPassedTests']==command['passed'] and data['numFailedTests']==command['failed'] and data['numPendingTests']==0,'incorrect outcomes'
   if label=='omitted':
    failed=[a for r in data['testResults'] for a in r['assertionResults'] if a['status']=='failed']
    assert len(failed)==1 and 'selected cantrip uses Bard Charisma' in failed[0]['title'],'wrong failed case'
    assert "Chosen prepared spells require their owning class's Spellcasting source." in '\n'.join(failed[0].get('failureMessages',[])),'wrong issue'
    passed=[a for r in data['testResults'] for a in r['assertionResults'] if a['status']=='passed']
    assert len(passed)==1 and 'malformed saved grants' in passed[0]['title'],'missing control'
   save()

 else:status=0
except BaseException as ex:receipt['infrastructureError']=repr(ex);status=90
finally:
 target=R/'packages/character-battle-runtime/src/battle-feature-prepared-spell-accesses.ts'
 backup=E/'original.ts'
 if backup.exists():
  target.write_bytes(backup.read_bytes())
  receipt['restoredSha256']=hashlib.sha256(target.read_bytes()).hexdigest()
 receipt['exit']=status;receipt['finishedUTC']=datetime.datetime.now(datetime.timezone.utc).isoformat();save()
raise SystemExit(status)
