import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * Google sign-in, authorization code flow with PKCE. Server only.
 * Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from a Google Cloud OAuth
 * client of type "Web application", with <APP_URL>/api/admin/auth/callback as
 * an authorized redirect URI.
 */
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

function clientId(): string {
    const value = process.env.GOOGLE_CLIENT_ID;
    if (!value) throw new Error("GOOGLE_CLIENT_ID is not set");
    return value;
}

function clientSecret(): string {
    const value = process.env.GOOGLE_CLIENT_SECRET;
    if (!value) throw new Error("GOOGLE_CLIENT_SECRET is not set");
    return value;
}

function base64url(bytes: Uint8Array): string {
    return Buffer.from(bytes).toString("base64url");
}

export function randomToken(): string {
    return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function pkceChallenge(verifier: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    return base64url(new Uint8Array(digest));
}

export function redirectUri(origin: string): string {
    return `${(process.env.APP_URL ?? origin).replace(/\/+$/, "")}/api/admin/auth/callback`;
}

export function authorizationUrl(origin: string, state: string, challenge: string): string {
    const params = new URLSearchParams({
        client_id: clientId(),
        redirect_uri: redirectUri(origin),
        response_type: "code",
        scope: "openid email",
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
        prompt: "select_account"
    });
    return `${AUTH_URL}?${params}`;
}

/** Exchanges the code and returns the verified email of the Google account. */
export async function exchangeCode(origin: string, code: string, verifier: string): Promise<string> {
    const res = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            code,
            client_id: clientId(),
            client_secret: clientSecret(),
            redirect_uri: redirectUri(origin),
            grant_type: "authorization_code",
            code_verifier: verifier
        }),
        cache: "no-store"
    });
    const body = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string };
    if (!res.ok || !body.id_token) {
        throw new Error(`Google token exchange failed: ${body.error ?? res.status}`);
    }

    const { payload } = await jwtVerify(body.id_token, JWKS, {
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: clientId()
    });
    if (payload.email_verified !== true || typeof payload.email !== "string") {
        throw new Error("Google account has no verified email");
    }
    return payload.email.toLowerCase();
}
