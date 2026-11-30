import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

export function codexCommand(){
  if(process.platform!=='win32') return 'codex';
  // Prefer the actual native executable, not a cmd.exe shim or nested shell.
  const native=spawnSync('where.exe',['codex.exe'],{encoding:'utf8',windowsHide:true});
  if(native.status===0){const paths=native.stdout.trim().split(/\r?\n/);const match=paths.find(p=>existsSync(p));if(match)return match;}
  const shim=spawnSync('where.exe',['codex.cmd'],{encoding:'utf8',windowsHide:true});
  const roots=[...((shim.stdout||'').trim().split(/\r?\n/).filter(Boolean).map(dirname)),join(process.env.APPDATA||'','npm')];
  const arch=process.arch==='arm64'?'arm64':'x64';
  const triple=arch==='arm64'?'aarch64-pc-windows-msvc':'x86_64-pc-windows-msvc';
  for(const root of roots){
    const exe=join(root,'node_modules','@openai',`codex-win32-${arch}`,'vendor',triple,'bin','codex.exe');
    if(existsSync(exe)) return resolve(exe);
    const nested=join(root,'node_modules','@openai','codex','node_modules','@openai',`codex-win32-${arch}`,'vendor',triple,'bin','codex.exe');
    if(existsSync(nested)) return resolve(nested);
  }
  throw new Error('Codex native executable not found. Install or update the official authenticated Codex CLI.');
}
export function codexEnvironment(){
  const env={...process.env};
  for(const name of Object.keys(env)) if(/^(OPENAI_API_KEY|CODEX_API_KEY|OPENAI_BASE_URL|OPENAI_API_BASE|OPENAI_ORGANIZATION|OPENAI_PROJECT|CODEX_MODEL_PROVIDER)$/i.test(name)) delete env[name];
  return env;
}
export const redact = value => String(value||'').replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g,'[REDACTED]').replace(/(Bearer\s+)[A-Za-z0-9._~+\/-]+/gi,'$1[REDACTED]').replace(/("(?:access_token|refresh_token|id_token|api_key)"\s*:\s*")[^"]+/gi,'$1[REDACTED]');
export function codexExec(command,args,options={}){
  return spawnSync(command,args,{encoding:'utf8',windowsHide:true,timeout:options.timeout||120000,maxBuffer:16*1024*1024,cwd:options.cwd,env:codexEnvironment(),input:options.input});
}
export function webSearchEvidence(stdout){
  const events=[];
  for(const line of String(stdout||'').split(/\r?\n/)){
    try{const event=JSON.parse(line);if(event.type==='item.completed'&&['web_search','web_search_call'].includes(event.item?.type)) events.push({query:event.item.query||event.item.action?.query||'',type:event.item.type});}catch{}
  }
  return events;
}
export const outputSchema={type:'object',additionalProperties:false,required:['candidates'],properties:{candidates:{type:'array',items:{type:'object',additionalProperties:false,required:['kind','slug','markdown','rationale','sources'],properties:{kind:{type:'string',enum:['new','revision']},slug:{type:'string'},markdown:{type:'string'},rationale:{type:'string'},sources:{type:'array',items:{type:'object',additionalProperties:false,required:['url','note'],properties:{url:{type:'string'},note:{type:'string'}}}}}}}}};
