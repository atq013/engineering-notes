import { outputSchema } from './codex-local.mjs';
const endpoint='https://generativelanguage.googleapis.com/v1beta/models/';
const models=new Set(['gemini-3.5-flash-lite','gemini-3.1-flash-lite']);
export function geminiModel(env=process.env){
 const model=env.GEMINI_MODEL||'gemini-3.5-flash-lite';
 if(!models.has(model))throw new Error('Unsupported Gemini model; use an approved Flash-Lite model with free-tier access.');
 return model;
}
export async function geminiCompletion({apiKey,model=geminiModel(),prompt,fetcher=fetch,maxTokens=5000}){
 if(typeof apiKey!=='string'||!apiKey.trim())throw new Error('GEMINI_API_KEY is missing; configure the GitHub Actions secret.');
 if(!models.has(model))throw new Error('Unsupported Gemini model.');
 if(typeof prompt!=='string'||prompt.length>450000)throw new Error('Research prompt exceeds the cloud input budget; no model call made.');
 const res=await fetcher(`${endpoint}${model}:generateContent`,{method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),headers:{'x-goog-api-key':apiKey,'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt+'\nRequired JSON schema: '+JSON.stringify(outputSchema)}]}],generationConfig:{responseMimeType:'application/json',responseJsonSchema:outputSchema,maxOutputTokens:maxTokens,thinkingConfig:{thinkingLevel:'MINIMAL'}}})});
 if(!res.ok){await res.body?.cancel();if(res.status===429)throw new Error('Gemini quota/rate limit reached (HTTP 429); stop without retry or paid fallback.');if([401,403].includes(res.status))throw new Error(`Gemini authentication/access rejected (HTTP ${res.status}); check API key, project tier and permissions.`);if(res.status===402)throw new Error('Gemini billing restriction (HTTP 402); stop without paid fallback.');if(res.status===404)throw new Error('Gemini model unavailable for this project (HTTP 404); check AI Studio model availability.');throw new Error(`Gemini API failed (HTTP ${res.status}); no transport retry.`);}
 const reader=res.body?.getReader();if(!reader)throw new Error('Empty Gemini response');const chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>5*1024*1024)throw new Error('Gemini response exceeds limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const data=JSON.parse(new TextDecoder().decode(Buffer.concat(chunks)));
 const choice=data.candidates?.[0];
 if(choice?.finishReason!=='STOP'||!Array.isArray(choice.content?.parts))throw new Error('Gemini generation incomplete or blocked; no drafts released.');
 const json=choice.content.parts.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
 const generated=JSON.parse(json);
 if(!generated||typeof generated!=='object'||Array.isArray(generated)||Object.keys(generated).length!==1||!Array.isArray(generated.candidates))throw new Error('Gemini JSON response has invalid candidate envelope');
 return {candidates:generated.candidates,usage:{promptTokens:data.usageMetadata?.promptTokenCount??null,completionTokens:data.usageMetadata?.candidatesTokenCount??null,totalTokens:data.usageMetadata?.totalTokenCount??null},model:data.modelVersion||model};
}
