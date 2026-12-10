// Coalesce overlapping triggers into one fresh pass after the active request settles.
export function createVerificationQueue(verify, setBusy, onError) {
  let running = false;
  let queued = false;
  return async function request() {
    queued = true;
    if (running) return;
    running = true;
    setBusy(true);
    try {
      while (queued) {
        queued = false;
        try {
          await verify();
        } catch (error) {
          onError(error);
        }
      }
    } finally {
      running = false;
      setBusy(false);
    }
  };
}
