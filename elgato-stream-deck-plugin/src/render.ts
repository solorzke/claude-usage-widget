import type { UsageError, UsageLimit } from "./usage-client";

const SIZE = 144;
const ORANGE = "#FF9F0A";
const RED = "#FF453A";
const FONT = "Helvetica Neue, Helvetica, Arial, sans-serif";

type Theme = { bg: string; text: string; muted: string };

const DEFAULT: Theme = { bg: "#1C1C1E", text: "#FFFFFF", muted: "#98989D" };
/** 70–79%. */
const WARNING: Theme = { bg: "#FFD60A", text: "#000000", muted: "rgba(0,0,0,0.65)" };
/** 80% and up. A deeper red than RED so white text stays readable on it. */
const CRITICAL: Theme = { bg: "#D70015", text: "#FFFFFF", muted: "rgba(255,255,255,0.8)" };

/** Baselines for the label and the percentage, leaving even space above the label and below the number. */
const LABEL_Y = 40;
const VALUE_Y = 106;

/**
 * Builds the key image as an SVG data URL: a label (e.g. "Current" or "Weekly") above one large percentage.
 * The label is drawn here rather than as the Stream Deck title, whose top position sits too close to the edge.
 */
export function renderKey(label: string, limit: UsageLimit | undefined, hasData: boolean, error: UsageError | undefined, now = new Date()): string {
	// When checks are failing and the cached window has already reset, the real usage is unknown.
	// Show the error instead of a 0% that looks like a real reading.
	const unknown = error !== undefined && limit?.resetsAt !== undefined && limit.resetsAt <= now;
	const percent = limit && !unknown ? Math.round(percentAt(limit, now)) : undefined;
	const theme = themeFor(percent);

	let body = text(label, LABEL_Y, 20, theme.muted, 600);
	if (!hasData || unknown) {
		body += text(error ? error.label : "…", VALUE_Y - 10, 18, error ? RED : theme.muted);
	} else if (percent === undefined) {
		body += text("—", VALUE_Y, 56, theme.muted);
	} else {
		body += `<text x="72" y="${VALUE_Y}" font-family="${FONT}" font-weight="700" fill="${theme.text}" text-anchor="middle">`
			+ `<tspan font-size="56">${percent}</tspan><tspan font-size="30">%</tspan></text>`;
	}
	// A stale-data dot when the last check failed but older numbers are still on screen.
	if (hasData && error && !unknown) body += `<circle cx="132" cy="132" r="6" fill="${theme === DEFAULT ? ORANGE : theme.text}"/>`;

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">`
		+ `<rect width="${SIZE}" height="${SIZE}" fill="${theme.bg}"/>${body}</svg>`;
	return `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
}

function text(value: string, y: number, size: number, fill: string, weight = 700): string {
	return `<text x="72" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="middle">${escape(value)}</text>`;
}

/** Once a window's reset time passes, its usage is back to zero even before the next poll. */
function percentAt(limit: UsageLimit, now: Date): number {
	if (limit.resetsAt && limit.resetsAt <= now) return 0;
	return limit.percent;
}

/** Thresholds use the rounded number shown on the key, so 79.6% displays as 80% and turns red. */
function themeFor(percent: number | undefined): Theme {
	if (percent === undefined) return DEFAULT;
	if (percent >= 80) return CRITICAL;
	if (percent >= 70) return WARNING;
	return DEFAULT;
}

function escape(value: string): string {
	return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
