import streamDeck from "@elgato/streamdeck";

import { fetchUsage, UsageError, type UsageSnapshot } from "./usage-client";

type Listener = () => void;

/** Refreshes closer together than this re-render instead of calling the API again. */
const MIN_REFRESH_MS = 15_000;

/**
 * One poller shared by every visible key, so several keys still make a single request per interval.
 * Each key registers the interval it wants with `watch`; the fastest one wins.
 */
class UsageStore {
	snapshot?: UsageSnapshot;
	error?: UsageError;

	private listeners = new Set<Listener>();
	private watchers = new Map<string, number>();
	private inFlight?: Promise<void>;
	private pollTimer?: NodeJS.Timeout;
	private pollMinutes?: number;

	onChange(listener: Listener): void {
		this.listeners.add(listener);
	}

	/** Starts polling for a visible key, or updates the interval it asked for. */
	watch(id: string, minutes: number): void {
		const first = this.watchers.size === 0;
		this.watchers.set(id, Math.max(1, minutes));
		this.applyInterval();
		if (first) void this.refresh();
	}

	unwatch(id: string): void {
		this.watchers.delete(id);
		this.applyInterval();
	}

	refresh(): Promise<void> {
		if (this.snapshot && !this.error && Date.now() - this.snapshot.fetchedAt.getTime() < MIN_REFRESH_MS) {
			this.notify();
			return Promise.resolve();
		}
		this.inFlight ??= fetchUsage()
			.then((snapshot) => {
				this.snapshot = snapshot;
				this.error = undefined;
			})
			.catch((err: unknown) => {
				// Keep showing the last known numbers; the key marks them as stale.
				this.error = err instanceof UsageError ? err : new UsageError(String(err), "Error");
				streamDeck.logger.warn(this.error.message);
			})
			.finally(() => {
				this.inFlight = undefined;
				this.notify();
			});
		return this.inFlight;
	}

	private applyInterval(): void {
		const minutes = this.watchers.size ? Math.min(...this.watchers.values()) : undefined;
		if (minutes === this.pollMinutes) return;
		this.pollMinutes = minutes;
		clearInterval(this.pollTimer);
		this.pollTimer = minutes ? setInterval(() => void this.refresh(), minutes * 60_000) : undefined;
	}

	private notify(): void {
		this.listeners.forEach((listener) => listener());
	}
}

export const usageStore = new UsageStore();
