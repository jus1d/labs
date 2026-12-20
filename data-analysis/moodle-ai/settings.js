export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export function isQuizAttempt(url) {
  return /^https?:$/.test(url.protocol) && url.pathname.endsWith("/mod/quiz/attempt.php");
}
