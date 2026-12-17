import app from './app.js';

import env from './config/env.js';
import {connectDatabase} from './config/database.js';

import { registerEventHandlers } from './events/index.js';
import runProductionCheck from './utils/productionCheck.js';
import logger from './utils/logger.js';
import jobService from './services/job.service.js';
import advertisementService from './services/advertisement.service.js';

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
    const expireJobs = async () => {
      try {
        const expiredCount = await jobService.closeExpiredJobs();
        if (expiredCount > 0) {
          logger.info('Expired open job listings', { count: expiredCount });
        }
      } catch (error) {
        logger.error('Failed to expire job listings', {
          error: error.message,
          stack: error.stack,
        });
      }
    };
    const processAdvertisementSchedule = async () => {
      try {
        await advertisementService.expireAdvertisements();
      } catch (error) {
        logger.error('Failed to process advertisement schedules', {
          error: error.message,
          stack: error.stack,
        });
      }
    };
    void expireJobs();
    const jobExpiryTimer = setInterval(expireJobs, 60 * 1000);
    void processAdvertisementSchedule();
    const advertisementScheduleTimer = setInterval(processAdvertisementSchedule, 60 * 1000);

    const port = Number(env.port || 4090);

    const server = app.listen(port, () => {
      logger.info('Server started', {
        port,
        environment: env.nodeEnv,
      });
    });

    const shutdown = async (signal) => {
      clearInterval(jobExpiryTimer);
      clearInterval(advertisementScheduleTimer);
      logger.info('Shutdown signal received', {
        signal,
      });

      server.close(async () => {
        try {
          const mongoose = await import('mongoose');

          await mongoose.default.connection.close(false);

          logger.info('Server shutdown completed');

          process.exit(0);
        } catch (error) {
          logger.error('Error during server shutdown', {
            error: error.message,
          });

          process.exit(1);
        }
      });
    };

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