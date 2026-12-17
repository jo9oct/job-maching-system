import app from './app.js';

import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

import { registerEventHandlers } from './events/index.js';
import runProductionCheck from './utils/productionCheck.js';
import createGracefulShutdown from './utils/gracefulShutdown.js';
import createScheduledTask from './utils/scheduledTask.js';
import logger from './utils/logger.js';
import jobService from './services/job.service.js';
import advertisementService from './services/advertisement.service.js';

const SCHEDULE_INTERVAL_MS = 60 * 1000;
const SHUTDOWN_TIMEOUT_MS = 25 * 1000;

const startServer = async () => {
  try {
    const productionCheck = runProductionCheck();

    if (productionCheck.warnings?.length) {
      for (const warning of productionCheck.warnings) {
        logger.warn('Production configuration warning', {
          warning,
        });
      }
    }

    await connectDatabase();

    registerEventHandlers();

    const jobExpiryTask = createScheduledTask(
      async () => {
        const expiredCount = await jobService.closeExpiredJobs();
        if (expiredCount > 0) {
          logger.info('Expired open job listings', { count: expiredCount });
        }
      },
      SCHEDULE_INTERVAL_MS,
      (error) => {
        logger.error('Failed to expire job listings', {
          error: error.message,
          stack: error.stack,
        });
      }
    );
    const advertisementScheduleTask = createScheduledTask(
      () => advertisementService.expireAdvertisements(),
      SCHEDULE_INTERVAL_MS,
      (error) => {
        logger.error('Failed to process advertisement schedules', {
          error: error.message,
          stack: error.stack,
        });
      }
    );

    const scheduledTasks = [jobExpiryTask, advertisementScheduleTask];
    scheduledTasks.forEach((task) => task.start());

    const port = Number(env.port || 4090);

    const server = app.listen(port, () => {
      logger.info('Server started', {
        port,
        environment: env.nodeEnv,
      });
    });

    const shutdown = createGracefulShutdown({
      server,
      scheduledTasks,
      disconnectDatabase,
      logger,
      timeoutMs: SHUTDOWN_TIMEOUT_MS,
    });

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled promise rejection', {
        reason:
          reason instanceof Error
            ? reason.message
            : String(reason),
      });
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
      });

      shutdown('uncaughtException');
    });
  } catch (error) {
    logger.error('Server startup failed', {
      error: error.message,
      stack: error.stack,
    });

    process.exit(1);
  }
};

startServer();