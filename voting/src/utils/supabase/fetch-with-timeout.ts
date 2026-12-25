/**
 * fetch dengan batas waktu. Tanpa ini, koneksi yang menggantung (bukan putus)
 * membuat aplikasi menunggu tanpa akhir. Batas mencakup pembacaan body.
 */
export function fetchWithTimeout(ms: number): typeof fetch {
  return (input, init) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (init?.signal?.aborted) abort();
    init?.signal?.addEventListener("abort", abort, { once: true });
    setTimeout(abort, ms);
    return fetch(input, { ...init, signal: controller.signal });
  };
}
