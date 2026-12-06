import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'elitedevs-site',
    entrypoint: './deploy/worker.mjs',
    compatibilityDate: '2026-12-05',
    env: {
      ASSETS: bindings.assets(),
    },
    assets: {
      htmlHandling: 'auto-trailing-slash',
      runWorkerFirst: [
        '/api/*',
        '/focus-blocker/*',
        '/human-doc-typer/*',
        '/tab-sorter-pro/*',
      ],
    },
    observability: {
      enabled: true,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 0.1 },
    },
  },
});
