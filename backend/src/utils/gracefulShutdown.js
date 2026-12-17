const createGracefulShutdown = ({
  server,
  scheduledTasks,
  disconnectDatabase,
  logger,
  timeoutMs = 25000,
  exit = (code) => process.exit(code),
}) => {
  let shutdownPromise = null;

  return (signal) => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    logger.info('Shutdown signal received', { signal });
    let timedOut = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      logger.error('Graceful shutdown timed out; closing remaining connections');
      server.closeAllConnections?.();
      exit(1);
    }, timeoutMs);

    shutdownPromise = (async () => {
      const serverClosed = new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });

      const results = await Promise.allSettled([
        serverClosed,
        ...scheduledTasks.map((task) => {
          try {
            return Promise.resolve(task.stop());
          } catch (error) {
            return Promise.reject(error);
          }
        }),
      ]);

      const failures = results.filter((result) => result.status === 'rejected');
      failures.forEach((result) => {
        logger.error('Error while draining server during shutdown', {
          error: result.reason?.message || String(result.reason),
        });
      });

      if (timedOut) {
        return;
      }

      try {
        await disconnectDatabase();
      } catch (error) {
        logger.error('Error closing database during shutdown', {
          error: error.message,
        });
        failures.push({ status: 'rejected', reason: error });
      } finally {
        clearTimeout(timeout);
      }

      if (failures.length > 0) {
        exit(1);
        return;
      }

      logger.info('Server shutdown completed');
      exit(0);
    })();

    return shutdownPromise;
  };
};

export default createGracefulShutdown;
