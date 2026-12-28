# Contributing to Litavello

Start with the [repository map](AGENTS.md). For website integrations, follow the [connection checks](.agents/skills/litavello-integration/SKILL.md). Fork the project and create a focused branch from main. Use Node.js 24, pnpm 11.25.0 and Python 3.13 as in CI. In a POSIX shell or WSL, activate a virtual environment outside the checkout before installing the gateway requirements.

    pnpm install --frozen-lockfile
    python -m pip install -r gateway/requirements.txt
    pnpm run dev:demo

Use fictional data. Keep .env, .deploy, databases, production tokens and customer assets out of commits and screenshots.

## Tests

    node scripts/check-docs.mjs
    node scripts/check-publishing.mjs
    pnpm run test:migrations
    pnpm run build:server
    pnpm test
    pnpm run test:config
    pnpm run build

Build the server again after generating the static demo. Both builds use .output. Run integration tests in an isolated environment without production service variables.

## Language packs

English is the default. Copy i18n/packs/fr.json to a new locale name such as es.json, set name and map English interface phrases to translated text in messages. Untranslated phrases use English. Preserve placeholders, avoid code and HTML and rebuild. Add the locale to NUXT_PUBLIC_LANGUAGES when restricted. Article languages are configured independently in suite.languages. Include a screenshot showing the language selector and a translated page.

## Extensions

Read extensions/README.md. Register a trusted module and its rights, add a panel, validate server operations, document Docker settings and include a test with the module disabled. Never load arbitrary remote JavaScript. Include both English and Russian labels.

## Pull requests

Explain the user-visible change, test steps and any data migration or new permissions. Update the affected folder README and root guides. Changes are contributed under MIT. For security issues use private reporting as described in SECURITY.md.
