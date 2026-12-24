# Claude Usage for Stream Deck

An Elgato Stream Deck plugin that shows your Claude plan usage as a percentage on a key. There are two actions, one per limit: **Current Session** (the 5-hour window) and **Weekly**.

> Unofficial and not affiliated with Anthropic. It reads the same usage data Claude Code's `/usage` command shows, using the same approach as the macOS widget in this repo.

## How it works

- The plugin reads the login Claude Code already stores in your Keychain (`Claude Code-credentials`) through `/usr/bin/security`, so there's no extra Keychain prompt.
- It calls Anthropic's usage endpoint every few minutes (1–60, default 5). All keys share one poller, so several keys still make a single request.
- Your login token is read at runtime only. It is never written to disk, logged, or sent anywhere except Anthropic's API.
- Pressing a key opens the **Claude Usage** menu bar app from this repo (launching it if needed) and checks usage again.

## Requirements

- macOS 12 or later
- Stream Deck app 7.1 or later
- Node.js 20+ and npm (to build)
- **Claude Code** installed and signed in with a Claude subscription (run `claude` once and log in)
- Optional, for press-to-open: the **Claude Usage** menu bar app from this repo, installed with `./build.sh`

## Install

```sh
cd elgato-stream-deck-plugin
npm install
npm run build
npm run link        # symlinks the plugin into Stream Deck's Plugins folder
```

Then quit and reopen the Stream Deck app. Stream Deck only picks up newly linked plugins, and new actions, when it launches.

Find **Claude Usage** in the actions list and drag **Current Session** and/or **Weekly** onto keys.

### Allow press-to-open

The menu bar app has no API to open its menu, so the plugin clicks its menu bar icon through macOS Accessibility. The first key press asks:

1. **"Stream Deck wants access to control System Events"**: click **Allow**.
2. If nothing opens, go to **System Settings → Privacy & Security → Accessibility** and turn on **Elgato Stream Deck**.

Usage numbers work without either permission. Only the press action needs them.

## Using it

- Each key shows a label above one large percentage. The label defaults to **Current** or **Weekly**. Change it with **Label** in the key's settings. The plugin draws the label itself so it can sit a little in from the top edge, so leave Stream Deck's own title field empty.
- The key changes color as usage climbs: dark below 70%, **yellow with black text** from 70–79%, and **red with white text** from 80%. Thresholds use the rounded number shown, so 79.6% shows as 80% and turns red.
- **Check every** (1, 2, 5, 10, 15, 30, or 60 minutes) is also in the key's settings. If keys disagree, the fastest one wins.
- When a window's reset time passes, the key shows 0% until the next check confirms it. If checks are failing at that point, the key shows the error (e.g. **"Sign in"**) instead, because the real usage is unknown.

## Troubleshooting

- **Orange dot in the corner**: the last check failed, so the number is from the previous successful check. Press the key to retry.
- **"Login expired"**: Claude Code's login token lasts a few hours and is renewed whenever you use Claude Code. Run any Claude Code command and the key recovers on the next check.
- **"Sign in"**: no Claude Code login was found. Run `claude` and sign in. The plugin log line says why (the `security` exit code and error). If it reports `SecKeychainSearchCreateFromAttributes: One or more parameters passed to a function were not valid` while `security find-generic-password -s "Claude Code-credentials"` works in Terminal, Stream Deck has lost its Keychain access: quit and reopen Stream Deck.
- **Key shows a warning triangle on press**: the menu bar app couldn't be opened. Check the Accessibility permission above, and that **Claude Usage.app** is installed.
- **Numbers look wrong or the key breaks after an update.** The usage endpoint is undocumented and may change. Parsing lives in `src/usage-client.ts`.
- **Logs**: `com.solorzke.claude-usage.sdPlugin/logs/` and `~/Library/Logs/ElgatoStreamDeck/StreamDeck.log`.

## Development

```sh
npm run watch      # rebuild on save and restart the plugin in Stream Deck
npm run validate   # check the manifest and assets
npm run pack       # build a distributable .streamDeckPlugin into dist/
```

## Uninstall

Remove the keys, then delete the link and restart Stream Deck:

```sh
rm ~/Library/Application\ Support/com.elgato.StreamDeck/Plugins/com.solorzke.claude-usage.sdPlugin
```

## Project layout

| Path | What it is |
| --- | --- |
| `src/usage-client.ts` | Keychain read, usage request, response parsing |
| `src/usage-store.ts` | Shared poller used by every key |
| `src/render.ts` | Draws the key as SVG |
| `src/menu-bar.ts` | Opens the Claude Usage menu bar app |
| `src/actions/` | `usage-key.ts` (shared key behavior), `session-usage.ts`, `weekly-usage.ts` |
| `com.solorzke.claude-usage.sdPlugin/` | Manifest, icons, property inspector (`bin/` is build output) |

## License

MIT. See [LICENSE](../LICENSE).
