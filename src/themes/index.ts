import { t } from "../i18n";
import {
  getFontNotice,
  IBM_PLEX_MONO_400_WOFF2,
  IBM_PLEX_MONO_600_WOFF2,
  NOTO_SANS_500_WOFF2,
  NOTO_SANS_700_WOFF2,
  NUNITO_700_WOFF2,
  NUNITO_900_WOFF2,
  PIXELIFY_SANS_WOFF2,
  PRESS_START_2P_WOFF2,
  SHIPPORI_MINCHO_500_WOFF2,
  SHIPPORI_MINCHO_700_WOFF2,
  VT323_WOFF2,
} from "./fonts";

export interface Theme {
  id: string;
  name: string;
  description: string;
  css: string;
  /** The page's background colour, shown while the page loads. */
  background: string;
  /** Enables a picture in the sample story used for theme previews. */
  picture?: true;
}

const baseCss = `
#content { display: flex; flex-direction: column; }

body[data-state="ended"] #restart {
  order: 1;
  position: static;
  align-self: center;
  margin-top: 20px;
}

#sound { display: flex; align-items: center; justify-content: center; padding: 0; border: none; background: transparent; cursor: pointer; }

@keyframes sq-blink { 50% { opacity: 0; } }
@keyframes sq-breathe { 50% { opacity: 0.25; } }
`.trim();

const inkwellCss = `
* { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: #ffffff;
  color: #1a1a1a;
  font-family: Georgia, "Times New Roman", serif;
  font-size: 17px;
  line-height: 1.75;
}

html { scrollbar-color: #c4c4c4 #ffffff; }

#container {
  display: flex;
  justify-content: center;
  padding: 48px 16px 80px;
}

#content {
  position: relative;
  width: 100%;
  max-width: 38em;
}

#title {
  font-size: 26px;
  font-weight: 700;
  margin-bottom: 6px;
  padding-right: 96px;
  color: #1a1a1a;
}

#blurb {
  font-size: 15px;
  color: #555555;
  margin-bottom: 32px;
  font-style: italic;
}

#blurb:empty { display: none; }

#stage { display: flex; flex-direction: column; gap: 16px; }

#output { display: flex; flex-direction: column; gap: 16px; }

.node { color: #1a1a1a; }

.node:has(~ .previousResponse) { color: #555555; }

.node img {
  max-width: 100%;
  height: auto;
  display: block;
  margin: 12px 0;
  border-radius: 4px;
}

.previousResponse {
  color: #6b6b6b;
  font-style: italic;
}

.previousResponse p { margin: 0; }

.errorMessage { color: #c0392b; font-style: italic; }

.errorMessage p { margin: 0; }

#input { margin-top: 8px; }

#textrow {
  display: flex;
  align-items: center;
  gap: 6px;
  border-top: 1px solid #e0e0e0;
  padding-top: 12px;
}

#textrow:focus-within { border-top-color: #1a1a1a; }

#cursor { color: #6b6b6b; user-select: none; }

#cursor::before { content: "\\203a"; }

.previousResponse p::before { content: "> "; white-space: pre; }

#text {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-family: inherit;
  font-size: 17px;
  color: #1a1a1a;
}

#buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

button {
  background: transparent;
  border: 1px solid #1a1a1a;
  padding: 8px 16px;
  font-family: inherit;
  font-size: 15px;
  cursor: pointer;
  text-align: left;
  border-radius: 2px;
  color: #1a1a1a;
}

button:hover { background: #f5f5f5; }

button:focus-visible,
a.link[href]:focus-visible { outline: 2px solid #1a1a1a; outline-offset: 2px; }

#buttons button:focus-visible { background: #e4e4e4; outline: none; }

#restart {
  position: absolute;
  top: 8px;
  right: 0;
  padding: 2px 0;
  border: none;
  background: transparent;
  font-size: 14px;
  color: #6b6b6b;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 3px;
}

#restart:hover { background: transparent; color: #1a1a1a; text-decoration-color: currentColor; }

#sound { position: absolute; top: 5px; right: 0; width: 28px; height: 28px; border-radius: 2px; color: #6b6b6b; }
#sound:hover { background: transparent; color: #1a1a1a; }
body:not([data-state="ended"]) #sound + #restart { right: 40px; }
#title:has(~ #sound) { padding-right: 136px; }

a.link { color: #1a1a1a; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
a.link[href]:hover { background: #f5f5f5; }
a.link:not([href]) { color: inherit; text-decoration: none; cursor: default; }

.node blockquote {
  border-left: 3px solid #d0d0d0;
  margin: 12px 0;
  padding: 4px 0 4px 16px;
  color: #555555;
  font-style: italic;
}

.node blockquote p { margin: 0; }

.node code {
  font-family: "Consolas", "Monaco", "Courier New", monospace;
  font-size: 0.875em;
  background: #f4f4f4;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  padding: 1px 5px;
}

.caret {
  display: inline-block;
  width: 2px;
  height: 1.1em;
  margin-left: 1px;
  background: #1a1a1a;
  vertical-align: text-bottom;
}

body[data-state="delay"] #output::after {
  content: "\\00b7  \\00b7  \\00b7";
  white-space: pre;
  text-align: center;
  font-size: 20px;
  color: #6b6b6b;
}

body[data-state="ended"] #output::after {
  content: "\\2042";
  margin-top: 8px;
  text-align: center;
  font-size: 20px;
  color: #6b6b6b;
}

body[data-state="ended"] #restart {
  padding: 8px 28px;
  border: 1px solid #1a1a1a;
  font-size: 15px;
  color: #1a1a1a;
  text-decoration: none;
}

body[data-state="ended"] #restart:hover { background: #f5f5f5; }

@media (prefers-reduced-motion: no-preference) {
  button { transition: background 0.15s, color 0.15s, text-decoration-color 0.15s; }
  .caret { animation: sq-blink 1s steps(1) infinite; }
  body[data-state="delay"] #output::after { animation: sq-breathe 1.4s ease-in-out infinite; }
}
`.trim();

const phosphorCss = `
@font-face {
  font-family: "VT323";
  src: url(data:font/woff2;base64,${VT323_WOFF2}) format("woff2");
  font-display: block;
}

* { box-sizing: border-box; }

html {
  min-height: 100%;
  background: #000000 radial-gradient(ellipse at 50% 40%, #0d0801 0%, #080500 65%, #000000 100%) fixed;
  scrollbar-color: #b97f00 #000000;
}

/* Put the vignette on html to avoid exposing the browser's white background. */
body {
  margin: 0;
  min-height: 100vh;
  background: transparent;
  color: #ffb000;
  font-family: "VT323", ui-monospace, Menlo, Consolas, monospace;
  font-size: 23px;
  line-height: 1.25;
  text-shadow: 0 0 1px rgba(255, 176, 0, 0.3);
}

body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 50;
  pointer-events: none;
  background: repeating-linear-gradient(to bottom, transparent 0, transparent 2px, rgba(0, 0, 0, 0.28) 2px, rgba(0, 0, 0, 0.28) 3px);
}

/* Eighty columns, centred, like the terminal's own screen. */
#container { padding: 40px 24px 64px; }
#content { position: relative; max-width: 80ch; margin: 0 auto; }

#title { padding-right: 7em; color: #ffe2a8; text-transform: uppercase; letter-spacing: 0.12em; }
#title::after { content: ""; display: block; margin-top: 6px; border-bottom: 2px dashed #b97f00; }

#blurb { margin: 10px 0 24px; color: #b97f00; }
#blurb:empty { display: none; }

#restart {
  position: absolute;
  top: 0;
  right: 0;
  padding: 0 4px;
  border: none;
  background: transparent;
  color: #b97f00;
  font: inherit;
  text-shadow: inherit;
  text-transform: uppercase;
  cursor: pointer;
}

#restart::before { content: "["; }
#restart::after { content: "]"; }

#restart:hover,
#restart:focus-visible { background: #ffb000; color: #000000; text-shadow: none; outline: none; }

#sound { position: absolute; top: 0; right: 0; width: 32px; height: 1.3em; color: #b97f00; }
#sound:hover,
#sound:focus-visible { background: #ffb000; color: #000000; outline: none; }
body:not([data-state="ended"]) #sound + #restart { right: 40px; }
#title:has(~ #sound) { padding-right: calc(7em + 40px); }

#stage { display: flex; flex-direction: column; }
#output { display: flex; flex-direction: column; }

.node { margin-bottom: 1em; }
.node p { margin: 0 0 0.4em; }
.node p:last-child { margin-bottom: 0; }

.node:has(~ .previousResponse) { color: #b97f00; text-shadow: 0 0 1px rgba(185, 127, 0, 0.3); }

.previousResponse { margin-bottom: 1em; color: #ffe2a8; }
.previousResponse p { margin: 0; }

.errorMessage { color: #ff6b4a; text-shadow: 0 0 1px rgba(255, 107, 74, 0.3); }

.node img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 0.4em 0;
  filter: grayscale(1) sepia(1) saturate(4) hue-rotate(-12deg) brightness(0.9) contrast(1.1);
}

.node h1, .node h2 { font-size: 1em; font-weight: normal; margin: 0 0 0.4em; color: #ffe2a8; text-transform: uppercase; }
.node strong { font-weight: normal; color: #ffe2a8; }
.node code { font-family: inherit; color: #ffe2a8; }
.node blockquote { margin: 0 0 0.4em; padding-left: 1ch; border-left: 2px solid #b97f00; }
.node blockquote p { margin: 0; }
.node ul, .node ol { margin: 0 0 0.4em; padding-left: 3ch; }

a.link { color: #ffe2a8; text-decoration: underline; text-underline-offset: 0.15em; cursor: pointer; }
a.link[href]:hover,
a.link[href]:focus-visible { background: #ffb000; color: #000000; text-shadow: none; text-decoration: none; outline: none; }
a.link:not([href]) { color: inherit; text-decoration: none; cursor: default; }

#textrow { display: flex; align-items: baseline; }
#cursor { color: #ffe2a8; white-space: pre; user-select: none; }

#cursor::before,
.previousResponse p::before { content: "> "; white-space: pre; }

#text {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: #ffe2a8;
  caret-color: #ffe2a8;
  font: inherit;
  text-shadow: inherit;
}

#buttons { display: flex; flex-direction: column; align-items: flex-start; counter-reset: choice; }

#buttons button {
  padding: 0 1ch 0 0;
  border: none;
  background: transparent;
  color: #ffb000;
  font: inherit;
  text-align: left;
  text-shadow: inherit;
  cursor: pointer;
}

#buttons button::before { counter-increment: choice; content: counter(choice) ") "; color: #b97f00; }

#buttons button:hover,
#buttons button:focus-visible { background: #ffb000; color: #000000; text-shadow: none; outline: none; }
#buttons button:hover::before,
#buttons button:focus-visible::before { color: #000000; }

.caret { display: inline-block; width: 1ch; height: 0.9em; margin-left: 1px; background: #ffb000; vertical-align: -0.05em; }

body[data-state="delay"] #output::after { content: ""; width: 1ch; height: 0.9em; background: #ffb000; }

body[data-state="ended"] #output::after { content: ""; margin-top: 0.5em; border-top: 2px dashed #b97f00; }

body[data-state="ended"] #restart { align-self: flex-start; margin-top: 0.8em; padding: 0 1ch; color: #ffb000; }

@media (max-width: 520px) {
  body { font-size: 20px; }
  #container { padding: 24px 16px 48px; }
}

@media (prefers-reduced-motion: no-preference) {
  .caret,
  body[data-state="delay"] #output::after { animation: sq-blink 1s steps(1) infinite; }
}
`.trim();

const consoleCss = `
@font-face {
  font-family: "IBM Plex Mono";
  src: url(data:font/woff2;base64,${IBM_PLEX_MONO_400_WOFF2}) format("woff2");
  font-weight: 400;
  font-display: block;
}

@font-face {
  font-family: "IBM Plex Mono";
  src: url(data:font/woff2;base64,${IBM_PLEX_MONO_600_WOFF2}) format("woff2");
  font-weight: 600;
  font-display: block;
}

* { box-sizing: border-box; }

html, body {
  margin: 0;
  min-height: 100%;
  background: #0a0c0f;
  color: #d8dce3;
  font-family: "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace;
  font-size: 16px;
  line-height: 1.6;
}

html { scrollbar-color: #39404b #0a0c0f; }

#container { padding: 40px 24px; }

#content {
  position: relative;
  max-width: 88ch;
  margin: 0 auto;
  border: 1px solid #262b33;
  border-radius: 10px;
  background: #101317;
  overflow: hidden;
}

#title {
  padding: 10px 7em;
  border-bottom: 1px solid #262b33;
  background: #171b21;
  color: #8a919c;
  font-size: 13px;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* The window's three lights, drawn without an element. */
#title::before {
  content: "";
  position: absolute;
  top: 16px;
  left: 16px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #3a414c;
  box-shadow: 16px 0 #3a414c, 32px 0 #3a414c;
}

#blurb { margin: 0; padding: 20px 24px 0; color: #8a919c; }
#blurb:empty { display: none; }

#restart {
  position: absolute;
  top: 7px;
  right: 10px;
  padding: 2px 10px;
  border: 1px solid #2f353f;
  border-radius: 6px;
  background: transparent;
  color: #b4bac4;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

#restart:hover { background: #222831; }
#restart:focus-visible { outline: 2px solid #8fc7ff; outline-offset: 2px; }

#sound { position: absolute; top: 7px; right: 10px; width: 30px; height: 26px; border-radius: 6px; color: #b4bac4; }
#sound:hover { background: #222831; }
#sound:focus-visible { outline: 2px solid #8fc7ff; outline-offset: 2px; }
body:not([data-state="ended"]) #sound + #restart { right: 48px; }
#title:has(~ #sound) { padding-left: calc(7em + 38px); padding-right: calc(7em + 38px); }

#stage { display: flex; flex-direction: column; padding: 20px 24px 24px; }
#output { display: flex; flex-direction: column; }

.node { margin-bottom: 1.1em; }
.node p { margin: 0 0 0.5em; }
.node p:last-child { margin-bottom: 0; }

.node:has(~ .previousResponse) { color: #9aa1ab; }

.previousResponse { margin-bottom: 1.1em; color: #8fd18f; }
.previousResponse p { margin: 0; }

.errorMessage { color: #ff8a80; }

.node img { display: block; max-width: 100%; height: auto; margin: 0.5em 0; border-radius: 6px; }

.node h1, .node h2 { font-size: 1em; font-weight: 600; margin: 0 0 0.5em; color: #ffffff; }
.node h1::before { content: "# "; color: #8fd18f; }
.node h2::before { content: "## "; color: #8fd18f; }
.node strong { font-weight: 600; color: #ffffff; }
.node code { color: #e6c07b; font-family: inherit; }
.node blockquote { margin: 0 0 0.5em; padding-left: 1.5ch; border-left: 2px solid #39404b; color: #b4bac4; }
.node blockquote p { margin: 0; }
.node ul, .node ol { margin: 0 0 0.5em; padding-left: 3ch; }

a.link { color: #8fc7ff; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
a.link[href]:hover { text-decoration-thickness: 2px; }
a.link[href]:focus-visible { outline: 2px solid #8fc7ff; outline-offset: 2px; border-radius: 2px; }
a.link:not([href]) { color: inherit; text-decoration: none; cursor: default; }

#textrow { display: flex; align-items: baseline; padding: 2px 0; }
#cursor { color: #8fd18f; white-space: pre; user-select: none; }

#cursor::before,
.previousResponse p::before { content: "$ "; white-space: pre; }

#text {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: #ffffff;
  caret-color: #8fd18f;
  font: inherit;
}

#buttons { display: flex; flex-direction: column; align-items: stretch; gap: 2px; }

#buttons button {
  padding: 2px 1ch;
  margin-left: -1ch;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #d8dce3;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

#buttons button::before { content: "\\203a  "; color: #5d6570; }

#buttons button:hover,
#buttons button:focus-visible { background: #1f2630; color: #ffffff; outline: none; }
#buttons button:hover::before,
#buttons button:focus-visible::before { color: #8fd18f; }

.caret { display: inline-block; width: 0.6em; height: 1.15em; margin-left: 1px; background: #8fd18f; vertical-align: text-bottom; }

body[data-state="delay"] #output::after { content: ""; width: 0.6em; height: 1.15em; background: #8fd18f; }

body[data-state="ended"] #output::after { content: none; }

body[data-state="ended"] #restart {
  margin: 0 24px 24px calc(24px - 1ch);
  align-self: flex-start;
  padding: 2px 1ch;
  border: none;
  border-radius: 4px;
  color: #d8dce3;
  font-size: inherit;
}

body[data-state="ended"] #restart::before { content: "\\203a  "; color: #5d6570; }

body[data-state="ended"] #restart:hover,
body[data-state="ended"] #restart:focus-visible { background: #1f2630; color: #ffffff; outline: none; }
body[data-state="ended"] #restart:hover::before,
body[data-state="ended"] #restart:focus-visible::before { color: #8fd18f; }

@media (max-width: 520px) {
  html, body { font-size: 15px; }
  #container { padding: 0; }
  #content { border: none; border-radius: 0; min-height: 100vh; }
}

@media (prefers-reduced-motion: no-preference) {
  #buttons button, #restart { transition: background 0.1s, color 0.1s; }
  .caret,
  body[data-state="delay"] #output::after { animation: sq-blink 1s steps(1) infinite; }
}
`.trim();

interface ChatPalette {
  page: string;
  onPage: string;
  bar: string;
  onBar: string;
  barLine: string;
  hover: string;
  /** The story's bubbles. */
  them: string;
  onThem: string;
  /** The reader's bubbles, and what fills a choice they're about to send. */
  me: string;
  onMe: string;
  /** Choice text, and the faint fill of a choice not yet sent. */
  choice: string;
  ghost: string;
  link: string;
  field: string;
  fieldLine: string;
  onField: string;
  muted: string;
  errBg: string;
  errText: string;
  scroll: string;
  radius: string;
}

const SYSTEM_SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

const chatCss = (t: ChatPalette) => `
* { box-sizing: border-box; }

:root { --col: 760px; --gutter: max(16px, calc((100% - var(--col)) / 2 + 16px)); }

html, body {
  margin: 0;
  padding: 0;
  background: ${t.page};
  color: ${t.onPage};
  font-family: ${SYSTEM_SANS};
  font-size: 17px;
  line-height: 1.5;
}

html { scrollbar-color: ${t.scroll} ${t.page}; }

#container { min-height: 100vh; display: flex; flex-direction: column; }
#content { flex: 1; width: 100%; max-width: var(--col); margin: 0 auto; }

/* The header and reply bar span the window; their content lines up with the messages. */
#title, #input { background: ${t.bar}; }
#title { box-shadow: 0 0 0 100vmax ${t.bar}, 0 1px 0 100vmax ${t.barLine}; clip-path: inset(0 -100vmax -1px); }
#input { box-shadow: 0 0 0 100vmax ${t.bar}, 0 -1px 0 100vmax ${t.barLine}; clip-path: inset(-1px -100vmax 0); }

#title {
  position: sticky;
  top: 0;
  z-index: 10;
  height: 60px;
  line-height: 60px;
  padding: 0 7em 0 16px;
  font-size: 18px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#blurb {
  margin: 24px auto 8px;
  max-width: 30em;
  padding: 0 16px;
  text-align: center;
  font-size: 15px;
  color: ${t.muted};
}

#blurb:empty { display: none; }

#restart {
  position: fixed;
  top: 14px;
  right: var(--gutter);
  z-index: 11;
  height: 32px;
  padding: 0 14px;
  border: 1px solid ${t.barLine};
  border-radius: 16px;
  background: ${t.bar};
  color: ${t.onBar};
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}

#restart:hover { background: ${t.hover}; }

#sound { position: fixed; top: 14px; right: var(--gutter); z-index: 11; width: 32px; height: 32px; border-radius: 16px; color: ${t.onBar}; }
#sound:hover { background: ${t.hover}; }
body:not([data-state="ended"]) #sound + #restart { right: calc(var(--gutter) + 40px); }
#title:has(~ #sound) { padding-right: calc(7em + 40px); }

#stage { flex: 1; display: flex; flex-direction: column; padding: 16px 16px 0; }

#output { flex: 1; display: flex; flex-direction: column; gap: 6px; padding-bottom: 16px; }

.node {
  align-self: flex-start;
  max-width: min(32em, 85%);
  padding: 10px 16px;
  border-radius: ${t.radius} ${t.radius} ${t.radius} 6px;
  background: ${t.them};
  color: ${t.onThem};
}

.node + .node { border-top-left-radius: 6px; }

.node p { margin: 0; }
.node p + p, .node p + blockquote, .node blockquote + p, .node img + p, .node p + img { margin-top: 0.6em; }

.node img { display: block; max-width: 100%; height: auto; border-radius: calc(${t.radius} - 8px); }

.previousResponse {
  align-self: flex-end;
  max-width: min(28em, 85%);
  margin: 8px 0;
  padding: 10px 16px;
  border-radius: ${t.radius} ${t.radius} 6px ${t.radius};
  background: ${t.me};
  color: ${t.onMe};
}

.previousResponse p { margin: 0; }

.errorMessage { background: ${t.errBg}; color: ${t.errText}; }

.node blockquote { margin: 0; padding-left: 12px; border-left: 3px solid ${t.me}; font-style: italic; }
.node blockquote p { margin: 0; }
.node code { font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-size: 0.875em; }
.node h1, .node h2 { font-size: 1.1em; margin: 0 0 0.4em; }

a.link { color: ${t.link}; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
a.link[href]:hover { text-decoration-thickness: 2px; }
a.link[href]:focus-visible { outline: 2px solid ${t.link}; outline-offset: 2px; border-radius: 2px; }
a.link:not([href]) { color: inherit; font-weight: inherit; text-decoration: none; cursor: default; }

#input {
  position: sticky;
  bottom: 0;
  z-index: 10;
  margin: 0 -16px;
  padding: 12px 16px;
}

#textrow {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 24px;
  background: ${t.field};
  border: 1px solid ${t.fieldLine};
}

#textrow:focus-within { outline: 2px solid ${t.me}; outline-offset: -1px; }

#textrow::after { content: "\\21b5"; color: ${t.muted}; }

#cursor { display: none; }

#text { flex: 1; min-width: 0; padding: 0; border: none; outline: none; background: transparent; color: ${t.onField}; font: inherit; }
#text::placeholder { color: ${t.muted}; }

/* With only choices to offer, there's no reply bar: the ghosts sit in the thread itself. */
body[data-state="choice"] #input { position: static; padding-top: 2px; padding-bottom: 32px; background: transparent; box-shadow: none; clip-path: none; }

#buttons { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }

#buttons button {
  max-width: min(28em, 85%);
  padding: 10px 16px;
  border: none;
  border-radius: ${t.radius} ${t.radius} 6px ${t.radius};
  background: ${t.ghost};
  color: ${t.choice};
  font: inherit;
  text-align: left;
  cursor: pointer;
}

#buttons button:hover,
#buttons button:focus-visible { background: ${t.me}; color: ${t.onMe}; outline: none; }

#restart:focus-visible,
#sound:focus-visible { outline: 2px solid ${t.me}; outline-offset: 2px; }

.caret { display: inline-block; width: 2px; height: 1.1em; margin-left: 1px; background: currentColor; vertical-align: text-bottom; }

body[data-state="delay"] #output::after {
  content: "\\2022  \\2022  \\2022";
  align-self: flex-start;
  margin-top: 6px;
  padding: 8px 16px;
  border-radius: ${t.radius} ${t.radius} ${t.radius} 6px;
  background: ${t.them};
  color: ${t.muted};
  letter-spacing: 1px;
}

body[data-state="ended"] #output::after { content: none; }

body[data-state="ended"] #restart {
  align-self: flex-end;
  height: auto;
  margin: 0 16px 32px;
  padding: 10px 16px;
  border: none;
  border-radius: ${t.radius} ${t.radius} 6px ${t.radius};
  background: ${t.ghost};
  color: ${t.choice};
  font-size: inherit;
}

body[data-state="ended"] #restart:hover,
body[data-state="ended"] #restart:focus-visible { background: ${t.me}; color: ${t.onMe}; }

@media (max-width: 520px) {
  html, body { font-size: 16px; }
  #title { height: 52px; line-height: 52px; font-size: 16px; }
  #restart, #sound { top: 10px; }
}

@media (prefers-reduced-motion: no-preference) {
  #buttons button, #restart { transition: background 0.15s, color 0.15s; }
  .node, .previousResponse { animation: sq-pop 0.2s ease-out; }
  .caret { animation: sq-blink 1s steps(1) infinite; }
  body[data-state="delay"] #output::after { animation: sq-breathe 1.4s ease-in-out infinite; }
}

@keyframes sq-pop { from { opacity: 0; transform: translateY(6px); } }
`.trim();


const chatterCss = chatCss({
  page: "#f4f5f7",
  onPage: "#16181d",
  bar: "#ffffff",
  onBar: "#16181d",
  barLine: "#dde0e6",
  hover: "#eef0f3",
  them: "#e8eaef",
  onThem: "#16181d",
  me: "#4338ca",
  onMe: "#ffffff",
  choice: "#3730a3",
  ghost: "rgba(67, 56, 202, 0.1)",
  link: "#3730a3",
  field: "#f4f5f7",
  fieldLine: "#dde0e6",
  onField: "#16181d",
  muted: "#5d6370",
  errBg: "#fde8e6",
  errText: "#a1261a",
  scroll: "#c3c7cf",
  radius: "20px",
});

const afterhoursCss = chatCss({
  page: "#111318",
  onPage: "#e7e9ee",
  bar: "#181b21",
  onBar: "#e7e9ee",
  barLine: "#2c313b",
  hover: "#222630",
  them: "#242830",
  onThem: "#e7e9ee",
  me: "#6d5ce8",
  onMe: "#ffffff",
  choice: "#c9c2ff",
  ghost: "rgba(109, 92, 232, 0.16)",
  link: "#b9b0ff",
  field: "#242830",
  fieldLine: "#2c313b",
  onField: "#e7e9ee",
  muted: "#9aa1ad",
  errBg: "#3b2024",
  errText: "#ffb3ad",
  scroll: "#3a404c",
  radius: "20px",
});

/**
 * Keep earlier entries hidden in the DOM so their pictures persist until replaced. Only the current
 * step is visible.
 */
const sceneCss = (background: string) => `
* { box-sizing: border-box; }

/* Pictures sit behind the page (z-index -1), so only <html> takes a background. */
html { height: 100%; background: ${background}; }

body { margin: 0; height: 100%; overflow: hidden; background: transparent; }

#container, #content { position: relative; height: 100%; }

#blurb { display: none; }

#stage { position: relative; height: 100vh; display: flex; flex-direction: column; padding-top: 24px; }

#output { position: relative; display: flex; flex-direction: column; flex-shrink: 1; min-height: 0; margin-top: auto; overflow-y: auto; scrollbar-width: thin; }
#input { flex-shrink: 0; }

.node,
.previousResponse { position: absolute; left: 0; right: 0; bottom: 0; visibility: hidden; }

.node.current,
.node.current ~ *,
.previousResponse:has(+ .node.current) { position: relative; visibility: visible; }

#output:not(:has(.current)) > .node:nth-last-child(1 of .node),
#output:not(:has(.current)) > .node:nth-last-child(1 of .node) ~ * { position: relative; visibility: visible; }

.node p, .previousResponse p { margin: 0; }
.node p + p { margin-top: 0.5em; }

/* A node's picture fills the screen behind the scene until another node's pictures replace it. */
.node img {
  position: fixed;
  top: 0;
  left: 0;
  z-index: -1;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  visibility: visible;
}

.node:nth-last-child(n + 2 of .node:has(img)) img { visibility: hidden; }

a.link { cursor: pointer; }
a.link:not([href]) { color: inherit; text-decoration: none; cursor: default; }

.caret { display: inline-block; width: 2px; height: 1.1em; margin-left: 1px; background: currentColor; vertical-align: text-bottom; }

#cursor { display: none; }
#textrow { display: flex; align-items: center; gap: 8px; }
#text { flex: 1; min-width: 0; font: inherit; outline: none; }

.node blockquote { margin: 0.5em 0; padding-left: 12px; border-left: 2px solid currentColor; font-style: italic; }
.node blockquote p { margin: 0; }

body[data-state="ended"] #output { margin-bottom: 96px; }
body[data-state="ended"] #restart { position: fixed; top: auto; right: auto; bottom: 28px; left: 50%; transform: translateX(-50%); margin: 0; }

@media (prefers-reduced-motion: no-preference) {
  .caret { animation: sq-blink 1s steps(1) infinite; }
}
`.trim();

const spotlightCss = `
@font-face {
  font-family: "Noto Sans";
  src: url(data:font/woff2;base64,${NOTO_SANS_500_WOFF2}) format("woff2");
  font-weight: 500;
  font-display: block;
}

@font-face {
  font-family: "Noto Sans";
  src: url(data:font/woff2;base64,${NOTO_SANS_700_WOFF2}) format("woff2");
  font-weight: 700;
  font-display: block;
}

${sceneCss("#0c0d16")}

body { color: #ffffff; font-family: "Noto Sans", system-ui, sans-serif; font-weight: 500; font-size: 20px; line-height: 1.65; }

#container::before { content: ""; position: fixed; left: 0; right: 0; bottom: 0; height: max(260px, 32vh); background: linear-gradient(to bottom, rgba(8, 10, 22, 0), rgba(8, 10, 22, 0.82) 22%, rgba(8, 10, 22, 0.9)); pointer-events: none; }

/* Narration has no name box; the text sits in a column, outlined so it reads over anything. */
#output { width: min(960px, calc(100% - 48px)); min-height: max(170px, 21vh); margin: auto auto 52px; text-shadow: 1px 1px 0 #000000, -1px -1px 0 #000000, 1px -1px 0 #000000, -1px 1px 0 #000000; scrollbar-color: #5b6584 transparent; }

.previousResponse { margin-bottom: 8px; color: #a9b4cf; }
.previousResponse p::before { content: "\\201c"; }
.previousResponse p::after { content: "\\201d"; }
.errorMessage { margin-top: 8px; color: #ffb4b4; }

a.link[href] { color: #8fd0ff; text-decoration: underline; text-underline-offset: 4px; }
a.link[href]:hover, a.link[href]:focus-visible { color: #ffffff; outline: none; }

#input { position: relative; width: min(960px, calc(100% - 48px)); margin: -44px auto 52px; }
#text { padding: 6px 0; border: none; border-bottom: 1px solid #5b6584; background: transparent; color: #ffffff; text-shadow: inherit; }
#text:focus { border-bottom-color: #8fd0ff; }

body[data-state="choice"] #input { position: fixed; top: 38%; left: 50%; width: min(760px, calc(100% - 48px)); margin: 0; transform: translate(-50%, -50%); }
#buttons { display: flex; flex-direction: column; gap: 10px; }
#buttons button {
  padding: 12px 24px;
  border: 1px solid #5b6584;
  background: rgba(8, 10, 22, 0.82);
  color: #e6eaf5;
  font: inherit;
  cursor: pointer;
}
#buttons button:hover, #buttons button:focus-visible { border-color: #8fd0ff; background: #1d4f8c; color: #ffffff; outline: none; }

#title { position: fixed; left: 50%; bottom: 14px; z-index: 5; transform: translateX(calc(-100% - 14px)); color: #7d88a6; font-size: 13px; letter-spacing: 0.06em; }
#title::after { content: "\\00b7"; position: absolute; right: -16px; }
#restart {
  position: fixed;
  left: 50%;
  bottom: 12px;
  z-index: 20;
  margin-left: 14px;
  padding: 2px 4px;
  border: none;
  background: transparent;
  color: #a9b4cf;
  font: inherit;
  font-size: 13px;
  letter-spacing: 0.06em;
  cursor: pointer;
}
#restart:hover, #restart:focus-visible { color: #ffffff; outline: none; text-decoration: underline; text-underline-offset: 4px; }
#sound { position: fixed; left: 50%; bottom: 9px; z-index: 20; width: 28px; height: 28px; margin-left: 10px; color: #a9b4cf; }
#sound:hover, #sound:focus-visible { background: #1d4f8c; color: #ffffff; outline: none; }
body:not([data-state="ended"]) #sound + #restart { margin-left: 42px; }
body[data-state="ended"] #sound { left: auto; right: 16px; margin: 0; }
body[data-state="ended"] #title { display: none; }
body[data-state="ended"] #restart { margin: 0; padding: 12px 40px; border: 1px solid #8fd0ff; background: #1d4f8c; color: #ffffff; font-size: 15px; }

body[data-state="delay"] #output::after { content: none; }

@media (max-width: 520px) {
  body { font-size: 17px; }
  #output { width: calc(100% - 40px); }
  #input { width: calc(100% - 40px); }
}

@media (prefers-reduced-motion: no-preference) {
  #buttons button, #restart { transition: background 0.15s, color 0.15s, border-color 0.15s; }
  .node.current { animation: scene-fade 0.3s ease-out; }
  .node:nth-last-child(2 of .node:has(img)) img { animation: scene-hold 0.3s; }
}

@keyframes scene-fade { from { opacity: 0; } }
@keyframes scene-hold { from, to { visibility: visible; } }
`.trim();

const rosewaterCss = `
@font-face {
  font-family: "Shippori Mincho";
  src: url(data:font/woff2;base64,${SHIPPORI_MINCHO_500_WOFF2}) format("woff2");
  font-weight: 500;
  font-display: block;
}

@font-face {
  font-family: "Shippori Mincho";
  src: url(data:font/woff2;base64,${SHIPPORI_MINCHO_700_WOFF2}) format("woff2");
  font-weight: 700;
  font-display: block;
}

${sceneCss("#1d1420")}

body { color: #3a2a35; font-family: "Shippori Mincho", "Hiragino Mincho ProN", Georgia, serif; font-weight: 500; font-size: 19px; line-height: 1.8; }

#title {
  position: fixed;
  top: 28px;
  right: 30px;
  z-index: 5;
  padding: 14px 8px;
  border-right: 1px solid #f3dde7;
  border-left: 1px solid #f3dde7;
  color: #fff6fa;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.3em;
  writing-mode: vertical-rl;
  text-shadow: 0 0 6px #3a1f30, 0 0 2px #3a1f30;
}
#title:has(~ #sound) { max-height: calc(100% - 80px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Backdrop blur would make this box the containing block of its fixed pictures. */
#output {
  width: min(1040px, calc(100% - 32px));
  min-height: 180px;
  margin: auto auto 46px;
  padding: 28px 40px 30px;
  border: 1px solid #c9a3b6;
  border-radius: 6px;
  outline: 1px solid #ffffff;
  outline-offset: -7px;
  background: rgba(255, 247, 250, 0.72);
  scrollbar-color: #c9a3b6 transparent;
}

.previousResponse { margin-bottom: 10px; color: #a0506f; }
.previousResponse p::before { content: "\\300c"; }
.previousResponse p::after { content: "\\300d"; }
.errorMessage { margin-top: 8px; color: #a1261a; }

a.link[href] { color: #a0506f; font-weight: 700; text-decoration: underline; text-underline-offset: 5px; }
a.link[href]:hover, a.link[href]:focus-visible { background: #f6e3eb; outline: none; }

#input { position: relative; width: min(1040px, calc(100% - 32px)); margin: -104px auto 76px; padding: 0 40px; }
body[data-state="text"] #output { padding-bottom: 82px; }
#text { padding: 6px 0; border: none; border-bottom: 1px solid #c9a3b6; background: transparent; color: #3a2a35; }
#text:focus { border-bottom-color: #a0506f; }

body[data-state="choice"] #input { position: fixed; top: 40%; left: 50%; width: min(600px, calc(100% - 48px)); margin: 0; padding: 0; transform: translate(-50%, -50%); }
#buttons { display: flex; flex-direction: column; gap: 12px; }
#buttons button {
  padding: 13px 32px;
  border: none;
  background: linear-gradient(#c9a3b6, #c9a3b6) top / 100% 1px no-repeat, linear-gradient(#c9a3b6, #c9a3b6) bottom / 100% 1px no-repeat, rgba(255, 250, 252, 0.7);
  backdrop-filter: blur(6px);
  clip-path: polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%);
  color: #3a2a35;
  font: inherit;
  cursor: pointer;
}
#buttons button:hover, #buttons button:focus-visible { background: #a0506f; color: #ffffff; outline: none; }

#restart {
  position: fixed;
  right: max(16px, calc(50% - 520px));
  bottom: 14px;
  z-index: 20;
  padding: 2px 6px;
  border: none;
  background: transparent;
  color: #f3dde7;
  font: inherit;
  font-size: 14px;
  letter-spacing: 0.15em;
  text-shadow: 0 0 4px #3a1f30;
  cursor: pointer;
}
#restart:hover, #restart:focus-visible { color: #ffffff; outline: none; text-decoration: underline; text-underline-offset: 5px; }
#sound { position: fixed; right: max(16px, calc(50% - 520px)); bottom: 13px; z-index: 20; width: 32px; height: 32px; border-radius: 50%; color: #f3dde7; }
#sound:hover, #sound:focus-visible { background: #a0506f; color: #ffffff; outline: none; }
body:not([data-state="ended"]) #sound + #restart { right: calc(max(16px, 50% - 520px) + 36px); }
body[data-state="ended"] #restart { right: auto; padding: 12px 40px; background: rgba(255, 250, 252, 0.92); clip-path: polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%); color: #3a2a35; text-shadow: none; }

body[data-state="auto"] .node.current > :last-child::after,
body[data-state="delay"] #output::after { content: "\\2740"; display: inline-block; margin-left: 8px; color: #c56a8d; font-size: 0.8em; }

@media (max-width: 520px) {
  body { font-size: 16px; }
  #title { top: 18px; right: 16px; font-size: 15px; }
  #output { padding: 22px 22px 24px; }
  #input { margin-top: -96px; padding: 0 22px; }
  body[data-state="text"] #output { padding-bottom: 74px; }
}

@media (prefers-reduced-motion: no-preference) {
  #buttons button, #restart { transition: background 0.2s, color 0.2s; }
  .node.current { animation: scene-fade 0.4s ease-out; }
  .node:nth-last-child(2 of .node:has(img)) img { animation: scene-hold 0.4s; }
  body[data-state="auto"] .node.current > :last-child::after,
  body[data-state="delay"] #output::after { animation: scene-turn 3s linear infinite; }
}

@keyframes scene-fade { from { opacity: 0; } }
@keyframes scene-hold { from, to { visibility: visible; } }
@keyframes scene-turn { to { transform: rotate(360deg); } }
`.trim();

const pocketCss = `
@font-face {
  font-family: "Nunito";
  src: url(data:font/woff2;base64,${NUNITO_700_WOFF2}) format("woff2");
  font-weight: 700;
  font-display: block;
}

@font-face {
  font-family: "Nunito";
  src: url(data:font/woff2;base64,${NUNITO_900_WOFF2}) format("woff2");
  font-weight: 900;
  font-display: block;
}

${sceneCss("#0b0b0f radial-gradient(ellipse at 50% 30%, #2a2a33, #0b0b0f 70%)")}

body { color: #f2f2f5; font-family: "Nunito", system-ui, sans-serif; font-weight: 700; font-size: 17px; line-height: 1.5; }

/* The phone: its own containing block, so the picture, title and Restart stay inside it. */
#content {
  position: fixed;
  top: 50%;
  left: 50%;
  width: calc(min(880px, 100vh - 40px) * 0.47);
  height: min(880px, 100vh - 40px);
  overflow: hidden;
  border: 12px solid #0b0b10;
  border-radius: 52px;
  outline: 2px solid #3d3a4f;
  transform: translate(-50%, -50%);
}

#content::before { content: "9:41"; position: absolute; top: 12px; left: 30px; z-index: 30; color: #ffffff; font-size: 14px; font-weight: 900; }
#content::after { content: ""; position: absolute; top: 10px; left: 50%; z-index: 30; width: 96px; height: 26px; margin-left: -48px; border-radius: 999px; background: #0b0b10; }

/* The bottom of the picture darkens under the story, which scrolls under the title when it's long. */
#stage { height: 100%; padding: 88px 14px 18px; background: linear-gradient(to bottom, rgba(10, 8, 24, 0) 45%, rgba(10, 8, 24, 0.75)); }
#output { gap: 10px; scrollbar-color: #3a3a46 transparent; }

#title {
  position: absolute;
  top: 48px;
  left: 50%;
  z-index: 5;
  transform: translateX(-50%);
  padding: 5px 14px;
  border-radius: 999px;
  background: rgba(16, 18, 25, 0.72);
  color: #ffffff;
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.node {
  padding: 16px 18px 16px 22px;
  border-left: 6px solid #f2f2f5;
  border-radius: 18px;
  background: #1d1d24;
}
.previousResponse { align-self: flex-end; max-width: 80%; padding: 9px 16px; border-radius: 20px 20px 4px 20px; background: #f2c14e; color: #15151b; font-weight: 900; }
.errorMessage { border-left-color: #ff6b5e; background: #2e1b1b; color: #ffb4a8; }

a.link[href] { color: #f2c14e; font-weight: 900; text-decoration: underline; text-underline-offset: 3px; }
a.link[href]:hover, a.link[href]:focus-visible { background: #3a3220; outline: none; border-radius: 4px; }

#input { margin-top: 12px; }
#text { padding: 13px 18px; border: 3px solid #3a3a46; border-radius: 999px; background: #1d1d24; color: #f2f2f5; }
#text:focus { border-color: #f2c14e; }

#buttons { display: flex; flex-direction: column; gap: 12px; }
#buttons button {
  padding: 15px 20px;
  border: 3px solid #3a3a46;
  border-radius: 18px;
  background: #f2f2f5;
  color: #15151b;
  font: inherit;
  font-weight: 900;
  box-shadow: 0 5px 0 #8a8a99;
  cursor: pointer;
}
#buttons button:hover, #buttons button:focus-visible { background: #f2c14e; box-shadow: 0 5px 0 #a8822a; outline: none; }

#restart {
  position: absolute;
  top: 44px;
  right: 18px;
  z-index: 20;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(16, 18, 25, 0.72);
  color: transparent;
  font-size: 0;
  cursor: pointer;
}
#restart::before { content: "\\21bb"; color: #ffffff; font-size: 18px; line-height: 32px; }
#restart:hover, #restart:focus-visible { background: #f2c14e; outline: none; }
#restart:hover::before, #restart:focus-visible::before { color: #15151b; }
#sound { position: absolute; top: 44px; left: 18px; z-index: 20; width: 32px; height: 32px; border-radius: 50%; background: rgba(16, 18, 25, 0.72); color: #ffffff; }
#sound:hover, #sound:focus-visible { background: #f2c14e; color: #15151b; outline: none; }
#title:has(~ #sound) { max-width: calc(100% - 112px); overflow: hidden; text-overflow: ellipsis; }
body[data-state="ended"] #restart { position: absolute; width: auto; height: auto; padding: 14px 40px; border: 3px solid #3a3a46; border-radius: 18px; background: #f2c14e; color: #15151b; font: inherit; font-weight: 900; white-space: nowrap; box-shadow: 0 5px 0 #a8822a; }
body[data-state="ended"] #restart::before { content: none; }

body[data-state="delay"] #output::after { content: "\\2022 \\2022 \\2022"; align-self: flex-start; margin-top: 10px; padding: 8px 16px; border-radius: 18px; background: #1d1d24; color: #a0a0ad; letter-spacing: 2px; }

/* On a phone, the phone is the screen. */
@media (max-width: 520px) {
  #content { width: 100%; height: 100%; border: none; border-radius: 0; outline: none; }
  #content::before, #content::after { content: none; }
  #title { top: 16px; }
  #restart { top: 12px; right: 14px; }
  #sound { top: 12px; left: 14px; }
  #stage { padding-top: 56px; }
}

@media (prefers-reduced-motion: no-preference) {
  .node.current, .previousResponse { animation: scene-rise 0.25s ease-out; }
  .node:nth-last-child(2 of .node:has(img)) img { animation: scene-hold 0.25s; }
  #buttons button { animation: scene-rise 0.3s ease-out backwards; transition: background 0.12s, transform 0.12s, box-shadow 0.12s; }
  #buttons button:nth-child(2) { animation-delay: 0.06s; }
  #buttons button:nth-child(3) { animation-delay: 0.12s; }
  #buttons button:active { transform: translateY(4px); box-shadow: 0 1px 0 #8a8a99; }
  body[data-state="delay"] #output::after { animation: sq-breathe 1.2s ease-in-out infinite; }
}

@keyframes scene-rise { from { opacity: 0; transform: translateY(10px); } }
@keyframes scene-hold { from, to { visibility: visible; } }
`.trim();

const letterboxCss = `
${sceneCss("#000000")}

body { color: #f5f2ea; font-family: Georgia, "Times New Roman", serif; font-size: 20px; line-height: 1.55; }

#container::before { content: ""; position: fixed; inset: 0; background: linear-gradient(to bottom, #000000 0, #000000 11vh, transparent 11vh, transparent 76vh, #000000 76vh); }

/* Without motion, the title is a caption at the foot of the picture, like a place name over an establishing shot. */
#title {
  position: fixed;
  left: 32px;
  bottom: calc(24vh + 16px);
  z-index: 5;
  color: #f5f2ea;
  font-size: 14px;
  font-style: italic;
  letter-spacing: 0.2em;
  text-shadow: 0 1px 8px #000000, 0 0 2px #000000;
  pointer-events: none;
}

#stage { padding: calc(11vh + 16px) 0 4vh; }
#output { width: min(900px, calc(100% - 48px)); margin: auto auto 0; text-align: center; text-shadow: 0 2px 6px #000000, 0 0 2px #000000; scrollbar-color: #6e6a60 transparent; }
.previousResponse { margin-bottom: 10px; color: #b9b3a5; font-style: italic; }
.errorMessage { margin-top: 8px; color: #ffb4a8; }

a.link[href] { color: #ffd98a; text-decoration: underline; text-underline-offset: 4px; }
a.link[href]:hover, a.link[href]:focus-visible { text-decoration-thickness: 2px; outline: none; }

#input { width: min(640px, calc(100% - 48px)); margin: 18px auto 0; }
#text { padding: 6px 0; border: none; border-bottom: 1px solid #6e6a60; background: transparent; color: #f5f2ea; text-align: center; }
#text:focus { border-bottom-color: #f5f2ea; }

#buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 28px; }
#buttons button { padding: 4px 0; border: none; border-bottom: 1px solid transparent; background: transparent; color: #d8d2c4; font: inherit; font-style: italic; cursor: pointer; }
#buttons button:hover, #buttons button:focus-visible { color: #ffffff; border-bottom-color: #ffd98a; outline: none; }

#restart {
  position: fixed;
  top: 0;
  right: 24px;
  z-index: 20;
  height: 11vh;
  padding: 0 4px;
  border: none;
  background: transparent;
  color: #8f897c;
  font: inherit;
  font-size: 12px;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  cursor: pointer;
}
#restart:hover, #restart:focus-visible { color: #ffffff; outline: none; }
#sound { position: fixed; top: 0; right: 16px; z-index: 20; width: 32px; height: 11vh; color: #8f897c; }
#sound:hover, #sound:focus-visible { color: #ffffff; outline: none; }
body:not([data-state="ended"]) #sound + #restart { right: 56px; }
body[data-state="ended"] #restart { height: auto; padding: 10px 28px; border: 1px solid #f5f2ea; color: #f5f2ea; font-size: 13px; }

body[data-state="delay"] #output::after { content: "\\2014"; color: #8f897c; }

@media (max-width: 520px) {
  body { font-size: 17px; }
  #container::before { background: linear-gradient(to bottom, #000000 0, #000000 11vh, transparent 11vh, transparent 66vh, #000000 66vh); }
  #title { left: 20px; bottom: calc(34vh + 14px); }
}

@media (prefers-reduced-motion: no-preference) {
  .node.current { animation: scene-fade 0.6s ease-out; }
  .node:nth-last-child(2 of .node:has(img)) img { animation: scene-hold 0.6s; }
  /* With motion, the film opens on a title card over the picture that fades out. */
  #title {
    top: 11vh;
    right: 0;
    bottom: 24vh;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 24px;
    font-size: clamp(26px, 5vw, 44px);
    font-style: normal;
    letter-spacing: 0.3em;
    text-align: center;
    text-transform: uppercase;
    opacity: 0;
    animation: scene-title 6s ease-in-out 0.4s both;
  }
  body[data-state="delay"] #output::after { animation: sq-breathe 1.6s ease-in-out infinite; }
}

@media (max-width: 520px) and (prefers-reduced-motion: no-preference) {
  #title { bottom: 34vh; }
}

@keyframes scene-fade { from { opacity: 0; } }
@keyframes scene-hold { from, to { visibility: visible; } }
@keyframes scene-title { 0% { opacity: 0; } 20% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; } }
`.trim();

interface PixelAdventure {
  /** `@font-face` family name, embedded as base64 WOFF2. */
  font: string;
  woff2: string;
  /** Generic family behind the pixel font, for characters outside its Latin subset. */
  fallback: string;
  size: string;
  phoneSize: string;
  lineHeight: string;
  uppercase?: boolean;
  text: string;
  /** What the reader acts on (prompt, links, caret) and emphasis. */
  bright: string;
  echo: string;
  error: string;
  muted: string;
  /** Rules, the picture's frame and scrollbars. */
  line: string;
  strip: string;
  onStrip: string;
  stripHeight: string;
  stripPadding: string;
  /** `> ` before each choice, or none. */
  marker?: string;
  endRule: string;
}

/** Latest picture above the current step; only the text area scrolls. */
const pixelAdventureCss = (t: PixelAdventure) => `
@font-face {
  font-family: "${t.font}";
  src: url(data:font/woff2;base64,${t.woff2}) format("woff2");
  font-display: block;
}

* { box-sizing: border-box; }

:root {
  --screen: min(760px, calc(100vw - 32px));
  --pic-top: 16px;
  --pic-h: min(42vh, calc(var(--screen) / 2));
  --strip-h: ${t.stripHeight};
  --head-top: 16px;
}

/* The latest picture stays pinned at the top until another node's pictures replace it; the strip sits under it. */
body:has(.node img) { --head-top: calc(var(--pic-top) + var(--pic-h) + 12px); }

/* One screen that never scrolls: the text area under the strip scrolls on its own. */
html, body {
  height: 100%;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: #000000;
  color: ${t.text};
  font-family: "${t.font}", ${t.fallback};
  font-size: ${t.size};
  line-height: ${t.lineHeight};
  -webkit-font-smoothing: none;${t.uppercase ? "\n  text-transform: uppercase;" : ""}
}

#container { height: 100%; padding: 0 16px; }

#content {
  height: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: var(--head-top) 0 16px;
}

#content > :not(#stage) { flex-shrink: 0; }

.node img {
  position: fixed;
  top: var(--pic-top);
  left: 50%;
  margin-left: calc(var(--screen) / -2);
  width: var(--screen);
  height: var(--pic-h);
  object-fit: cover;
  image-rendering: pixelated;
  display: block;
  z-index: 3;
  visibility: visible;
  outline: 2px solid ${t.line};
  outline-offset: -2px;
}

#title {
  position: sticky;
  top: var(--head-top);
  z-index: 4;
  height: var(--strip-h);
  line-height: var(--strip-h);
  padding: 0 9em 0 ${t.stripPadding};
  background: ${t.strip};
  color: ${t.onStrip};
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#blurb { color: ${t.muted}; margin: 12px 0 0; }
#blurb:empty,
body:has(#output .previousResponse) #blurb { display: none; }

#restart {
  position: fixed;
  top: var(--head-top);
  right: calc(50% - var(--screen) / 2);
  z-index: 5;
  height: var(--strip-h);
  padding: 0 ${t.stripPadding};
  background: transparent;
  color: ${t.onStrip};
  border: none;
  font: inherit;
  line-height: var(--strip-h);
  text-transform: uppercase;
  cursor: pointer;
}

#restart:hover,
#restart:focus-visible,
#sound:hover,
#sound:focus-visible { background: ${t.onStrip}; color: ${t.strip}; outline: none; }

#sound { position: fixed; top: var(--head-top); right: calc(50% - var(--screen) / 2); z-index: 5; width: 32px; height: var(--strip-h); color: ${t.onStrip}; }
body:not([data-state="ended"]) #sound + #restart { right: calc(50% - var(--screen) / 2 + 32px); }
#title:has(~ #sound) { padding-right: calc(9em + 32px); }

/*
 * The text area: everything under the strip, scrolling inside the screen. Its scrollbar sits
 * just outside the text column, a square block on a black track.
 */
#stage {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  margin: 16px -14px 0 0;
  padding: 0 4px 24px 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  scroll-padding-bottom: 24px;
}

#stage::-webkit-scrollbar { width: 10px; }
#stage::-webkit-scrollbar-track { background: #000000; }
#stage::-webkit-scrollbar-thumb { background: ${t.line}; }
#stage::-webkit-scrollbar-thumb:hover { background: ${t.text}; }

@supports not selector(::-webkit-scrollbar) {
  #stage { scrollbar-color: ${t.line} #000000; }
}

#output { display: flex; flex-direction: column; }

/* Hide earlier steps without removing their pictures. */
#output { position: relative; }
#output > * { position: relative; margin: 0 0 1em; }

#output > :has(~ .previousResponse + :not(.errorMessage)),
#output > :has(~ .previousResponse:last-child) {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 0;
  margin: 0;
  overflow: hidden;
  visibility: hidden;
}

.node:nth-last-child(n + 2 of .node:has(img)) img { visibility: hidden; }

.node p { margin: 0 0 0.5em; }
.node p:last-child { margin-bottom: 0; }

.previousResponse { color: ${t.echo}; }
.previousResponse p { margin: 0; }

.errorMessage { color: ${t.error}; }

.node h1, .node h2 { font-size: inherit; font-weight: normal; margin: 0 0 0.5em; color: ${t.bright}; text-transform: uppercase; }
.node h1 { display: inline-block; padding: 0 0.4em; background: ${t.text}; color: #000000; }
.node strong { font-weight: normal; color: ${t.bright}; }
.node code { font-family: inherit; color: ${t.bright}; }
.node ul, .node ol { margin: 0 0 0.5em; padding-left: 2em; }
.node blockquote { margin: 0 0 0.5em; padding-left: 0.8em; border-left: 4px solid ${t.line}; color: ${t.bright}; }
.node blockquote p { margin: 0; }

a.link { color: ${t.bright}; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
a.link[href]:hover,
a.link[href]:focus-visible { background: ${t.bright}; color: #000000; text-decoration: none; outline: none; }
a.link:not([href]) { color: inherit; text-decoration: none; cursor: default; }

#textrow { display: flex; align-items: baseline; }
#cursor { color: ${t.bright}; white-space: pre; user-select: none; }

#cursor::before,
.previousResponse p::before { content: "> "; white-space: pre; }

#text {
  flex: 1;
  min-width: 0;
  padding: 0;
  background: transparent;
  border: none;
  outline: none;
  font: inherit;
  color: ${t.bright};
  caret-color: ${t.bright};
  text-transform: inherit;
}

#buttons { display: flex; flex-direction: column; gap: 2px; }

#buttons button {
  margin-left: -0.4em;
  padding: 0 0.4em;
  background: transparent;
  border: none;
  color: ${t.text};
  font: inherit;
  text-align: left;
  text-transform: inherit;
  cursor: pointer;
}
${t.marker ? `\n#buttons button::before { content: "${t.marker}"; color: ${t.bright}; }\n` : ""}
#buttons button:hover,
#buttons button:focus-visible { background: ${t.text}; color: #000000; outline: none; }
#buttons button:hover::before,
#buttons button:focus-visible::before { color: #000000; }

.caret {
  display: inline-block;
  width: 0.6em;
  height: 1em;
  margin-left: 1px;
  background: ${t.bright};
  vertical-align: -0.12em;
}

body[data-state="delay"] #output::after { content: "_"; color: ${t.bright}; }

body[data-state="ended"] #output::after {
  content: "";
  margin-top: 0.5em;
  border-top: ${t.endRule};
}

body[data-state="ended"] #restart {
  flex: none;
  height: auto;
  margin: 1.2em 0 0;
  padding: 0.2em 1em;
  background: ${t.text};
  color: #000000;
  line-height: inherit;
}

body[data-state="ended"] #restart:hover,
body[data-state="ended"] #restart:focus-visible { background: ${t.bright}; outline: 2px solid ${t.bright}; outline-offset: 3px; }

@media (max-width: 520px) {
  :root { --pic-h: calc(var(--screen) * 0.5625); }
  html, body { font-size: ${t.phoneSize}; }
}

@media (prefers-reduced-motion: no-preference) {
  .caret,
  body[data-state="delay"] #output::after { animation: sq-blink 1s steps(1) infinite; }
}
`.trim();

const bitquestCss = pixelAdventureCss({
  font: "Press Start 2P",
  woff2: PRESS_START_2P_WOFF2,
  fallback: "monospace",
  size: "14px",
  phoneSize: "11px",
  lineHeight: "1.9",
  uppercase: true,
  text: "#bfbfbf",
  bright: "#ffffff",
  echo: "#ffffff",
  error: "#e0907a",
  muted: "#8a8a8a",
  line: "#8a8a8a",
  strip: "#bfbfbf",
  onStrip: "#000000",
  stripHeight: "2em",
  stripPadding: "0.7em",
  endRule: "4px solid #ffffff",
});

const gloamCss = pixelAdventureCss({
  font: "Pixelify Sans",
  woff2: PIXELIFY_SANS_WOFF2,
  fallback: "sans-serif",
  size: "19px",
  phoneSize: "17px",
  lineHeight: "1.5",
  text: "#cfcfcf",
  bright: "#ffffff",
  echo: "#8c8c8c",
  error: "#e5967a",
  muted: "#8c8c8c",
  line: "#5a5a5a",
  strip: "#262626",
  onStrip: "#cfcfcf",
  stripHeight: "1.6em",
  stripPadding: "0.6em",
  marker: "> ",
  endRule: "1px solid #5a5a5a",
});

/** Prepend font licence notices to the shared and theme-specific CSS. */
const withBase = (css: string, fonts: string[] = []) =>
  fonts.length ? `${baseCss}\n\n${getFontNotice(fonts)}\n\n${css}` : `${baseCss}\n\n${css}`;

export const NO_THEME_ID = "none";

export const themes: Theme[] = [
  {
    id: "inkwell",
    name: "Inkwell",
    get description() {
      return t("themes.inkwell");
    },
    css: withBase(inkwellCss),
    background: "#ffffff",
  },
  {
    id: "phosphor",
    name: "Phosphor",
    get description() {
      return t("themes.phosphor");
    },
    css: withBase(phosphorCss, ["VT323"]),
    background: "#000000",
  },
  {
    id: "console",
    name: "Console",
    get description() {
      return t("themes.console");
    },
    css: withBase(consoleCss, ["IBM Plex Mono"]),
    background: "#0a0c0f",
  },
  {
    id: "chatter",
    name: "Chatter",
    get description() {
      return t("themes.chatter");
    },
    css: withBase(chatterCss),
    background: "#f4f5f7",
  },
  {
    id: "afterhours",
    name: "Afterhours",
    get description() {
      return t("themes.afterhours");
    },
    css: withBase(afterhoursCss),
    background: "#111318",
  },
  {
    id: "spotlight",
    name: "Spotlight",
    get description() {
      return t("themes.spotlight");
    },
    css: withBase(spotlightCss, ["Noto Sans"]),
    background: "#0c0d16",
    picture: true,
  },
  {
    id: "rosewater",
    name: "Rosewater",
    get description() {
      return t("themes.rosewater");
    },
    css: withBase(rosewaterCss, ["Shippori Mincho"]),
    background: "#1d1420",
    picture: true,
  },
  {
    id: "pocket",
    name: "Pocket",
    get description() {
      return t("themes.pocket");
    },
    css: withBase(pocketCss, ["Nunito"]),
    background: "#0b0b0f",
    picture: true,
  },
  {
    id: "letterbox",
    name: "Letterbox",
    get description() {
      return t("themes.letterbox");
    },
    css: withBase(letterboxCss),
    background: "#000000",
    picture: true,
  },
  {
    id: "bitquest",
    name: "Bitquest",
    get description() {
      return t("themes.bitquest");
    },
    css: withBase(bitquestCss, ["Press Start 2P"]),
    background: "#000000",
    picture: true,
  },
  {
    id: "gloam",
    name: "Gloam",
    get description() {
      return t("themes.gloam");
    },
    css: withBase(gloamCss, ["Pixelify Sans"]),
    background: "#000000",
    picture: true,
  },
  {
    id: NO_THEME_ID,
    get name() {
      return t("themes.noneName");
    },
    get description() {
      return t("themes.none");
    },
    css: "",
    background: "#ffffff",
  },
];

export const DEFAULT_THEME_ID = "inkwell";

export function getThemeCss(themeId?: string): string {
  return themes.find((t) => t.id === (themeId ?? DEFAULT_THEME_ID))?.css ?? "";
}

export const getThemeBackground = (themeId = DEFAULT_THEME_ID): string =>
  themes.find((t) => t.id === themeId)?.background ?? "#ffffff";
