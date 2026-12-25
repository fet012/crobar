/** The result, or null if it fails or takes longer than `ms`. For extras a page can do without. */
export async function orNull<T>(work: () => Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((r) => (timer = setTimeout(() => r(null), ms)));
  const result = await Promise.race([work().catch(() => null), timeout]);
  clearTimeout(timer);
  return result;
}
