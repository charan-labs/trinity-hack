import cluster from 'node:cluster';
import os from 'node:os';

const DEFAULT_WORKERS = Math.min(8, Math.max(1, os.availableParallelism()));
const WORKER_COUNT = Math.max(
  1,
  Number.parseInt(process.env.CLUSTER_WORKERS || String(DEFAULT_WORKERS), 10) || DEFAULT_WORKERS,
);

if (cluster.isPrimary && WORKER_COUNT > 1) {
  console.log(
    `[Cluster] Primary ${process.pid} spawning ${WORKER_COUNT} workers for horizontal multi-core scaling...`,
  );

  for (let i = 0; i < WORKER_COUNT; i++) {
    cluster.fork({
      ...process.env,
      RENDER_INSTANCE_ID: `${process.env.RENDER_INSTANCE_ID || 'local'}-w${i + 1}`,
    });
  }

  let shuttingDown = false;
  cluster.on('exit', (worker, code, signal) => {
    if (!shuttingDown) {
      console.warn(
        `[Cluster] Worker ${worker.process.pid} exited (code=${code}, signal=${signal}); respawning...`,
      );
      cluster.fork();
    }
  });

  const shutdown = (sig: string) => {
    shuttingDown = true;
    console.log(`[Cluster] Primary received ${sig}; shutting down workers...`);
    for (const id in cluster.workers) {
      cluster.workers[id]?.kill(sig as NodeJS.Signals);
    }
    setTimeout(() => process.exit(0), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
} else {
  await import('./index.js');
}
