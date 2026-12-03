import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confirmDeploy, checkHealth } from './render-deploy.mjs';

const sha = 'a'.repeat(40);
const deploy = (status, shaAtivo = sha, id = 'novo') => ({
  deploy: { id, status, commit: { id: shaAtivo } },
});

test('aguarda a versão esperada e ignora a versão anterior', async () => {
  const results = [[deploy('live', 'b'.repeat(40))], [deploy('build_in_progress')], [deploy('live')]];
  await confirmDeploy(async () => results.shift(), sha, async () => {});
  assert.equal(results.length, 0);
});

test('aguarda um novo deploy ao repetir a publicação do mesmo SHA', async () => {
  const anterior = deploy('live', sha, 'anterior');
  const results = [[anterior], [deploy('build_in_progress'), anterior], [deploy('live'), anterior]];
  await confirmDeploy(async () => results.shift(), sha, async () => {}, {
    previousDeployIds: new Set(['anterior']),
  });
  assert.equal(results.length, 0);
});

test('falha quando o deploy esperado falha ou é substituído', async () => {
  for (const status of ['build_failed', 'update_failed', 'canceled', 'deactivated']) {
    await assert.rejects(confirmDeploy(async () => [deploy(status)], sha), new RegExp(status));
  }
});

test('exige UP para APIs e HTTP 200 para todos os serviços', async () => {
  await checkHealth(new Response('{"status":"UP"}'), true);
  await checkHealth(new Response('<html>'), false);
  await assert.rejects(checkHealth(new Response('{"status":"DOWN"}'), true), /UP/);
  await assert.rejects(checkHealth(new Response('', { status: 503 }), false), /503/);
});
