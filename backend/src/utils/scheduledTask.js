const createScheduledTask = (task, intervalMs, onError) => {
  let interval = null;
  let activeTask = null;
  let stopped = false;

  const run = () => {
    if (stopped || activeTask) {
      return null;
    }

    activeTask = Promise.resolve()
      .then(task)
      .finally(() => {
        activeTask = null;
      });

    return activeTask;
  };

  const runSafely = () => {
    const taskPromise = run();
    if (taskPromise) {
      void taskPromise.catch(onError);
    }
  };

  return {
    start() {
      if (stopped || interval !== null) {
        return;
      }

      interval = setInterval(runSafely, intervalMs);
      runSafely();
    },

    stop() {
      stopped = true;
      if (interval !== null) {
        clearInterval(interval);
        interval = null;
      }

      return activeTask || Promise.resolve();
    },
  };
};

export default createScheduledTask;
