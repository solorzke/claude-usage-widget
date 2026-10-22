import { action } from "@elgato/streamdeck";

import { UsageKey } from "./usage-key";

/** The weekly limit across all models. */
@action({ UUID: "com.solorzke.claude-usage.weekly" })
export class WeeklyUsage extends UsageKey {
	protected readonly limitId = "weekly";
	protected readonly defaultLabel = "Weekly";
}
