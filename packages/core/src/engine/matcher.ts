import picomatch from 'picomatch';

/**
 * Checks if a given path matches any of the provided glob patterns.
 */
export function isPathMatch(path: string, patterns: string[]): boolean {
  if (patterns.length === 0) return false;
  // picomatch compiles glob pattern array into matchers
  const isMatch = picomatch(patterns, { dot: true });
  return isMatch(path);
}
