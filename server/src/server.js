import app from './app.js';
import config from './config/env.js';
import { connectDB, disconnectDB } from './config/database.js';
import { startEmailWorker, stopEmailWorker } from './services/email/emailWorker.js';

let server;
let isWorkerStarted = false;

const startServer = async () => {
  // Start HTTP Listener first so reverse proxies (Render / Cloudflare) detect the listening port immediately
  server = app.listen(config.PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 ShopSphere Server running in [${config.NODE_ENV}] mode`);
    console.log(`🌐 Local URL:   http://localhost:${config.PORT}`);
    console.log(`🩺 Health API:  http://localhost:${config.PORT}/api/v1/health`);
    console.log(`======================================================\n`);
  });

  // Connect to Database asynchronously with non-blocking resilience
  try {
    const conn = await connectDB();
    if (conn && config.NODE_ENV !== 'test' && config.EMAIL_WORKER_ENABLED && !isWorkerStarted) {
      startEmailWorker();
      isWorkerStarted = true;
      console.log(`📬 Transactional Email Outbox Worker active [Provider: ${config.EMAIL_PROVIDER}]`);
    }
  } catch (err) {
    console.warn(`⚠️ Initial database connection attempt deferred: ${err.message}`);
  }
};

// Graceful Process Termination
const handleShutdown = async (signal) => {
  console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);

  // Stop background email worker if it was started
  if (isWorkerStarted) {
    try {
      await stopEmailWorker({ timeoutMs: 5000 });
      console.log('📬 Email Outbox Worker stopped.');
    } catch (err) {
      console.error('Error stopping Email Worker:', err.message);
    }
  }

  if (server) {
    server.close(async () => {
      console.log('🔒 HTTP server closed.');
      try {
        await disconnectDB();
      } catch (err) {
        console.error('Error closing DB connections:', err);
      }
      process.exit(0);
    });

    // Force exit if hanging
    setTimeout(() => {
      console.error('⚠️ Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

startServer();
