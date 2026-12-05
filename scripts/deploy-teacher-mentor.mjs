// Deploy the approved main branch; other branches only validate the bundle.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export function deployArguments(branch){
  return ['wrangler','deploy',...(branch==='main'?[]:['--dry-run']),'--config','backend/teacher-mentor/wrangler.example.toml'];
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const branch=process.env.WORKERS_CI_BRANCH||'';
  console.log(branch==='main'?'Deploying Teacher Mentor from main.':'Validating Teacher Mentor without publishing this branch.');
  const run=spawnSync('npx',deployArguments(branch),{stdio:'inherit',env:process.env});
  if(run.error)throw run.error;process.exitCode=run.status??1;
}
