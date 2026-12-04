const workflow = 'https://api.github.com/repos/atq013/engineering-notes/actions/workflows/engineering-content-agent.yml/dispatches';

export default {
  async scheduled(controller, env) {
    const cutoff = Date.parse(env.TEST_UNTIL_UTC);
    if (!Number.isFinite(cutoff)) throw new Error('Set TEST_UNTIL_UTC to the test end time in UTC.');
    if (controller.scheduledTime >= cutoff || Date.now() >= cutoff) {
      console.log('Queue scheduler test window closed.');
      return;
    }
    if (!env.QUEUE_DISPATCH_TOKEN) throw new Error('Set the QUEUE_DISPATCH_TOKEN Worker secret.');

    const response = await fetch(workflow, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.QUEUE_DISPATCH_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'engineering-notes-queue-test',
      },
      body: JSON.stringify({
        ref: 'main',
        inputs: {
          dry_run: 'false',
          publish: 'true',
          test_bypass_budget: 'true',
          count: '1',
        },
      }),
    });
    if (!response.ok) throw new Error(`GitHub dispatch failed with HTTP ${response.status}.`);
    console.log(`GitHub accepted the one-article test dispatch (HTTP ${response.status}).`);
  },
};
console.log('Queue scheduler test window open. Starting test..., cut off at', env.TEST_UNTIL_UTC);