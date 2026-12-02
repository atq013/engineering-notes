import { outputSchema } from './codex-local.mjs';

const endpoint = 'https://api.openai.com/v1/responses';
const models = new Set(['gpt-5-mini', 'gpt-5-nano']);

export function openaiModel(env = process.env) {
  const model = env.OPENAI_MODEL || 'gpt-5-mini';
  if (!models.has(model)) throw new Error('Set OPENAI_MODEL to gpt-5-mini or gpt-5-nano.');
  return model;
}

export async function openaiCompletion({ apiKey, model = openaiModel(), prompt, fetcher = fetch, maxTokens = 5000 }) {
  if (typeof apiKey !== 'string' || !apiKey.trim()) throw new Error('OPENAI_API_KEY is missing. Configure the GitHub Actions secret.');
  openaiModel({ OPENAI_MODEL: model });
  if (typeof prompt !== 'string' || prompt.length > 450000) throw new Error('Research prompt exceeds the cloud input budget.');
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 8500) throw new Error('Invalid OpenAI output token budget.');

  const response = await fetcher(endpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(120000),
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      input: prompt,
      store: false,
      reasoning: { effort: 'minimal' },
      max_output_tokens: maxTokens,
      text: { format: { type: 'json_schema', name: 'editorial_candidates', strict: true, schema: outputSchema } },
    }),
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    if (response.status === 429) throw new Error('OpenAI API quota or rate limit reached (HTTP 429). Check the API project usage and billing.');
    if (response.status === 402) throw new Error('OpenAI API billing restriction (HTTP 402). Check the API project billing.');
    if ([401, 403].includes(response.status)) throw new Error(`OpenAI API access rejected (HTTP ${response.status}). Check the key and project permissions.`);
    throw new Error(`OpenAI API request failed (HTTP ${response.status}).`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty OpenAI API response.');
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 5 * 1024 * 1024) throw new Error('OpenAI API response exceeds the size limit.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('OpenAI API returned invalid JSON.');
  }
  if (data?.status !== 'completed' || !Array.isArray(data.output)) throw new Error('OpenAI generation did not complete.');
  const parts = data.output.filter(item => item?.type === 'message' && item.role === 'assistant')
    .flatMap(item => item.content ?? []);
  if (parts.some(part => part?.type === 'refusal')) throw new Error('OpenAI declined the generation request.');
  let generated;
  try {
    generated = JSON.parse(parts.filter(part => part?.type === 'output_text').map(part => part.text).join(''));
  } catch {
    throw new Error('OpenAI returned malformed structured output.');
  }
  if (!generated || Object.keys(generated).length !== 1 || !Array.isArray(generated.candidates)) {
    throw new Error('OpenAI output has an invalid candidate envelope.');
  }
  return {
    candidates: generated.candidates,
    model: data.model || model,
    usage: {
      promptTokens: data.usage?.input_tokens ?? null,
      completionTokens: data.usage?.output_tokens ?? null,
      totalTokens: data.usage?.total_tokens ?? null,
    },
  };
}
