import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

/** Bundle ID of the Claude Usage menu bar app in this repo (`App/`). */
const BUNDLE_ID = "com.solorzke.ClaudeUsage";

// SwiftUI's MenuBarExtra has no API to open itself, so click its status item through Accessibility.
const CLICK = `tell application "System Events" to tell (first process whose bundle identifier is "${BUNDLE_ID}") to click menu bar item 1 of menu bar 2`;

/**
 * Opens the Claude Usage menu bar app's menu, launching the app first if it isn't running.
 * The first use asks to let Stream Deck control System Events, and needs Stream Deck allowed
 * under System Settings → Privacy & Security → Accessibility.
 */
export async function openMenuBarApp(): Promise<void> {
	try {
		await run("/usr/bin/osascript", ["-e", CLICK]);
	} catch {
		await run("/usr/bin/open", ["-g", "-b", BUNDLE_ID]);
		await sleep(1500);
		await run("/usr/bin/osascript", ["-e", CLICK]);
	}
}
