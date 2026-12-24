/**
 * Marks a promise the way React does itself, so `use` gives its value at once when it is here.
 * A component always has to ask `use`, also for what has arrived: when it arrives in the middle of
 * a drawing, React repeats the component and expects the same hooks again.
 */
export function arriving<T>(promise: Promise<T>): Promise<T> {
  promise.then(
    (value) => Object.assign(promise, { status: 'fulfilled', value }),
    (reason: unknown) => Object.assign(promise, { status: 'rejected', reason }),
  );
  return promise;
}
