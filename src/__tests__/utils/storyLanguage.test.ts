import {
  formatErrorMessages,
  getBlurbHtml,
  getLanguageName,
  getLanguageOption,
  getLanguageOptions,
  getPageLanguage,
  getPageLanguageAttributes,
  getMuteLabel,
  getRestartLabel,
  getStoryPageBodyHtml,
  isDefaultErrorMessages,
  isRtlLanguage,
  parseErrorMessages,
} from "@utils";
import { sound } from "../fixtures/storyBuilder";

describe("isRtlLanguage", () => {
  it("knows languages written right to left", () => {
    for (const tag of ["ar", "he", "fa", "ur", "yi", "ps", "dv", "ar-EG", "AR"]) expect(isRtlLanguage(tag)).toBe(true);
    for (const tag of ["en", "fr", "ja", "zh-Hant", "ku", "en-GB"]) expect(isRtlLanguage(tag)).toBe(false);
  });

  it("goes by a script subtag over the language", () => {
    expect(isRtlLanguage("sd-Deva")).toBe(false);
    expect(isRtlLanguage("pa-Arab")).toBe(true);
    expect(isRtlLanguage("ku-arab-IQ")).toBe(true);
  });

  it("writes right to left exactly the picker's languages written in a right-to-left script", () => {
    const rtl = getLanguageOptions("en-US")
      .map((option) => option.tag)
      .filter(isRtlLanguage)
      .sort();
    expect(rtl).toEqual(["ae", "ar", "dv", "fa", "he", "ks", "ps", "sd", "ug", "ur", "yi"]);
  });

  it("knows historic right-to-left scripts", () => {
    for (const tag of ["ae", "und-Avst", "und-Phnx", "und-Sogd", "und-Hung", "und-Yezi"]) expect(isRtlLanguage(tag)).toBe(true);
  });

  it("goes by the script a language and region are likely written in", () => {
    expect(isRtlLanguage("pa-PK")).toBe(true);
    expect(isRtlLanguage("az-IR")).toBe(true);
    expect(isRtlLanguage("ku-IQ")).toBe(true);
    expect(isRtlLanguage("sd-IN")).toBe(false);
    expect(isRtlLanguage("pa")).toBe(false);
  });

  it("never reads an extension's value as a script", () => {
    expect(isRtlLanguage("ar-u-nu-latn")).toBe(true);
    expect(isRtlLanguage("en-u-nu-arab")).toBe(false);
  });

  it("falls back to the subtags for a tag Intl can't read", () => {
    expect(isRtlLanguage("ar_EG")).toBe(true);
    expect(isRtlLanguage("en_Arab")).toBe(true);
    expect(isRtlLanguage("ar_u_nu_latn")).toBe(true);
    expect(isRtlLanguage("en_x_arab")).toBe(false);
  });
});

describe("getPageLanguage", () => {
  it("is English, left to right, when the story sets no language", () => {
    expect(getPageLanguage({})).toEqual({ lang: "en", dir: "ltr" });
    expect(getPageLanguage({ language: "" })).toEqual({ lang: "en", dir: "ltr" });
  });

  it("takes the story's language and its direction", () => {
    expect(getPageLanguage({ language: "fr" })).toEqual({ lang: "fr", dir: "ltr" });
    expect(getPageLanguage({ language: "he" })).toEqual({ lang: "he", dir: "rtl" });
  });
});

describe("getPageLanguageAttributes", () => {
  it("writes lang, and dir only for a language written right to left", () => {
    expect(getPageLanguageAttributes({})).toBe(' lang="en"');
    expect(getPageLanguageAttributes({ language: "ja" })).toBe(' lang="ja"');
    expect(getPageLanguageAttributes({ language: "ar" })).toBe(' lang="ar" dir="rtl"');
  });

  it("escapes a tag a story file holds", () => {
    expect(getPageLanguageAttributes({ language: 'x"><script>' })).toBe(' lang="x&quot;&gt;&lt;script&gt;"');
  });
});

describe("getRestartLabel and getStoryPageBodyHtml", () => {
  it("reads Restart unless the story sets a label", () => {
    expect(getRestartLabel({})).toBe("Restart");
    expect(getRestartLabel({ restartLabel: "Recommencer" })).toBe("Recommencer");
  });

  it("writes the label into the page's Restart button as text", () => {
    const html = getStoryPageBodyHtml({ title: "T", restartLabel: "<Again>" });
    expect(html).toContain('<button id="restart" type="button">&lt;Again&gt;</button>');
    expect(getStoryPageBodyHtml({ title: "T" })).toContain('<button id="restart" type="button">Restart</button>');
  });
});

describe("getMuteLabel", () => {
  const sounds = [sound("rain")];

  it("reads Mute unless the story sets a label, and is null when nothing can play", () => {
    expect(getMuteLabel({ sounds })).toBe("Mute");
    expect(getMuteLabel({ sounds, muteLabel: "Muet" })).toBe("Muet");
    expect(getMuteLabel({ muteLabel: "Muet" })).toBeNull();
    expect(getMuteLabel({ sounds: [sound("rain", { data: "https://example.com/rain.mp3" })] })).toBeNull();
  });

  it("puts the button before Restart, its label escaped, only in stories with sounds", () => {
    const html = getStoryPageBodyHtml({ title: "T", sounds, muteLabel: '"Muet" <x>' });
    expect(html).toMatch(
      /<button id="sound" type="button" aria-label="&quot;Muet&quot; &lt;x&gt;" aria-pressed="false"><svg.*<\/svg><\/button>\s*<button id="restart"/,
    );
    expect(getStoryPageBodyHtml({ title: "T" })).not.toContain('id="sound"');
  });
});

describe("getBlurbHtml", () => {
  it("shows each line break in the description as <br>, leaving its HTML as written", () => {
    expect(getBlurbHtml({})).toBe("");
    expect(getBlurbHtml({ blurb: "A <em>dark</em> night.\nA lost bell.\r\nGo." })).toBe(
      "A <em>dark</em> night.<br>A lost bell.<br>Go.",
    );
  });

  it("leaves line breaks inside tags and comments, where they're part of the markup", () => {
    expect(getBlurbHtml({ blurb: '<a\nhref="#credits">Credits</a>\nThanks' })).toBe(
      '<a\nhref="#credits">Credits</a><br>Thanks',
    );
    expect(getBlurbHtml({ blurb: '<span title="a > b\nc">x</span>\ny' })).toBe('<span title="a > b\nc">x</span><br>y');
    expect(getBlurbHtml({ blurb: "<!-- a\nb -->One\nTwo" })).toBe("<!-- a\nb -->One<br>Two");
    expect(getBlurbHtml({ blurb: "1 < 2\n3 > 2" })).toBe("1 < 2<br>3 > 2");
  });

  it("leaves the bodies of scripts, styles, raw text and pre as written", () => {
    const script = "<script>\nwindow.descriptionReady = true;\n</script>";
    expect(getBlurbHtml({ blurb: `${script}\nHello` })).toBe(`${script}<br>Hello`);
    const style = '<STYLE media="x > y">\n#blurb { color: red; }\n</style >';
    expect(getBlurbHtml({ blurb: `A\n${style}\nB` })).toBe(`A<br>${style}<br>B`);
    expect(getBlurbHtml({ blurb: "<textarea>a\nb</textarea>\n<pre>c\nd</pre>" })).toBe(
      "<textarea>a\nb</textarea><br><pre>c\nd</pre>",
    );
    // An unclosed script runs to the end of the page, so nothing after it changes.
    expect(getBlurbHtml({ blurb: "x\n<script>a\nb" })).toBe("x<br><script>a\nb");
    // Only the element's own end tag closes it, and a name that merely starts the same isn't it.
    expect(getBlurbHtml({ blurb: "<script>'</style>'\n</script>" })).toBe("<script>'</style>'\n</script>");
    expect(getBlurbHtml({ blurb: "<prelude>a\nb</prelude>" })).toBe("<prelude>a<br>b</prelude>");
    expect(getBlurbHtml({ blurb: "<pre-note>One\nTwo</pre-note>\nThree" })).toBe("<pre-note>One<br>Two</pre-note><br>Three");
    expect(getBlurbHtml({ blurb: "<pre\nclass=x>a\nb</pre>" })).toBe("<pre\nclass=x>a\nb</pre>");
    // HTML ignores a self-closing slash on a script, so it still runs to the end.
    expect(getBlurbHtml({ blurb: "<script/>\nx" })).toBe("<script/>\nx");
  });

  it("writes the description with its line breaks into the page", () => {
    expect(getStoryPageBodyHtml({ title: "T", blurb: "One\nTwo" })).toContain('<div id="blurb">One<br>Two</div>');
  });
});

describe("language names", () => {
  it("names a language in the editor's language, and in itself when that differs", () => {
    expect(getLanguageName("fr", "en-US")).toBe("French");
    expect(getLanguageOption("fr", "en-US")).toEqual({ tag: "fr", name: "French", nativeName: "français" });
    expect(getLanguageOption("en", "en-GB")).toEqual({ tag: "en", name: "English" });
  });

  it("falls back to the tag for one Intl can't name", () => {
    expect(getLanguageName("not a tag", "en-US")).toBe("not a tag");
  });

  it("lists languages sorted by name, the Chinese scripts included", () => {
    const options = getLanguageOptions("en-US");
    const names = options.map((option) => option.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en-US")));
    expect(options.map((option) => option.tag)).toEqual(expect.arrayContaining(["en", "fr", "ar", "ja", "zh-Hans", "zh-Hant"]));
    expect(new Set(options.map((option) => option.tag)).size).toBe(options.length);
  });

  it("adds a story's own tag when the list doesn't have it", () => {
    expect(getLanguageOptions("en-US").some((option) => option.tag === "pt-BR")).toBe(false);
    expect(getLanguageOptions("en-US", "pt-BR").find((option) => option.tag === "pt-BR")?.name).toBe("Brazilian Portuguese");
    expect(getLanguageOptions("en-US", "fr").filter((option) => option.tag === "fr")).toHaveLength(1);
  });
});

describe("error messages", () => {
  it("shows them one per line", () => {
    expect(formatErrorMessages(["Pardon ?", "Encore ?"])).toBe("Pardon ?\nEncore ?");
    expect(formatErrorMessages(undefined)).toBe("");
  });

  it("reads lines as typed, dropping blank ones, and none as the default", () => {
    expect(parseErrorMessages(" Pardon ?\n\n  \nEncore ?")).toEqual([" Pardon ?", "Encore ?"]);
    expect(parseErrorMessages("\n  ")).toBeUndefined();
  });

  it("knows the English message new stories used to save", () => {
    expect(isDefaultErrorMessages(["Sorry, I didn't get that."])).toBe(true);
    expect(isDefaultErrorMessages([])).toBe(true);
    expect(isDefaultErrorMessages(undefined)).toBe(false);
    expect(isDefaultErrorMessages(["Sorry, I didn't get that.", "Huh?"])).toBe(false);
    expect(isDefaultErrorMessages(["Try again."])).toBe(false);
  });
});
