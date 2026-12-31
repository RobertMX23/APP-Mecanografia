/**
 * @adr ADR-0003, ADR-0004, ADR-0006
 * @contract contracts/openapi/v1.yaml (POST /v1/auth/merge-guest)
 * Adaptador ligero de autenticación contra Firebase Auth Emulator (localhost:9099)
 * o GCP Identity Platform (Identity Toolkit v1 REST API).
 */

export interface AuthSession {
  readonly uid: string;
  readonly email: string;
  readonly displayName: string;
  readonly idToken: string;
}

const STORAGE_KEY = "app_mecanografia_auth_session";

const AUTH_BASE_URL = (
  (import.meta.env["VITE_FIREBASE_AUTH_URL"] as string | undefined) ??
  "http://localhost:9099"
).replace(/\/+$/, "");

const API_KEY =
  (import.meta.env["VITE_FIREBASE_API_KEY"] as string | undefined) ??
  "fake-api-key";

export const API_BASE_URL = (
  (import.meta.env["VITE_API_BASE_URL"] as string | undefined) ??
  "http://localhost:8081"
).replace(/\/+$/, "");

function friendlyAuthError(code: string): string {
  if (code.includes("EMAIL_EXISTS")) return "Ese correo ya está registrado. Prueba iniciar sesión.";
  if (code.includes("INVALID_LOGIN_CREDENTIALS") || code.includes("INVALID_PASSWORD") || code.includes("EMAIL_NOT_FOUND")) {
    return "Correo o contraseña incorrectos.";
  }
  if (code.includes("WEAK_PASSWORD")) return "La contraseña debe tener al menos 6 caracteres.";
  if (code.includes("INVALID_EMAIL")) return "Formato de correo electrónico inválido.";
  return `Error de autenticación (${code}). Verifica que el emulador Docker esté activo.`;
}

export function loadStoredAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed.uid || !parsed.idToken || !parsed.email) return null;
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName || parsed.email,
      idToken: parsed.idToken
    };
  } catch {
    return null;
  }
}

export function clearStoredAuthSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function persistAuthSession(session: AuthSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthSession> {
  const res = await fetch(
    `${AUTH_BASE_URL}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true })
    }
  );
  const data = (await res.json()) as {
    localId?: string;
    email?: string;
    displayName?: string;
    idToken?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.idToken || !data.localId) {
    throw new Error(friendlyAuthError(data.error?.message ?? `HTTP_${res.status}`));
  }
  const session: AuthSession = {
    uid: data.localId,
    email: data.email ?? email.trim(),
    displayName: data.displayName || data.email || email.trim(),
    idToken: data.idToken
  };
  persistAuthSession(session);
  return session;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<AuthSession> {
  const res = await fetch(
    `${AUTH_BASE_URL}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true })
    }
  );
  const data = (await res.json()) as {
    localId?: string;
    email?: string;
    idToken?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.idToken || !data.localId) {
    throw new Error(friendlyAuthError(data.error?.message ?? `HTTP_${res.status}`));
  }

  const cleanName = displayName.trim().slice(0, 63) || email.trim();
  let finalToken = data.idToken;

  // Actualizar displayName en Identity Toolkit (Google AIP-148 <= 63 chars)
  try {
    const upd = await fetch(
      `${AUTH_BASE_URL}/identitytoolkit.googleapis.com/v1/accounts:update?key=${API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken: data.idToken,
          displayName: cleanName,
          returnSecureToken: true
        })
      }
    );
    if (upd.ok) {
      const updJson = (await upd.json()) as { idToken?: string };
      if (updJson.idToken) finalToken = updJson.idToken;
    }
  } catch {
    // non-fatal
  }

  const session: AuthSession = {
    uid: data.localId,
    email: data.email ?? email.trim(),
    displayName: cleanName,
    idToken: finalToken
  };
  persistAuthSession(session);
  return session;
}
