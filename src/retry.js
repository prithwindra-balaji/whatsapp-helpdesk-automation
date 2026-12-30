// Waits should outlast the API's rate-limit window, or the retry fails too.
export async function withRetry(fn, { waits = [900, 2500, 5000], timeout = 20000 } = {}) {
  for (let i = 0; ; i++) {
    let timer;
    try {
      return await Promise.race([
        fn(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), timeout); }),
      ]);
    } catch (err) {
      if (i >= waits.length) throw err;
      await new Promise((r) => setTimeout(r, waits[i]));
    } finally {
      clearTimeout(timer);
    }
  }
}
