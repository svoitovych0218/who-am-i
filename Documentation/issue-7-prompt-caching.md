# Issue 7: Prompt Caching

## Feature description

Anthropic prompt caching was added to the `/api/question` Claude call. The system prompt — which embeds the day's secret word and game rules — is identical for every question a user asks within a day, making it a prime candidate for caching.

By marking the system prompt block with `cache_control: { type: "ephemeral" }`, Anthropic's API caches the processed prompt tokens server-side. Subsequent requests that hit the cache pay ~10% of the normal input token cost, resulting in roughly a 90% reduction in token spend for repeated questions against the same word.

## Architecture decisions

- **Array-form `system` param**: The Anthropic SDK (≥ 0.35) accepts `system` as either a plain string or an `Array<TextBlockParam>`. Switching to the array form is required to attach `cache_control` to the block. The change is backward-compatible with the rest of the call.
- **No beta header needed**: SDK version 0.100.1 ships prompt caching as a generally-available feature. The `anthropic-beta: prompt-caching-2024-07-31` header is only needed for older SDK versions and was omitted here.
- **Single cache breakpoint**: The entire system prompt is one block with a single `cache_control: { type: "ephemeral" }` marker. This is the minimal, sufficient approach — no splitting is needed because the cached content (word + rules) is a single logical unit.
- **Cache hit verification**: A cache hit is observable via `usage.cache_read_input_tokens > 0` in the raw API response. The implementation does not surface this to callers; it is an infrastructure-level cost optimisation with no user-facing behaviour change.

## Stack / technologies used

- **Backend**: Node.js, `@anthropic-ai/sdk` 0.100.1
- **Anthropic API**: Prompt caching (`cache_control: { type: "ephemeral" }`) on `messages.create`

## Key files changed

| File | Change |
|------|--------|
| `backend/src/claudeQuestion.js` | Converted `system` from a plain string to an array containing a single `TextBlockParam` with `cache_control: { type: "ephemeral" }` |
