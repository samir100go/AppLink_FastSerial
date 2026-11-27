// Counts how often something happened recently, to stop abuse: for example someone asking for
// hundreds of sign-in codes, which would make Applink send hundreds of SMS in our name.
// Kept in memory only; a server restart forgets the counts, which is fine.

export class RateLimit {
  private readonly times = new Map<string, number[]>();
  private readonly max: number;
  private readonly windowMs: number;

  // Allows at most `max` uses per key within `windowMinutes`.
  constructor(max: number, windowMinutes: number) {
    this.max = max;
    this.windowMs = windowMinutes * 60_000;
  }

  // Counts one use for the key and says whether it's still allowed (false = too many recently).
  tryUse(key: string): boolean {
    const now = Date.now();
    const recent = (this.times.get(key) ?? []).filter((time) => now - time < this.windowMs);
    if (recent.length >= this.max) {
      this.times.set(key, recent);
      return false;
    }
    recent.push(now);
    this.times.set(key, recent);
    if (this.times.size > 5000) this.forgetOld(now);
    return true;
  }

  // Throws away keys with no recent uses, so memory doesn't grow forever.
  private forgetOld(now: number): void {
    for (const [key, list] of this.times) {
      if (list.every((time) => now - time >= this.windowMs)) this.times.delete(key);
    }
  }
}
