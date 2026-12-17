import {
  afterEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';

import createGracefulShutdown from '../../../src/utils/gracefulShutdown.js';
import createScheduledTask from '../../../src/utils/scheduledTask.js';

describe('Scheduled task lifecycle', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('prevents overlapping work and waits for active work when stopped', async () => {
    jest.useFakeTimers();
    let finishTask;
    const task = jest.fn(
      () =>
        new Promise((resolve) => {
          finishTask = resolve;
        })
    );
    const onError = jest.fn();
    const scheduledTask = createScheduledTask(task, 1000, onError);

    scheduledTask.start();
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(3000);
    expect(task).toHaveBeenCalledTimes(1);

    let stopped = false;
    const stopping = scheduledTask.stop().then(() => {
      stopped = true;
    });
    await Promise.resolve();
    expect(stopped).toBe(false);

    finishTask();
    await stopping;
    await jest.advanceTimersByTimeAsync(3000);
    scheduledTask.start();

    expect(stopped).toBe(true);
    expect(task).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });
});

describe('Graceful shutdown', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('is idempotent and closes the database after requests and tasks drain', async () => {
    let finishServerClose;
    let finishTask;
    const server = {
      close: jest.fn((callback) => {
        finishServerClose = callback;
      }),
      closeAllConnections: jest.fn(),
    };
    const scheduledTask = {
      stop: jest.fn(
        () =>
          new Promise((resolve) => {
            finishTask = resolve;
          })
      ),
    };
    const disconnectDatabase = jest.fn();
    const exit = jest.fn();
    const logger = { info: jest.fn(), error: jest.fn() };
    const shutdown = createGracefulShutdown({
      server,
      scheduledTasks: [scheduledTask],
      disconnectDatabase,
      logger,
      timeoutMs: 1000,
      exit,
    });

    const firstShutdown = shutdown('SIGTERM');
    const repeatedShutdown = shutdown('SIGINT');

    expect(repeatedShutdown).toBe(firstShutdown);
    expect(server.close).toHaveBeenCalledTimes(1);
    expect(scheduledTask.stop).toHaveBeenCalledTimes(1);
    expect(disconnectDatabase).not.toHaveBeenCalled();

    finishServerClose();
    expect(disconnectDatabase).not.toHaveBeenCalled();
    finishTask();
    await firstShutdown;

    expect(disconnectDatabase).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
    expect(server.closeAllConnections).not.toHaveBeenCalled();
  });

  test('force-closes HTTP connections and exits when the deadline expires', async () => {
    jest.useFakeTimers();
    const server = {
      close: jest.fn(),
      closeAllConnections: jest.fn(),
    };
    const scheduledTask = { stop: jest.fn(() => new Promise(() => {})) };
    const disconnectDatabase = jest.fn();
    const exit = jest.fn();
    const logger = { info: jest.fn(), error: jest.fn() };
    const shutdown = createGracefulShutdown({
      server,
      scheduledTasks: [scheduledTask],
      disconnectDatabase,
      logger,
      timeoutMs: 1000,
      exit,
    });

    shutdown('SIGTERM');
    await jest.advanceTimersByTimeAsync(1000);

    expect(server.closeAllConnections).toHaveBeenCalledTimes(1);
    expect(disconnectDatabase).not.toHaveBeenCalled();
    expect(exit).toHaveBeenCalledWith(1);
  });
});
