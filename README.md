<picture>
  <source media="(prefers-color-scheme: light)" srcset="public/icon-light.png">
  <img src="public/icon-dark.png" alt="Sequill app icon" width="96">
</picture>

# [Sequill](https://sequill.app/)

[![MIT licence](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)
[![Checks](https://github.com/faishasj/sequill/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/faishasj/sequill/actions/workflows/checks.yml)
[![Coverage](https://codecov.io/gh/faishasj/sequill/graph/badge.svg)](https://codecov.io/gh/faishasj/sequill)
[![Latest release](https://img.shields.io/github/v/release/faishasj/sequill?label=release)](https://github.com/faishasj/sequill/releases)

Sequill is a free, open-source desktop application for creating interactive fiction, with a visual story editor and built-in natural language processing. Write text adventures, choice-based stories, chat fiction or visual novels as a graph of nodes and paths. Test your story as you write, then publish it as a standalone web page.

[Download Sequill](https://sequill.app/) · [Documentation](https://sequill.app/docs/)

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/images/editor-light.png">
  <img src="docs/images/editor-dark.png" alt="The Last Light open in Sequill, with its branching graph, node content, story preview and variables visible together.">
</picture>

*The Last Light*, one of the stories included with Sequill. See the [editor overview](https://sequill.app/docs/start-here/the-editor/) for a guide to the numbered areas.

## Features

- **Story structure.** Arrange [nodes and paths](https://sequill.app/docs/structure/nodes-and-paths/) on a visual canvas. Reuse sections of a story with [portals](https://sequill.app/docs/structure/portals/).
- **Reader interaction.** Let readers pick [choices and links](https://sequill.app/docs/structure/choices-and-links/) or type replies.
- **Natural language processing.** Let readers interact with stories in their own words. Match English replies and text variables [by meaning](https://sequill.app/docs/state/conditions-and-actions/#meaning-based-matching) rather than exact wording, using built-in language models, configurable minimum similarity and a reply testing tool. You write the story and control its paths; the models match text rather than generate story content.
- **Story logic.** Use [variables](https://sequill.app/docs/state/variables/) and [conditions and actions](https://sequill.app/docs/state/conditions-and-actions/) to remember and respond to what the reader has done.
- **Testing.** Play your story in the [Run tab](https://sequill.app/docs/run-and-export/run/), watch variables change, step back and find [problems](https://sequill.app/docs/run-and-export/problems/) before publishing.
- **Customisation.** Choose a built-in theme, change its appearance with [custom CSS](https://sequill.app/docs/advanced/custom-css/) and extend the story's behaviour with [scripts](https://sequill.app/docs/advanced/scripts/).
- **Publishing.** [Export your story](https://sequill.app/docs/run-and-export/export/) as a self-contained HTML file or a ZIP of separate files. Readers can play it in a browser without installing Sequill or connecting to the internet.

### How meaning-based matching works

Sequill includes two embedding models: Small (8 MB), based on MinishLab's [potion-base-8M](https://huggingface.co/minishlab/potion-base-8M) static Model2Vec embeddings, and Large (24 MB), based on MongoDB's [mdbr-leaf-mt](https://huggingface.co/MongoDB/mdbr-leaf-mt) transformer.

The [meaning engine](src/lib/meaning.ts) compares the reader's reply or a text variable with author-defined phrases using cosine similarity. Authors set minimum similarity at story or node level and can inspect match scores in the editor. Both models run locally, and exports with meaning-based conditions include the selected model and its licence notice, with no external inference service, API key or internet connection required. See the [model definitions](src/meaning-models.ts) and [licence notices](assets/models/LICENSE.txt) for details.

## Get started

Download the app from [sequill.app](https://sequill.app/). Installers are built for macOS (Apple Silicon and Intel), Windows (x64) and Linux (x64).

Follow [Your first story](https://sequill.app/docs/start-here/your-first-story/) to create, test and publish a short interactive story, or open one of the included examples.

## Build from source

Sequill is built with Electron, TypeScript and React.

### Prerequisites

- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org/en/download) 22.13 or later
- [npm](https://docs.npmjs.com/try-the-latest-stable-version-of-npm) 11.9.0 (the version recorded in `package.json`)
- To package the app on a Mac: macOS 26 and [Xcode](https://developer.apple.com/xcode/) 26, or later

### Clone and run

1. Clone the repository and open its folder:

   ```sh
   git clone https://github.com/faishasj/sequill.git
   cd sequill
   ```

2. Install the dependencies from the lockfile:

   ```sh
   npm ci
   ```

3. Build and open the app in development mode:

   ```sh
   npm start
   ```

### Development commands

| Command | What it does |
| --- | --- |
| `npm start` | Builds the app in development mode and opens it |
| `npm test` | Runs the Jest tests |
| `npm test -- --coverage` | Runs the tests and writes a coverage report to `coverage/index.html` |
| `npm run lint` | Checks the code with ESLint |
| `npx tsc --noEmit` | Checks TypeScript types |
| `npm run package` | Creates the packaged app in `out` |
| `npm run make` | Builds installers for your platform into `out/make` |

[Develop Sequill](https://sequill.app/docs/contributing/develop/) explains the code and development workflow. [Releasing](docs/releasing.md) covers how releases are built.

## Contributing

Bug reports, ideas, translations and pull requests are welcome. Read [Contributing to Sequill](CONTRIBUTING.md) for how to get involved. Follow the [code of conduct](CODE_OF_CONDUCT.md), and report security problems privately as described in the [security policy](SECURITY.md).

## Licence

Sequill is licensed under the MIT licence. See [LICENSE](LICENSE) for details. The bundled meaning models have their own [licence notices](assets/models/LICENSE.txt).
