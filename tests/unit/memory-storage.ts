/** Like a browser's localStorage: saved names are listed, methods are not. */
export function memoryStorage() {
  const map = new Map<string, string>();
  const methods = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
  return new Proxy(methods, {
    ownKeys: () => [...map.keys()],
    getOwnPropertyDescriptor: (_target, key) =>
      map.has(key as string)
        ? { enumerable: true, configurable: true, value: map.get(key as string) }
        : undefined,
  });
}
