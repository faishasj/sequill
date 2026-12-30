# Release smoke test

Run this on each platform before publishing a draft release (step 4 of [releasing](releasing.md)), using the installers attached to the draft, not a development build. It takes about 15 minutes a platform. Note anything that fails in an issue with the platform, the version and the step, and don't publish until it's fixed or judged harmless.

Platforms to cover:

- macOS on Apple Silicon (`arm64.dmg`), and on Intel (`x64.dmg`) when a Mac with one is at hand
- Windows 11 x64 (`Setup.exe`)
- Ubuntu or Debian x64 (`.deb`); Fedora (`.rpm`) when there's time

Use a fresh test account or virtual machine so you can check the first launch. If reusing a test account, quit Sequill and move its app data folder to a safe location before testing (`~/Library/Application Support/Sequill` on macOS, `%APPDATA%\Sequill` on Windows, `~/.config/Sequill` on Linux). This folder may contain settings and a recovery copy of an unsaved story. After testing, quit Sequill, move the test data aside and restore the original folder. Don't delete app data from your everyday authoring account.

## Install

- [ ] macOS: the `.dmg` opens without a Gatekeeper warning, shows Sequill beside Applications, and the copied app opens without "unidentified developer" or "damaged" warnings
- [ ] Windows: `Setup.exe` installs without asking where, opens Sequill when it finishes, and adds a Start menu entry and a desktop shortcut. SmartScreen may warn while builds are unsigned. For the installer from the draft release you're testing, choose **More info › Run anyway** if prompted
- [ ] Linux: `sudo apt install ./sequill_<version>_amd64.deb` (or `sudo dnf install ./sequill-<version>-1.x86_64.rpm`) installs, and Sequill shows in the app launcher with its icon
- [ ] The splash shows, then the Welcome screen, in Dark mode (the default until Color mode is changed)
- [ ] The app icon is right in the Dock, taskbar or launcher, and in the window switcher

## Window

- [ ] The title bar draws the app's own strip; on Windows and Linux the minimize, maximize and close buttons sit at its right and match the color mode, and switching color mode in Settings recolors them
- [ ] The window drags by the title bar, resizes from its edges, and maximizes by double-clicking the title bar
- [ ] Windows and Linux: the Menu button at the left of the title bar opens Sequill, File, Edit and Help
- [ ] Help › About Sequill (Sequill › About Sequill on macOS) shows the release's version and this year in the copyright; **sequill.app** and **Source code** open in the browser
- [ ] Help › Documentation opens the docs in the browser
- [ ] There's no Toggle Developer Tools in the Help menu

## Stories

- [ ] New story: type a title, pick a theme, add a node, type into it, then File › Save to a new file. The title bar shows the story's title, and the status bar the file's path
- [ ] File › Open example › The Last Light (Inkwell) opens, asking first about the unsaved changes if there are any
- [ ] The Run tab plays it: type a reply that matches by meaning rather than word for word (it uses the Small meaning model), and pick a choice
- [ ] Story settings › Replies: switch the meaning model to Large, then Run again and type a reply. It matches with no "meaning model failed to load" error
- [ ] Assets › Images: add a picture, insert it in two nodes with the Content tab's **Image** button, then open it and **Replace…** it: both nodes show the new one
- [ ] Assets › Sounds: add an mp3 and an ogg, set **Play music** to the mp3 and **Play sound** to the ogg in a node's On enter, and run the story: both play, the music loops, and mute silences them. **Set volume** and **Stop music** in later nodes fade the music
- [ ] Every other example opens and runs to its first choice or reply, with its fonts and pictures
- [ ] Settings › Images: in all four positions, a canvas node with a photo and one with an SVG that has only a `viewBox` show their image, and double-clicking the node's bottom edge fits its height without cutting off the text
- [ ] Right-click empty canvas and choose **Auto-layout**: the nodes line up from left to right, and one Undo puts them back
- [ ] Save the example as a file, quit, reopen Sequill: it's under Recent on the Welcome screen and opens from there
- [ ] macOS and Windows: a `.sequill` file shows Sequill's document icon in Finder or Explorer, and double-clicking it opens it in Sequill, both when Sequill is closed and when it's already running (one window, not two)
- [ ] Linux: `sequill path/to/story.sequill` opens the file, in the running Sequill if there is one (the packages don't register the file type yet)
- [ ] Autosave: edit a saved story, wait two seconds, and the status bar reads Saved; quit and reopen, and the edit is there
- [ ] Recovery: edit a new, never-saved story and wait a few seconds for the recovery copy to be written, then force-quit Sequill (Activity Monitor, Task Manager or `kill`). On the next launch the Welcome screen says Sequill quit unexpectedly; Close it, and it offers to restore the story, and Restore brings the edit back
- [ ] New story with the Bitquest theme and a path that needs a certain reply: a reply that matches nothing leaves the node on screen with the error under it, and a matching one then shows only that reply and the next node

## Crash reports

- [ ] After the force quit above, the notice's **Show crash reports** opens the logs folder (`~/Library/Logs/Sequill` on macOS, `%APPDATA%\Sequill\logs` on Windows, `~/.config/Sequill/logs` on Linux), and **Report on GitHub** opens a new issue on the bug report form with the version and OS filled in. Don't submit it
- [ ] Quit normally and reopen: no notice
- [ ] Help › Report a problem opens the same form, and Help › Show crash reports the same folder

## Export

- [ ] Export the Last Light as an HTML file and open it in a browser: it plays, matches a reply by meaning, and resumes where it left off after a reload
- [ ] Export it as a ZIP, unzip it and open `index.html`: same as above, with `css/`, `js/` and `js/meaning.js` beside it
- [ ] Export a Bitquest or Phosphor story: its fonts and pictures show in the browser with the network off
- [ ] Export the story with the sounds, with **Play sound** and a second, several-minute **Play music** in a later node: the first music starts at the first click or key, and the other two start together when their node is reached, in Chrome, Firefox and Safari, and on an iPhone
- [ ] Reveal in Finder (Show in folder off macOS) shows the exported file

## Settings

- [ ] Sequill › Settings… (⌘, or Ctrl+,) opens, and every tab shows
- [ ] Color mode: Light, Dark and High contrast change the editor, the title bar and the Dock or taskbar icon; System follows the OS when it changes
- [ ] Text size changes the editor's size, and survives a restart
- [ ] Language: English (UK) changes "Color mode" to "Colour mode" and the menus too
- [ ] Updates: the row shows On by default on macOS and Windows, and isn't there on Linux
- [ ] Sequill › Check for updates… says Sequill is up to date on macOS and Windows, and isn't there on Linux

## Quit and uninstall

- [ ] Quitting with unsaved changes and Autosave off asks first; Cancel keeps the window
- [ ] macOS: ⌘Q quits; closing the window leaves Sequill in the Dock, and clicking it opens the Welcome screen
- [ ] Windows and Linux: File › Exit quits, and so does closing the window
- [ ] macOS: dragging Sequill to the Bin removes it
- [ ] Windows: Settings › Apps › Sequill › Uninstall removes it, its shortcuts and the `.sequill` file type
- [ ] Linux: `sudo apt remove sequill` (or `sudo dnf remove sequill`) removes it and its launcher entry

## After publishing: updates (macOS and Windows)

These aren't part of the check before publishing, since only a published release is offered as an update. Run them once the release is out, on two installs of the release before this one (a second machine or a VM), and fix anything that fails in the next release.

- [ ] Before publishing, turn Updates off in Settings on one of the older installs, and leave it on in the other
- [ ] Once this release is published, the install with Updates on downloads it within a few hours (or at its next launch) and asks to restart; Restart now opens the new version, as About shows
- [ ] The install with Updates off still runs the older version after a launch and a few hours open; there, Sequill › Check for updates… says it's downloading, then asks to restart
