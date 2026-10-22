import { action } from "@elgato/streamdeck";

import { UsageKey } from "./usage-key";

/** The current 5-hour session window. */
@action({ UUID: "com.solorzke.claude-usage.session" })
export class SessionUsage extends UsageKey {
	protected readonly limitId = "session";
	protected readonly defaultLabel = "Current";
}
