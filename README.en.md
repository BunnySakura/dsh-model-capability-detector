# dsh-model-capability-detector

When you add or save a third-party API provider in DSH, this plugin fills in each model's context window, maximum output, image support and reasoning levels so you do not have to type them.

> 中文文档：[README.md](README.md)

## Features

- **Fetch available models** enriches the draft for custom providers using `openai-completions`, `openai-responses` or `anthropic-messages`. It does not save the draft. DSH handles discovery for native Gemini (`google-generative-ai`) and other protocols.
- The plugin fills missing fields after provider edits, configuration reloads and startup. For other protocols, it skips the provider listing but can still use catalog data if enabled.
- By default, the plugin preserves values you entered. Both draft import and background detection skip proposed limits that would make maximum output exceed the context window. Other capabilities are still eligible.
- A detection report on the settings page shows where each value came from and why a field stayed empty.

## Installation

Enter this in the DSH **Plugins** page:

```text
https://github.com/BunnySakura/dsh-model-capability-detector
```

To pin a version, append `#<tag>`, for example `#1.4.0`; the tag must already exist on GitHub. A local directory (absolute path) or a `.tgz` archive also works. Installation affects every session in the current profile.

Version 1.9.0 adds DSH `^0.4.0-rc.2` while retaining the previous `0.2.x` and `^0.3.0-rc.2` ranges. The plugin requires Node.js 20.3.0 or later. Your runtime must also meet the Node.js requirements of your DSH release. No build step runs and no install scripts execute. If DSH skipped a linked copy at startup, fully quit and restart DSH after updating the directory.

## Settings

Open **Plugins → Model Capability Detector**.

- **Overview** reads saved settings locally. Search for a channel or model, filter incomplete entries, and expand a model to see sources. Suggestions count as gaps until saved.
- **Look up** checks a model name and an optional channel ID against aliases and public sources. Expand an Overview row and choose **Look up this model** to prefill both fields. Press Enter or click the lookup button to run it.
- **Settings** opens with common options expanded. Switching sections preserves edits. Restoring defaults takes effect when you save.
- **Updates** lets you check for new versions and configure startup checks.

Saved changes take effect immediately except for the startup delay, which applies at the next start. Saving settings triggers detection. With overwrite active, saving and manual detection require confirmation outside preview mode. Future automatic scans follow the saved policy without prompting. Filters only change the display, not the scan scope.

You can also give the plugin a `config` in your profile's `cordis.patch.yml`. Precedence, lowest to highest: built-in defaults, `config`, values saved on the settings page. Saved values live in `$DSH_HOME/model-capability-detector/settings.json` and contain only the options below, never secrets.

| Option | Default | Meaning |
|---|---|---|
| `enabled` | `true` | When off, background detection and Models-page enrichment stop |
| `settingsNs` | `llm-pi-ai` | Settings namespace that holds provider profiles |
| `discoveryTrigger` | `true` | Fill the draft when you click Fetch available models |
| `overwrite` | `false` | Replace existing values with new results |
| `dryRun` | `false` | Compute without writing; pair with logging to see the plan |
| `timeoutMs` | `15000` | Timeout for one provider model-list request |
| `maxResponseBytes` | `4194304` | Provider response size limit; larger responses are cancelled |
| `debounceMs` | `800` | Coalesce rapid provider changes |
| `startupDelayMs` | `3000` | Delay before the startup fallback scan |
| `catalogFallback` | `true` | Allow public sources; when off, even built-in specifications are unused |
| `catalogNumbers` | `true` | Allow public sources to fill context and maximum output |
| `catalogNumericStrategy` | `official` | `official` is the tiered rule; `minimum` and `consensus` are legacy modes |
| `thirdPartySources` | `true` | Allow consulting OpenRouter and LiteLLM |
| `reasoningPreset` | `none` | Preset filled automatically when the sources agree a model reasons but name no level (`openai`, `extended`, `deepseek`, `toggle`); `none` fills nothing. Choosing another preset replaces the levels the previous one wrote and nobody edited |
| `probeEnabled` | `false` | Offer **Probe channel** in the report; it sends a few billable requests to your provider and never runs by itself |
| `openrouterUrl` | `https://openrouter.ai/api/v1/models` | OpenRouter model list address. Point it at a mirror if the default is unreachable; http(s) without credentials only |
| `litellmUrl` | `model_prices_and_context_window.json` in the LiteLLM repository | LiteLLM model table address, same rules |
| `upgradeWritten` | `true` | Upgrade values the plugin wrote earlier when a stronger source appears |
| `modelAliases` | `{}` | Global model-name aliases, format below |
| `routeModelAliases` | `{}` | Aliases keyed by exact provider route ID; override global aliases, at most 64 mappings across all routes |
| `catalogUrl` | `https://models.dev/api.json` | models.dev catalog address; http(s) without credentials only |
| `catalogTimeoutMs` | `30000` | Catalog request timeout |
| `catalogMaxBytes` | `16777216` | Catalog size limit |
| `catalogTtlMs` | `604800000` | Public-source cache lifetime, 7 days |
| `logging` | `false` | Send sanitized diagnostics to the DSH logger |
| `logFile` | `""` | Diagnostic path ending in `.log`, relative to DSH home; a non-empty path also enables logging. Saving it on the settings page requires a path inside DSH home |
| `updateCheckOnStartup` | `false` | Check for a new version about 10 seconds after startup |

An example in `cordis.patch.yml`:

```yaml
- id: dsh-model-capability-detector
  name: dsh-model-capability-detector
  config:
    timeoutMs: 20000
    modelAliases:
      my-gateway-gpt: gpt-4o
```

Invalid values in `config` are ignored and noted in the log; they never stop the plugin from loading.

## Where values come from

Each field takes the first available value from this list; higher entries win:

1. **Provider API:** unambiguous fields in the provider's model list, such as `context_length` or `max_output_tokens`.
2. **Original-provider documentation:** the built-in reviewed record, and models.dev entries that carry an original-provider documentation host.
3. **Third-party consensus:** a value is used when at least two of OpenRouter, LiteLLM and models.dev agree. Numbers within 5% of each other agree and the smaller one is used.
4. **API hints:** ambiguous `max_tokens` fills output only when stronger sources omit it. `max_input_tokens` is an input-limit hint, never a total context window; it is not added to output mechanically.

Reasoning levels come only from the provider API and original-provider records. If the provider lists `deepseek-v4.1-flash` while the original provider only documents the dated `deepseek-v4.1-flash-1017`, and every dated snapshot of that vendor states the same levels, the levels are inferred and shown as "Same-line snapshots" in the report. Context window and maximum output are never inferred this way. An original specification describes the model itself and **does not guarantee a third-party provider exposes the same limits**.

If no explicit alias exists and the original name is unknown, the detector tries the channel's `canonical_model_id`, `canonical_slug` or ID in a keyed model map. Dated snapshots and variants such as `:free` do not fall back to the base model. Meaningful suffixes such as Chinese characters and `+` are preserved.

For an unresolved name, add one line per alias under **Model name aliases** in the form `provider's name = standard model name`. Aliases match exactly, never chain and only redirect metadata lookup; the request ID stays unchanged. An explicit mapping to the same name prevents automatic redirection.

For a deployment name that means different models on different routes, use **Route model aliases**: one `route ID | request model = standard model` per line. Route IDs are case-sensitive; model names are case-insensitive. These mappings take precedence over global aliases and never chain.

```yaml
routeModelAliases:
  gateway-a:
    deployment: gpt-4o
  gateway-b:
    deployment: claude-sonnet-4-5
```

The lookup accepts an optional route ID. Discovery without a route ID can use only global aliases; detection after saving uses the route mapping.

The exact rules are in [Data sources and value rules](docs/data-sources.md).

Keep model capacity separate from compaction policy; see the [rationale and context policy](docs/context-policy.md) (Chinese).

## Detection report

The settings page's **Detection report** lists each provider and model with every field's value and source, and says why an empty field is empty:

| Reason | Meaning | What to do |
|---|---|---|
| No original-provider record | The model was not found | Add an alias, or type the value |
| Original record does not state it | The record has no such item | Type the value |
| Original records disagree | Different original records give different values | Type the value |
| No third-party data | Neither OpenRouter nor LiteLLM lists it | Add an alias, or type the value |
| Only one third-party source | Two are needed | Type the value |
| Third-party sources disagree | Clearly different numbers with equal support | Type the value |
| Public sources are off | `catalogFallback` is `false` | Turn that option on |

**Look up a model name** accepts an optional route ID and shows the mapping and sources without changing settings. The report and lookup do not contact a channel. **Detect again now** may request your channel model list and refreshes the report when finished. These views never show an address, key or header. Channel declarations, model specifications and unconfirmed limits are distinguished; a declaration is not a capacity probe. Output above the configured window produces a warning without rewriting existing values.

## FAQ

**Why does the settings page show a note instead of an Update button?** This copy runs from a development folder linked into the profile (`link:path`). Letting the plugin manager update it replaces the folder the link points to and can delete files in it. Pull the tag with git in that folder, or replace the `link:` entry with the GitHub address.

**Why are so many reasoning levels empty, with no reasoning control in the UI?** DSH treats a custom model without `reasoningEfforts` as non-reasoning. Levels can only come from the provider API and original-provider records; third-party sources carry none, and many original records only state a switch. For such a model the report shows whether the sources think it reasons, and offers two ways forward:
- Pick a preset and apply it by hand (low/medium/high, low/high/max, on/off only, and so on). A preset is a guess about what your provider accepts, so check it first.
- With **Allow probe requests** on, click **Probe channel** to ask your provider which levels it accepts, then decide whether to apply the result. It makes a few billable requests.

You can also pick **Preset for unknown levels** in the settings, so models the sources agree reason are filled automatically. It is off by default.

**Why is reasoning still off after fetching models?** DSH `0.4.0-rc.2` only adopts capacity and input types from discovery. Save the card as-is: the detector fills supported levels when evidence is available, and Overview refreshes saved values automatically. If the native editor still shows an older draft, save your edits and reopen the card. Turning on reasoning first saves a `low/medium/high` template, protected like any manual choice.

**Missing a new model?** Use **Detect again now**. For missing or upgradable fields, this refreshes channel listings and the public catalogs needed for the scan without waiting seven days. Similar names alone do not establish limits.

**Why are there different Off values?** When the channel lists `none` alongside reasoning levels, the plugin keeps `off: "none"`. With `off: null`, the protocol decides how to switch reasoning off. Plain `openai-completions` without a vendor format omits the parameter instead of sending `none`.

**Why did a value change?** By default, a stronger source can replace a value only if it still matches the plugin’s record for the same endpoint and API protocol. Matching DSH’s initial reasoning template alone is not enough. Disable **Upgrade values this plugin wrote** to stop automatic upgrades.

**Do I need to start over when switching providers?** No. By default, the plugin keeps existing values and fills blanks when the endpoint or protocol changes, or when an older record lacks an endpoint hash. To check a field against the new provider, clear that field and save.

**How do I make it overwrite existing values?** Turn on `overwrite`, or clear the field and save.

**How do I avoid all public sources?** Set `catalogFallback` to `false` to use the provider API only. To avoid just OpenRouter and LiteLLM, set `thirdPartySources` to `false`.

**Fetch available models does nothing or fails?** The plugin attaches by wrapping DSH's `llm.discoverModels` method, which a DSH update may break. Set `discoveryTrigger` to `false` to turn that off; background filling after saves and reloads is unaffected.

## Privacy and network use

- **Provider requests:** `GET {baseURL}/models` (`/v1/models` for Anthropic) to the provider you configured. API keys are read from DSH's credential service at call time, and redirects are rejected.
- **Channel probe:** off by default. With **Allow probe requests** on, and only when you click **Probe channel** for one model, about eight tiny chat requests go to that provider (`POST {baseURL}/chat/completions`, a fixed prompt, at most 256 output tokens each, billable). The result holds which levels were accepted, never an answer, address or key.
- **Public sources:** the models.dev catalog, `openrouter.ai/api/v1/models`, and LiteLLM's `model_prices_and_context_window.json` on GitHub. The OpenRouter and LiteLLM addresses can be replaced with mirrors. Requests carry no credentials or user data, and responses are size-limited.
- **Update checks:** off by default; when on, only this project's GitHub Releases are contacted.
- **Local files**, all under `$DSH_HOME`, with no keys, provider addresses or request headers:
  - `cache/model-capability-detector/` holds public-source caches and write receipts. Receipts use hashes to match the route, model, field, endpoint and protocol. They do not store plaintext URLs, headers or API keys.
  - `model-capability-detector/settings.json` holds the values saved on the settings page.
- **Logging** is entirely off by default. When on, URL credentials, query strings and common credential patterns are redacted. Route and model names can still describe your deployment, so review logs before sharing them.

## Updates

**Check for updates** on the settings page reads the latest stable release of this project on GitHub. When a newer version exists, confirming hands the install to DSH's plugin manager, which decides on compatibility, script approval and whether a restart is needed. The read-only Agent tool `model_capability_detector_updates` can query but never install.

See the [changelog](CHANGELOG.md) for version history.

## Documentation

- [Design and architecture](docs/architecture.md) (Chinese)
- [Data sources and value rules](docs/data-sources.md) (Chinese)
- [Development and releases](docs/development.md) (Chinese)

## License

[MIT](LICENSE)
