import streamDeck from "@elgato/streamdeck";

import { SessionUsage } from "./actions/session-usage";
import { WeeklyUsage } from "./actions/weekly-usage";

// "info" keeps the OAuth token out of the logs; "trace" would record every message to Stream Deck.
streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new SessionUsage());
streamDeck.actions.registerAction(new WeeklyUsage());

streamDeck.connect();
