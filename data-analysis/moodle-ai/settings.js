export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_MOODLE_SITE = "https://do.ssau.ru";

export function isQuizAttempt(url) {
  return /^https?:$/.test(url.protocol) && url.pathname.endsWith("/mod/quiz/attempt.php");
}
