import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export type LimitId = "session" | "weekly";

export type UsageLimit = {
	id: LimitId;
	percent: number;
	resetsAt?: Date;
};

export type UsageSnapshot = {
	session?: UsageLimit;
	weekly?: UsageLimit;
	fetchedAt: Date;
};

/** An error with a short label that fits on a key. */
export class UsageError extends Error {
	constructor(
		message: string,
		readonly label: string
	) {
		super(message);
	}
}

/** Reads Claude Code's OAuth login from the Keychain and calls the same endpoint `/usage` uses. */
export async function fetchUsage(): Promise<UsageSnapshot> {
	const token = await readToken();
	let response: Response;
	try {
		response = await fetch("https://api.anthropic.com/api/oauth/usage", {
			headers: { Authorization: `Bearer ${token}`, "anthropic-beta": "oauth-2025-04-20" },
			signal: AbortSignal.timeout(20_000)
		});
	} catch {
		throw new UsageError("Usage request failed (network).", "Offline");
	}
	if (response.status === 401) throw expired();
	if (!response.ok) throw new UsageError(`Usage request failed (HTTP ${response.status}).`, `HTTP ${response.status}`);
	return parse(await response.json());
}

/**
 * Shells out to /usr/bin/security, which Claude Code's keychain item already trusts,
 * so no extra Keychain prompt is needed and the token never leaves this machine.
 */
async function readToken(): Promise<string> {
	let oauth: { accessToken?: unknown; expiresAt?: unknown } | undefined;
	let detail = "";
	try {
		const { stdout } = await run("/usr/bin/security", ["find-generic-password", "-s", "Claude Code-credentials", "-w"]);
		try {
			oauth = JSON.parse(stdout).claudeAiOauth;
		} catch {
			detail = "keychain item is not JSON";
		}
		if (!oauth && !detail) detail = "keychain item has no claudeAiOauth entry";
	} catch (err) {
		// Missing item, or a Keychain the process can't reach. Keep security's own error (never stdout,
		// which holds the token) so the log says which one it was.
		detail = securityError(err);
	}
	if (typeof oauth?.accessToken !== "string") {
		const reason = detail ? ` (${detail})` : "";
		throw new UsageError(`No Claude Code login found. Run \`claude\` and sign in.${reason}`, "Sign in");
	}
	if (typeof oauth.expiresAt === "number" && oauth.expiresAt < Date.now()) throw expired();
	return oauth.accessToken;
}

/** `security` exit code plus its stderr lines, e.g. "exit 44: SecKeychainSearchCopyNext: The specified item could not be found…". */
function securityError(err: unknown): string {
	const { code, stderr } = (err ?? {}) as { code?: unknown; stderr?: unknown };
	const lines = String(stderr ?? "")
		.split("\n")
		.map((line) => line.replace(/^security:\s*/, "").trim())
		.filter(Boolean);
	const exit = code === undefined ? "security failed" : `security exit ${String(code)}`;
	return lines.length ? `${exit}: ${lines.join(" / ")}` : exit;
}

function expired(): UsageError {
	return new UsageError("Login token expired. Open Claude Code to refresh it.", "Login expired");
}

export function parse(body: unknown): UsageSnapshot {
	const root = (body ?? {}) as Record<string, any>;
	const snapshot: UsageSnapshot = { fetchedAt: new Date() };

	for (const item of Array.isArray(root.limits) ? root.limits : []) {
		const id: LimitId | undefined = item?.kind === "session" ? "session" : item?.kind === "weekly_all" ? "weekly" : undefined;
		if (id && typeof item.percent === "number") {
			snapshot[id] = { id, percent: item.percent, resetsAt: toDate(item.resets_at) };
		}
	}

	// Older response shape: per-window objects with a `utilization` field.
	for (const [key, id] of [["five_hour", "session"], ["seven_day", "weekly"]] as const) {
		const window = root[key];
		if (!snapshot[id] && typeof window?.utilization === "number") {
			snapshot[id] = { id, percent: window.utilization, resetsAt: toDate(window.resets_at) };
		}
	}

	if (!snapshot.session && !snapshot.weekly) {
		throw new UsageError("Unexpected response from the usage API.", "Bad data");
	}
	return snapshot;
}

function toDate(value: unknown): Date | undefined {
	if (typeof value !== "string") return undefined;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? undefined : date;
}
