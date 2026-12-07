import { setTimeout as delay } from 'node:timers/promises';

const services = [
  { name: 'catalogo-delivery', hookKey: 'RENDER_HOOK_FRONTEND', path: '/' },
  { name: 'catalogo-restaurantes', hookKey: 'RENDER_HOOK_RESTAURANTES', path: '/actuator/health' },
  { name: 'catalogo-cardapio', hookKey: 'RENDER_HOOK_CARDAPIO', path: '/actuator/health' },
  { name: 'catalogo-busca', hookKey: 'RENDER_HOOK_BUSCA', path: '/actuator/health' },
  { name: 'catalogo-checkout-mock', hookKey: 'RENDER_HOOK_CHECKOUT_MOCK', path: '/actuator/health' },
];

const failedStatuses = new Set([
  'build_failed', 'pre_deploy_failed', 'update_failed', 'canceled', 'deactivated',
]);

export async function confirmDeploy(
  listDeploys, sha, pause, { previousDeployIds = new Set(), timeoutMs = 20 * 60_000 } = {},
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const entries = await listDeploys();
    const expected = entries.find(({ deploy }) =>
      deploy.commit?.id === sha && !previousDeployIds.has(deploy.id),
    )?.deploy;
    if (expected?.status === 'live') return;
    if (failedStatuses.has(expected?.status)) {
      throw new Error(`Deploy ${sha}: ${expected.status}`);
    }
    await pause();
  }
  throw new Error(`Tempo esgotado aguardando o deploy ${sha}`);
}

export async function checkHealth(response, isApi) {
  if (response.status !== 200) throw new Error(`Verificação HTTP retornou ${response.status}`);
  if (isApi && (await response.json()).status !== 'UP') {
    throw new Error('O Actuator não retornou status UP');
  }
}

async function renderApi(path, apiKey) {
  const response = await fetch(`https://api.render.com/v1${path}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Render API retornou HTTP ${response.status}`);
  return response.json();
}

async function deployAll(env) {
  const { GITHUB_SHA: sha, RENDER_API_KEY: apiKey } = env;
  if (!/^[a-f0-9]{40}$/.test(sha ?? '') || !apiKey) {
    throw new Error('GITHUB_SHA e RENDER_API_KEY são obrigatórios');
  }

  const targets = await Promise.all(services.map(async (service) => {
    let hook;
    try {
      hook = new URL(env[service.hookKey]);
    } catch {
      throw new Error(`${service.hookKey} ausente ou inválido`);
    }
    const id = /^\/deploy\/(srv-[a-z0-9]+)$/.exec(hook.pathname)?.[1];
    if (hook.origin !== 'https://api.render.com' || !id || !hook.searchParams.get('key')) {
      throw new Error(`${service.hookKey} inválido`);
    }
    const apiPath = `/services/${id}`;
    const current = await renderApi(apiPath, apiKey);
    if (current.name !== service.name) {
      throw new Error(`${service.hookKey} aponta para outro serviço`);
    }
    const deploysPath = `${apiPath}/deploys?limit=20`;
    const previousDeploys = await renderApi(deploysPath, apiKey);
    const previousDeployIds = new Set(previousDeploys.map(({ deploy }) => deploy.id));
    hook.searchParams.set('ref', sha);
    return { ...service, hook, deploysPath, previousDeployIds };
  }));

  const results = await Promise.allSettled(targets.map(async ({ name, path, hook, deploysPath, previousDeployIds }) => {
    const response = await fetch(hook, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`Deploy hook retornou HTTP ${response.status}`);
    console.log(`${name}: deploy solicitado para ${sha}`);

    await confirmDeploy(
      () => renderApi(deploysPath, apiKey),
      sha,
      () => delay(15_000),
      { previousDeployIds },
    );
    const health = await fetch(`https://${name}.onrender.com${path}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(60_000),
    });
    await checkHealth(health, path !== '/');
    console.log(`${name}: ${sha} ativo, GET ${path} retornou HTTP 200${path === '/' ? '' : ' e UP'}`);
  }));

  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      console.error(`${targets[index].name}: ${result.reason.message}`);
      process.exitCode = 1;
    }
  });
}

if (import.meta.main) {
  try {
    await deployAll(process.env);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
