/** Long work that pauses often, so a page can do other things in between. */
export type Slices<T> = Generator<void, T, void>;

export function finish<T>(work: Slices<T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
