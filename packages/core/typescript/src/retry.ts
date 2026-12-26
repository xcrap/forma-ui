/**
 * Asks for a file once for all who need it, and anew after it has failed. `load` is the function
 * with the `import()`. In Safari's engine that is not enough when a file inside of it was missing, so
 * from the second time on a failure is mended.
 */
export function retry<T>(load: () => Promise<T>) {
  let coming: Promise<T> | undefined;
  let failed = false;
  const ask = () =>
    failed
      ? load().catch((error) => import('./mend.js').then(({ mend }) => mend(load, error)))
      : load();
  return () =>
    (coming ??= ask().catch((error) => {
      coming = undefined;
      failed = true;
      throw error;
    }));
}
