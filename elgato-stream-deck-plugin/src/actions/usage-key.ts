import streamDeck, {
	type DidReceiveSettingsEvent,
	type KeyDownEvent,
	SingletonAction,
	type WillAppearEvent,
	type WillDisappearEvent
} from "@elgato/streamdeck";

import { openMenuBarApp } from "../menu-bar";
import { renderKey } from "../render";
import type { LimitId } from "../usage-client";
import { usageStore } from "../usage-store";

export type UsageSettings = {
	label?: string;
	refreshMinutes?: number | string;
};

const DEFAULT_REFRESH_MINUTES = 5;

/**
 * A key showing one usage limit as a percentage. Pressing it opens the Claude Usage menu bar app.
 */
export abstract class UsageKey extends SingletonAction<UsageSettings> {
	protected abstract readonly limitId: LimitId;
	protected abstract readonly defaultLabel: string;

	/** Settings for every visible key, so a refresh can redraw them all without asking Stream Deck. */
	private settings = new Map<string, UsageSettings>();

	constructor() {
		super();
		usageStore.onChange(() => void this.renderAll());
	}

	override onWillAppear(ev: WillAppearEvent<UsageSettings>): void {
		this.track(ev.action.id, ev.payload.settings);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<UsageSettings>): void {
		this.track(ev.action.id, ev.payload.settings);
	}

	override onWillDisappear(ev: WillDisappearEvent<UsageSettings>): void {
		this.settings.delete(ev.action.id);
		usageStore.unwatch(ev.action.id);
	}

	override async onKeyDown(ev: KeyDownEvent<UsageSettings>): Promise<void> {
		void usageStore.refresh();
		try {
			await openMenuBarApp();
		} catch (err) {
			streamDeck.logger.warn(`Couldn't open the Claude Usage menu: ${err}`);
			await ev.action.showAlert();
		}
	}

	private track(id: string, settings: UsageSettings): void {
		this.settings.set(id, settings);
		usageStore.watch(id, Number(settings.refreshMinutes) || DEFAULT_REFRESH_MINUTES);
		void this.render(id);
	}

	private async renderAll(): Promise<void> {
		await Promise.all([...this.settings.keys()].map((id) => this.render(id)));
	}

	private async render(id: string): Promise<void> {
		const key = this.actions.find((a) => a.id === id);
		if (!key?.isKey()) return;
		const { snapshot, error } = usageStore;
		const label = this.settings.get(id)?.label?.trim() || this.defaultLabel;
		await key.setImage(renderKey(label, snapshot?.[this.limitId], !!snapshot, error));
	}
}
