export const SESSION_KEY = "smartweb.session";
const TWO_FACTOR_KEY = "smartweb.two-factor-challenge";

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function saveSession(tokens) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(tokens));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function loadTwoFactorChallenge() {
  try {
    return JSON.parse(sessionStorage.getItem(TWO_FACTOR_KEY));
  } catch {
    return null;
  }
}

export function saveTwoFactorChallenge(challenge) {
  sessionStorage.setItem(TWO_FACTOR_KEY, JSON.stringify(challenge));
}

export function clearTwoFactorChallenge() {
  sessionStorage.removeItem(TWO_FACTOR_KEY);
}
