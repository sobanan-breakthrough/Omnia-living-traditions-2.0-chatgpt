# Environment and initial audit

The supplied input was a product specification; no existing Omnia application
repository was present. This is the first implementation of the Codex v2 edition,
not a claim that a separate deployed v1 was upgraded.

Selected profile: ChatGPT Sites, Vinext/React/TypeScript, Cloudflare Worker,
managed D1 with Drizzle, trusted ChatGPT dispatch identity. A clean supported
starter was used. Node 24 is available for developer tooling and tests; the
deployed application runs in Workers, not a persistent Node process.

The project was created owner-private. The owner explicitly enables application
administration through the setup action, which binds the trusted user ID once.
Never enable this bootstrap on a broader audience. Private service refresh relies
on the platform's owner-private dispatch access; disable it before changing access.

Real source access was tested separately from model search results. Approved
automated adapters are limited to the reviewed LBC, Quaker and current Ramana
origins. Other sources remain manual/research-only. See SOURCE_RESEARCH.md.

No OpenAI API key/model or email provider is configured. Source search and in-app
notifications work independently. Do not describe generated AI answers or email
delivery as live-verified until their actual configured calls are exercised.
