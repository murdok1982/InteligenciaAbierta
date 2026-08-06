// Caché LRU con TTL por entrada, acotada en memoria.
// Sustituye a los Record globales que crecían sin límite entre peticiones.

interface Entry<V> {
  value: V;
  expires: number;
}

export class TtlCache<V> {
  private map = new Map<string, Entry<V>>();

  constructor(
    private readonly maxEntries: number = 5000,
    private readonly defaultTtlMs: number = 3_600_000
  ) {}

  get(key: string): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // LRU: reinsertar al final para marcarla como recién usada
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, ttlMs?: number): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + (ttlMs ?? this.defaultTtlMs) });
    if (this.map.size > this.maxEntries) {
      // Expulsar la entrada más antigua (primera del Map)
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  get size(): number {
    return this.map.size;
  }
}
