import assert from 'node:assert/strict';
import test from 'node:test';
import { openaiCompletion, openaiModel } from './openai-cloud.mjs';
import { countedFetch } from './editorial-v2.mjs';

const options = { apiKey: 'fixture-key', model: 'gpt-5-mini', prompt: 'fixture prompt' };
const output = content => [{ type: 'message', role: 'assistant', content }];

test('OpenAI uses a bounded Responses request with strict structured output', async () => {
  assert.equal(openaiModel({}), 'gpt-5-mini');
  assert.equal(openaiModel({ OPENAI_MODEL: 'gpt-5-nano' }), 'gpt-5-nano');
  assert.throws(() => openaiModel({ OPENAI_MODEL: 'other' }), /Set OPENAI_MODEL/);
  const candidate = { kind: 'new', slug: 'example', markdown: 'example', rationale: 'Example rationale', sources: [] };
  const result = await openaiCompletion({
    ...options,
    fetcher: async (url, request) => {
      assert.equal(url, 'https://api.openai.com/v1/responses');
      assert.equal(request.headers.Authorization, 'Bearer fixture-key');
      assert.equal(request.redirect, 'error');
      const body = JSON.parse(request.body);
      assert.equal(body.model, options.model);
      assert.equal(body.input, options.prompt);
      assert.equal(body.store, false);
      assert.equal(body.max_output_tokens, 5000);
      assert.equal(body.text.format.type, 'json_schema');
      assert.equal(body.text.format.strict, true);
      assert.deepEqual(body.text.format.schema.required, ['candidates']);
      return Response.json({
        status: 'completed',
        output: output([{ type: 'output_text', text: JSON.stringify({ candidates: [candidate] }) }]),
        usage: { input_tokens: 2, output_tokens: 3, total_tokens: 5 },
      });
    },
  });
  assert.deepEqual(result.candidates, [candidate]);
  assert.deepEqual(result.usage, { promptTokens: 2, completionTokens: 3, totalTokens: 5 });
});

test('OpenAI counts failed requests and stops at the cap without exposing response bodies', async () => {
  for (const status of [400, 401, 402, 403, 429, 500]) {
    let requests = 0;
    const report = { apiRequests: 0, maxApiRequests: 1 };
    const fetcher = countedFetch(report, async () => {
      requests++;
      return new Response('private body', { status });
    });
    await assert.rejects(openaiCompletion({ ...options, fetcher }),
      error => error.message.includes(`HTTP ${status}`) && !error.message.includes('private body'));
    await assert.rejects(openaiCompletion({ ...options, fetcher }), /ceiling/i);
    assert.equal(report.apiRequests, 1);
    assert.equal(requests, 1);
  }
});

test('OpenAI rejects incomplete, refused and malformed structured output', async () => {
  for (const [data, error] of [
    [{ status: 'incomplete' }, /did not complete/],
    [{ status: 'completed', output: output([{ type: 'refusal', refusal: 'private detail' }]) }, /declined/],
    [{ status: 'completed', output: output([{ type: 'output_text', text: 'private malformed detail' }]) }, /malformed structured output/],
    [{ status: 'completed', output: output([{ type: 'output_text', text: '{"other":[]}' }]) }, /invalid candidate envelope/],
  ]) {
    await assert.rejects(openaiCompletion({ ...options, fetcher: async () => Response.json(data) }), error);
  }
});
