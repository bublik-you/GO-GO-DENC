// Android System WebView updates independently of Android itself. Keep native
// implementations when available and provide the same abort semantics otherwise.
export function installAbortCompatibility() {
  if (typeof AbortSignal.timeout !== "function") {
    AbortSignal.timeout = (milliseconds: number): AbortSignal => {
      if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) throw new RangeError("Invalid timeout");
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException("The operation timed out", "TimeoutError")), milliseconds);
      return controller.signal;
    };
  }
  if (typeof AbortSignal.any !== "function") {
    AbortSignal.any = (signals: AbortSignal[]): AbortSignal => {
      const controller = new AbortController();
      const listeners: Array<[AbortSignal, () => void]> = [];
      const abort = (source: AbortSignal) => {
        if (controller.signal.aborted) return;
        for (const [signal, listener] of listeners) signal.removeEventListener("abort", listener);
        controller.abort(source.reason);
      };
      for (const signal of signals) {
        if (signal.aborted) { abort(signal); break; }
        const listener = () => abort(signal);
        listeners.push([signal, listener]);
        signal.addEventListener("abort", listener, { once: true });
      }
      return controller.signal;
    };
  }
}
