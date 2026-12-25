// Safari added these methods in 15.4. Load this module before the app graph.
function relativeIndex(index: number, length: number) {
  const offset = Math.trunc(index) || 0;
  return offset < 0 ? length + offset : offset;
}

if (typeof Array.prototype.at !== "function") {
  Object.defineProperty(Array.prototype, "at", {
    configurable: true, writable: true,
    value(this: unknown[], index: number) {
      const length = this.length;
      const position = relativeIndex(index, length);
      return position >= 0 && position < length ? this[position] : undefined;
    },
  });
}

if (typeof String.prototype.at !== "function") {
  Object.defineProperty(String.prototype, "at", {
    configurable: true, writable: true,
    value(this: string, index: number) {
      const text = String(this);
      const position = relativeIndex(index, text.length);
      return position >= 0 && position < text.length ? text.charAt(position) : undefined;
    },
  });
}

if (typeof Object.hasOwn !== "function") {
  Object.defineProperty(Object, "hasOwn", {
    configurable: true, writable: true,
    value(object: object, key: PropertyKey) {
      return Object.prototype.hasOwnProperty.call(object, key);
    },
  });
}
