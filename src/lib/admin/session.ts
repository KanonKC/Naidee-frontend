import { SignJWT, jwtVerify } from "jose";

/**
 * Admin session: a signed JWT in an httpOnly cookie. Server only. The cookie
 * only proves which Google account signed in; the allowlist is checked again
 * on every request, so removing an email from ADMIN_EMAILS locks it out at
 * once, without waiting for the cookie to expire.
 */
export const SESSION_COOKIE = "naidee_admin";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface AdminSession {
    email: string;
}

function secret(): Uint8Array {
    const value = process.env.ADMIN_SESSION_SECRET ?? "";
    if (value.length < 32) {
        throw new Error("ADMIN_SESSION_SECRET must be at least 32 characters");
    }
    return new TextEncoder().encode(value);
}

export function adminEmails(): string[] {
    return (process.env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
    return adminEmails().includes(email.trim().toLowerCase());
}

export async function createSessionToken(email: string): Promise<string> {
    return new SignJWT({ email: email.toLowerCase() })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
        .setAudience("naidee-admin")
        .sign(secret());
}

/** Returns the session when the token is valid and its email is still allowed. */
export async function verifySessionToken(token: string | undefined): Promise<AdminSession | null> {
    if (!token) return null;
    try {
        const { payload } = await jwtVerify(token, secret(), { audience: "naidee-admin", algorithms: ["HS256"] });
        const email = typeof payload.email === "string" ? payload.email : "";
        return email && isAdminEmail(email) ? { email } : null;
    } catch {
        return null;
    }
}

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
        maxAge
    };
}
