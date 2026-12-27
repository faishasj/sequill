# Contributing to Sequill

Bug reports, ideas, translations and code contributions are welcome. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Report a bug or suggest a feature

Use [GitHub Issues](https://github.com/faishasj/sequill/issues) to report bugs and suggest features. For a bug, include your Sequill version, operating system, steps to reproduce it, and what you expected to happen. A small example story or screenshot can help.

Report security vulnerabilities privately as described in the [security policy](SECURITY.md), not in a public issue.

## Work on the app

See [Build from source](README.md#build-from-source) for the prerequisites and commands, and [Develop Sequill](https://sequill.app/docs/contributing/develop/) for the code structure and development workflow.

These pages explain how the main parts work:

- [Editor internals](docs/editor-internals.md): state and undo, saving, and the desktop and web versions
- [Story data](docs/story-data.md): what a story holds, and how to change its format
- [Story runtime](docs/story-runtime.md): how stories play in the Run tab and exports
- [Browser storage](docs/browser-storage.md): how the web version keeps stories

Before opening a pull request:

- For code changes, run `npm test`, `npm run lint` and `npx tsc --noEmit`.
- Add or update tests and documentation for changes in behaviour, where applicable.
- Describe what changed and how you checked it. Include screenshots for changes to the interface.

## Translate Sequill

Follow [Translate Sequill](https://sequill.app/docs/contributing/translate/) to add a language or improve an existing translation.
