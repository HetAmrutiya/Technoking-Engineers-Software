export const MIN_PASSWORD = 8;
/** Returns an error message, or '' when the password is acceptable. Same rule as the server API. */
export function passwordProblem(p) {
  const s = String(p || '');
  if (s.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`;
  if (!/[a-z]/i.test(s) || !/\d/.test(s)) return 'Password must contain both letters and numbers.';
  return '';
}
export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const usernameProblem = (u) => (USERNAME_RE.test(String(u || '')) ? '' : 'Username must be 3–32 characters: letters, digits, dot, dash or underscore (no spaces).');
