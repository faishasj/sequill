# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue. Open the repository's **Security** tab and choose **Report a vulnerability**. If private reporting is unavailable or you can't use GitHub, email [faisha@faisha.dev](mailto:faisha@faisha.dev) instead.

Include what an attacker can do, the steps or a small story file that demonstrates the problem, and the Sequill version and operating system. Find the version under **Sequill › About Sequill** on macOS or **Help › About Sequill** on Windows and Linux.

Sequill is maintained by one person, so expect a first reply within two weeks. Once a fix is released, the advisory is published with credit to you, unless you'd rather stay anonymous.

## Supported versions

Fixes go into the latest release only. Update Sequill before reporting, in case the problem is already fixed.

## Scope

Reports we want to hear about include:

- A story file causing unintended access to the editor, your files or the network, or a story script in the Run tab reaching any of these despite its sandbox.
- Untrusted external content loading or running inside the editor, or a story navigating away from its sandboxed frame.
- An exported story running code its author didn't write, such as code injected through a reader's reply.

An exported story running its own author's script is by design: scripts are part of the story, like the page they run on. Checking for updates and opening documentation or links in the system browser at the user's request are also expected behaviour.
