import { execFileSync } from 'node:child_process';
const baseline = execFileSync('git', ['show','f86e7380341cafa1d68f33b7082fe0d763b4f21c:packages/battle-runtime/src/battle-session-execution.ts'], {cwd:process.cwd(),encoding:'utf8'});
export default {
  plugins:[{name:'baseline-production',enforce:'pre',transform(code,id){if(id.endsWith('/battle-session-execution.ts'))return baseline;}}],
  test:{maxWorkers:1,include:['packages/battle-runtime/src/battle-session-execution-replay.test.ts','packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts','packages/battle-runtime/src/death-saving-throw.mbt.test.ts']}
};
