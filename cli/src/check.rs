//! Static diagnostics for authored markup. Check one file at a time: ids can repeat
//! across routes, and a partial may rely on another template for the target.
use crate::branches::Branches;
use crate::{javascript, output, scan};
use regex::Regex;
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::{Arc, LazyLock};

#[derive(Clone)]
pub struct Report<'a> {
    json: bool,
    base: Option<PathBuf>,
    components: Arc<BTreeSet<&'a str>>,
    parts: Arc<BTreeSet<&'a str>>,
    icons: Arc<BTreeSet<&'a str>>,
    /// Icons that the project draws in its own stylesheets.
    pub drawn: Arc<BTreeSet<String>>,
    scripts: &'a Value,
    diagnostics: Vec<Value>,
}

// Names are short ASCII identifiers. Count a pair of adjacent swapped letters
// as a single edit so that e.g. 'crad' suggests 'card' rather than 'brand'.
/// What other icon sets call the icons that no spelling leads to.
const OTHER_NAMES: &[(&str, &str)] = &[
    ("close cross times xmark cancel", "x"),
    ("add new create", "plus"),
    ("remove subtract", "minus"),
    ("edit pen", "pencil"),
    ("bin delete", "trash-2"),
    ("email envelope", "mail"),
    ("gear cog preferences", "settings"),
    ("filter", "funnel"),
    ("more dots kebab", "ellipsis"),
    ("hamburger bars", "menu"),
    ("spinner loading", "loader-circle"),
    ("warning exclamation", "triangle-alert"),
    ("error danger", "circle-alert"),
    ("success", "circle-check"),
    ("photo picture", "image"),
    ("person account avatar", "user"),
    ("people team", "users"),
    ("chat comment", "message-square"),
    ("notification", "bell"),
    ("world language", "globe"),
    ("logout sign-out", "log-out"),
    ("password key", "key-round"),
    ("location pin marker", "map-pin"),
    ("time", "clock"),
    ("cart basket bag", "shopping-bag"),
    ("print", "printer"),
    ("attachment clip", "paperclip"),
    ("reload sync refresh", "refresh-cw"),
    ("drag handle", "grip-vertical"),
    ("chart graph stats", "chart-column"),
    ("dashboard", "layout-dashboard"),
    ("help support", "life-buoy"),
    ("expand fullscreen", "maximize-2"),
    ("dark", "moon"),
    ("light", "sun"),
];

fn other_name(name: &str) -> Option<&'static str> {
    OTHER_NAMES
        .iter()
        .find(|(words, _)| words.split(' ').any(|word| word == name))
        .map(|(_, icon)| *icon)
}

pub fn closest<'a>(name: &str, choices: &BTreeSet<&'a str>) -> Option<&'a str> {
    near(name, choices).into_iter().min().map(|(_, item)| item)
}

/// All that are only a slip or two away, and how far.
fn near<'a>(name: &str, choices: &BTreeSet<&'a str>) -> Vec<(usize, &'a str)> {
    if name.is_empty() || name.len() > 64 || !name.is_ascii() {
        return Vec::new();
    }
    let limit = if name.len() < 4 { 1 } else { 2 };
    let name = name.to_ascii_lowercase();
    let mut rows = [[0usize; 65]; 3];
    choices
        .iter()
        .copied()
        .filter(|item| name.len().abs_diff(item.len()) <= limit)
        .filter_map(|item| {
            for (n, cell) in rows[0].iter_mut().enumerate() {
                *cell = n;
            }
            for (i, b) in item.bytes().enumerate() {
                let prev = i % 3;
                let next = (i + 1) % 3;
                rows[next][0] = i + 1;
                for (j, a) in name.bytes().enumerate() {
                    let mut cost = (rows[prev][j + 1].min(rows[next][j]) + 1)
                        .min(rows[prev][j] + usize::from(a != b));
                    if i > 0 && j > 0 && a == item.as_bytes()[i - 1] && b == name.as_bytes()[j - 1]
                    {
                        cost = cost.min(rows[(i - 1) % 3][j - 1] + 1);
                    }
                    rows[next][j + 1] = cost;
                }
            }
            let distance = rows[item.len() % 3][name.len()];
            (distance <= limit).then_some((distance, item))
        })
        .collect()
}

/// Up to three icons that someone can have meant: "trash" is trash-2, "check-circle" is
/// circle-check, and "bel" is bell.
fn similar<'a>(name: &str, icons: &BTreeSet<&'a str>) -> Vec<&'a str> {
    let name = name.to_ascii_lowercase();
    let words = name.split(|c: char| !c.is_ascii_alphanumeric());
    let words = words.filter(|word| word.len() > 2).collect::<BTreeSet<_>>();
    // Two changes make "home" into "code", too.
    let slips = near(&name, icons)
        .into_iter()
        .filter(|(away, icon)| *away < 2 || icon.as_bytes()[0] == name.as_bytes()[0]);
    let mut found = slips.collect::<BTreeSet<_>>();
    for icon in icons {
        let own = icon.split('-').filter(|word| words.contains(word)).count();
        if own > 0 && !found.iter().any(|(_, other)| other == icon) {
            // The more words they share, and the fewer others there are, the better.
            found.insert((20 - 5 * own.min(3) + icon.split('-').count() - own, icon));
        }
    }
    found.into_iter().take(3).map(|(_, icon)| icon).collect()
}

#[derive(Clone, Copy)]
struct Attribute<'a> {
    line: usize,
    // None means it depends on an expression. A boolean attribute has value "".
    value: Option<&'a str>,
    raw: &'a str,
}

fn literal(raw: &str) -> Option<&str> {
    let value = raw.trim();
    if let Some(inner) = value.strip_prefix('{').and_then(|v| v.strip_suffix('}')) {
        // JSX accepts data-fui={'dialog'} as well as data-fui="dialog".
        static QUOTED: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r#"^(?:"([^"]*)"|'([^']*)')$"#).unwrap());
        let matched = QUOTED.captures(inner.trim())?;
        return matched
            .get(1)
            .or_else(|| matched.get(2))
            .map(|m| m.as_str());
    }
    // Also names that a script joins or fills in: '<p data-fui="' + (open ? 'card' : 'table'),
    // '<p data-fui="%s">' and data-fui="@kind".
    let filled = |c: char| r#"{}<>$&%@"'\(+[*^"#.contains(c);
    if raw.contains(filled) {
        return None;
    }
    Some(raw)
}

type Attributes<'a> = BTreeMap<&'static str, Attribute<'a>>;
const ATTRIBUTES: &[&str] = &[
    "id",
    "popover",
    "popovertarget",
    "aria-label",
    "aria-labelledby",
    "aria-describedby",
    "aria-controls",
    "data-fui",
    "data-part",
    "data-dialog-open",
    "data-toast-target",
    "data-copy",
    "data-copy-from",
    "data-icon",
    "name",
    "options",
    "suggestions",
    "formats",
];
/// The lists of React that name an icon for what is in them.
const LISTS: &[(&str, &str)] = &[
    ("SelectMenu", "options"),
    ("Autocomplete", "suggestions"),
    ("TagsInput", "suggestions"),
    ("Editor", "formats"),
];

/// Where each brace closes. An expression in JSX can hold objects and functions.
fn braces(text: &str) -> BTreeMap<usize, usize> {
    let (mut open, mut pairs) = (Vec::new(), BTreeMap::new());
    for (at, byte) in text.bytes().enumerate() {
        match byte {
            b'{' => open.push(at),
            b'}' => {
                if let Some(start) = open.pop() {
                    pairs.insert(start, at + 1);
                }
            }
            _ => {}
        }
    }
    pairs
}

struct Tags<'a> {
    text: &'a str,
    closes: BTreeMap<usize, usize>,
    breaks: Vec<usize>,
    // Each with what follows it.
    found: Vec<(&'a str, Attributes<'a>, &'a str)>,
}

/// Every tag with the attributes that we check. Quotes and braces keep the markup in
/// strings, PHP values and JSX expressions together.
fn tags(text: &str, code: bool) -> Vec<(&str, Attributes<'_>, &str)> {
    let mut tags = Tags {
        text,
        closes: braces(text),
        breaks: text.match_indices('\n').map(|(at, _)| at).collect(),
        found: Vec::new(),
    };
    tags.read(0, text.len(), code);
    tags.found
}

impl<'a> Tags<'a> {
    /// Skips comments, scripts and style bodies. `code` is JavaScript, or PHP between
    /// `<?php` and `?>`: its comments are others, and a string can hold "<!--".
    fn read(&mut self, mut at: usize, end: usize, code: bool) {
        static MARKUP: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(
                r#"(?isx)
                    <!--.*?--> | \{\{!?--.*?--\}\} | \{\#.*?\#\} | \{\s*/\*.*?\*/\s*\}
                  | <%.*?%> | <\?(?P<php>.*?)(?:\?>|$)
                  | <script\b[^>]*>.*?</script\s*> | <style\b[^>]*>.*?</style\s*>
                  | <(?P<tag>[a-z][\w.:-]*)"#,
            )
            .unwrap()
        });
        static CODE: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(
                r#"(?isx)
                    (?:^|[\s;,(){}\[\]]) (?: //[^\n]* | /\*.*?\*/ ) | (?m:^)[\ \t]*\#\s[^\n]*
                  | <!--[^"'`].*?-->
                  | <script\b[^>]*>.*?</script\s*> | <style\b[^>]*>.*?</style\s*>
                  | <(?P<tag>[a-z][\w.:-]*)"#,
            )
            .unwrap()
        });
        let text = self.text;
        let tokens: &Regex = if code { &CODE } else { &MARKUP };
        while let Some(token) = tokens.captures_at(&text[..end], at) {
            at = token.get(0).unwrap().end();
            if let Some(php) = token.name("php") {
                self.read(php.start(), php.end(), true);
            }
            let Some(name) = token.name("tag") else {
                continue;
            };
            let mut expressions = Vec::new();
            let Some((attributes, after)) = self.attributes(at, end, &mut expressions) else {
                continue;
            };
            at = after;
            let element = name.as_str();
            self.found.push((element, attributes, &text[at..]));
            for (start, end) in expressions {
                self.read(start, end, code);
            }
            // What stands in these is text.
            static TEXT: LazyLock<Regex> =
                LazyLock::new(|| Regex::new(r"(?i)</(?:textarea|title)\b").unwrap());
            if ["textarea", "title"]
                .iter()
                .any(|name| name.eq_ignore_ascii_case(element))
                && !text[..at].ends_with("/>")
                && let Some(close) = TEXT.find(&text[at..end])
            {
                at += close.start();
            }
        }
    }

    fn close(&self, at: usize, end: usize) -> Option<usize> {
        self.closes.get(&at).copied().filter(|&close| close <= end)
    }

    /// The attributes of a tag and where it ends. Collects its expressions, because
    /// they can hold tags, too.
    fn attributes(
        &self,
        mut at: usize,
        end: usize,
        expressions: &mut Vec<(usize, usize)>,
    ) -> Option<(Attributes<'a>, usize)> {
        static NAME: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"^(?i)([a-z_:][\w:.-]*)(?:\s*(=)\s*)?").unwrap());
        let text = self.text;
        let past = |at: usize, mark: &str| {
            let found = text[at..end].find(mark)?;
            Some(at + found + mark.len())
        };
        let mut attributes = BTreeMap::new();
        if !text[at..end].starts_with(|c: char| c.is_whitespace() || matches!(c, '/' | '>')) {
            return None;
        }
        loop {
            let rest = &text[at..end];
            let first = rest.chars().next()?;
            match first {
                '>' => return Some((attributes, at + 1)),
                '"' | '\'' => at = past(at + 1, &rest[..1])?,
                '<' if rest.starts_with("<?") => at = past(at, "?>")?,
                '<' if rest.starts_with("<%") => at = past(at, "%>")?,
                '<' | '}' => return None,
                _ => {
                    if let Some(close) = self.close(at, end) {
                        expressions.push((at + 1, close - 1));
                        at = close;
                        continue;
                    }
                    let Some(name) = NAME.captures(rest) else {
                        at += first.len_utf8();
                        continue;
                    };
                    let place = at;
                    at += name[0].len();
                    let mut raw = "";
                    if name.get(2).is_some() {
                        let value = &text[at..end];
                        let quote = ["\"", "'", "\\\"", "\\'"]
                            .into_iter()
                            .find(|quote| value.starts_with(quote));
                        let from = at + quote.map_or(0, str::len);
                        at = if let Some(quote) = quote {
                            past(from, quote)?
                        } else if let Some(close) = self.close(at, end) {
                            expressions.push((at + 1, close - 1));
                            close
                        } else if value.starts_with("<?") {
                            past(at, "?>")?
                        } else if value.starts_with("<%") {
                            past(at, "%>")?
                        } else {
                            self.unquoted(at, end)
                        };
                        raw = &text[from..at - quote.map_or(0, str::len)];
                    }
                    if let Some(known) = ATTRIBUTES
                        .iter()
                        .copied()
                        .find(|known| known.eq_ignore_ascii_case(&name[1]))
                    {
                        attributes.entry(known).or_insert(Attribute {
                            line: self.breaks.partition_point(|&line| line < place) + 1,
                            value: literal(raw),
                            raw,
                        });
                    }
                }
            }
        }
    }

    fn unquoted(&self, mut at: usize, end: usize) -> usize {
        while let Some(next) = self.text[at..end].chars().next() {
            if next.is_whitespace()
                || "\"'=<>".contains(next)
                || self.text[at..end].starts_with("/>")
            {
                break;
            }
            at = self.close(at, end).unwrap_or(at + next.len_utf8());
        }
        at
    }
}

/// The icons in options={[{ icon: 'mail' }]}, or in the list of this file that options={list}
/// stands for.
fn listing<'a>(text: &'a str, raw: &'a str) -> Vec<(usize, &'a str, &'static str)> {
    static NAME: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[A-Za-z_$][\w$]*$").unwrap());
    static ICON: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
            r#"(?s)['"]?\bicon['"]?\s*:\s*(?:'([^'\n]*)'|"([^"\n]*)")\s*(?:[,}/\n]|as\b)|'[^'\n]*'|"[^"\n]*"|//[^\n]*|/\*.*?\*/"#,
        )
        .unwrap()
    });
    let raw = raw.trim_matches(['{', '}']).trim();
    if raw.is_empty() {
        return Vec::new();
    }
    let list = if NAME.is_match(raw) {
        let declared = Regex::new(&format!(
            r"\b(?:const|let|var)\s+{}(?:\s*:[^=;]*)?\s*=\s*",
            regex::escape(raw)
        ));
        let Some(declared) = declared.unwrap().find(text) else {
            return Vec::new();
        };
        scan::expression(text, declared.end(), usize::MAX, false)
    } else {
        raw
    };
    let start = list.as_ptr() as usize - text.as_ptr() as usize;
    ICON.captures_iter(list)
        .filter_map(|found| found.get(1).or(found.get(2)))
        .map(|name| {
            let before = &text[..start + name.start()];
            (before.matches('\n').count() + 1, name.as_str(), "")
        })
        .collect()
}

struct Target<'a> {
    element: &'a str,
    component: Option<Attribute<'a>>,
    popover: bool,
    line: usize,
}

impl Target<'_> {
    // A runtime expression may resolve to the right component. A missing
    // attribute or a different literal on the same target cannot.
    fn can_be(&self, name: &str) -> bool {
        self.component
            .is_some_and(|attr| attr.value.is_none_or(|value| value == name))
    }
}

/// What the scripts of a page can add to it.
struct Scripts<'a> {
    any: bool,
    // One that this file does not show, and that is not ours.
    other: bool,
    inline: Vec<&'a str>,
}

impl<'a> Scripts<'a> {
    fn read(text: &'a str) -> Self {
        static SCRIPT: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(r#"(?is)<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>(.*?)(?:</script|$)"#)
                .unwrap()
        });
        static FILE: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(r#"(?i)\bsrc\s*=\s*["']?([^\s"'>]+)|\b(?:from|import)\s*\(?\s*["']([^"']+)"#)
                .unwrap()
        });
        static OWN: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"(?i)formafui|forma/src/|forma\.min\.js").unwrap());
        let mut scripts = Self {
            any: false,
            other: false,
            inline: Vec::new(),
        };
        for script in SCRIPT.captures_iter(text) {
            scripts.any = true;
            let body = script.get(2).unwrap().as_str();
            scripts.other |= [&script[1], body]
                .into_iter()
                .flat_map(|part| FILE.captures_iter(part))
                .any(|file| !OWN.is_match(&file[0]));
            scripts.inline.push(body);
        }
        scripts
    }

    fn can_add(&self, id: &str) -> bool {
        !id.is_empty() && (self.other || self.inline.iter().any(|body| body.contains(id)))
    }
}

impl<'a> Report<'a> {
    pub fn new(library: &'a Value, json: bool) -> Self {
        let names = |key: &str| {
            library[key]
                .as_array()
                .unwrap()
                .iter()
                .filter_map(Value::as_str)
                .collect::<BTreeSet<_>>()
        };
        let mut components = names("components");
        // These are behavior flags on an element, not valid data-fui values.
        for attribute in ["copy", "busy", "tips"] {
            components.remove(attribute);
        }
        Self {
            json,
            base: std::env::current_dir()
                .ok()
                .and_then(|dir| dir.canonicalize().ok()),
            components: components.into(),
            parts: names("knownParts").into(),
            icons: names("icons").into(),
            drawn: Arc::default(),
            scripts: &library["scripts"],
            diagnostics: Vec::new(),
        }
    }

    pub fn is_empty(&self) -> bool {
        self.diagnostics.is_empty()
    }

    fn issue(
        &mut self,
        file: &Path,
        line: usize,
        code: &str,
        error: bool,
        message: impl AsRef<str>,
        suggestion: impl AsRef<str>,
    ) {
        let file = self
            .base
            .as_ref()
            .and_then(|base| file.strip_prefix(base).ok())
            .unwrap_or(file);
        self.diagnostics.push(json!({
            "severity": if error {"error"} else {"warning"},
            "code": code,
            "file": file.to_string_lossy(),
            "line": line,
            "message": message.as_ref(),
            "suggestion": suggestion.as_ref()
        }));
    }

    pub fn unknown_inline(&mut self, file: &Path, line: usize, name: &str) {
        self.issue(
            file,
            line,
            "unknown-inline",
            true,
            format!("Unknown inline component 'fui-{name}'."),
            closest(name, &self.components).map_or_else(
                || "Use a known fui- name in @source inline().".to_string(),
                |item| format!("Use fui-{item}."),
            ),
        );
    }

    pub fn absent(&mut self, path: &Path) {
        self.issue(
            path,
            1,
            "missing-source",
            false,
            "Nothing is at this path.",
            "Correct the -i path or @source rule, or remove it.",
        );
    }

    pub fn unreadable(&mut self, file: &Path, error: &str) {
        self.issue(
            file,
            1,
            "unreadable-file",
            false,
            format!("Cannot read it: {error}."),
            "Correct it, or keep its components with --include.",
        );
    }

    fn validate_names(&mut self, file: &Path, element: &str, attrs: &Attributes, complete: bool) {
        if let Some(attr) = attrs.get("data-fui")
            && let Some(name) = attr.value
        {
            if !self.components.contains(name) {
                let suggested = closest(name, &self.components).map_or_else(
                    || "Use fui search to find the component's data-fui name.".to_string(),
                    |item| format!("Use data-fui=\"{item}\"."),
                );
                self.issue(
                    file,
                    attr.line,
                    "unknown-component",
                    true,
                    format!("Unknown data-fui value '{name}'."),
                    suggested,
                );
            } else if name == "dialog" {
                if !element.eq_ignore_ascii_case("dialog") {
                    self.issue(
                        file,
                        attr.line,
                        "dialog-element",
                        complete,
                        "Forma dialogs require a dialog element.",
                        "Use <dialog data-fui=\"dialog\">.",
                    );
                }
                if !["aria-labelledby", "aria-label"].iter().any(|a| {
                    attrs
                        .get(*a)
                        .is_some_and(|a| a.value.is_none_or(|v| !v.trim().is_empty()))
                }) {
                    self.issue(
                        file,
                        attr.line,
                        "dialog-name",
                        false,
                        "Dialog has no accessible name in this template.",
                        "Point aria-labelledby to the dialog title or set aria-label.",
                    );
                }
            }
        }
        if let Some(Attribute {
            line,
            value: Some(part),
            ..
        }) = attrs.get("data-part")
            && !self.parts.contains(part)
        {
            let suggested = closest(part, &self.parts).map_or_else(
                || "Check the example or keep this name if it belongs to your project.".to_string(),
                |item| format!("Did you mean data-part=\"{item}\"?"),
            );
            self.issue(
                file,
                *line,
                "unknown-part",
                false,
                format!("Unrecognized data-part value '{part}'."),
                suggested,
            );
        }
    }

    fn validate_icons(&mut self, file: &Path, text: &str, named: Vec<(usize, &str, &str)>) {
        static STYLE: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"(?is)<style\b[^>]*>(.*?)</style").unwrap());
        let known = |name: &str| {
            // "custom" is for a drawing of the page's own.
            name.is_empty()
                || name == "custom"
                || self.icons.contains(name)
                || self.drawn.contains(name)
        };
        let unknown = named
            .into_iter()
            .filter(|(_, name, _)| !known(name))
            .collect::<Vec<_>>();
        if unknown.is_empty() {
            return;
        }
        let drawn = STYLE
            .captures_iter(text)
            .flat_map(|style| scan::icons(style.get(1).unwrap().as_str()))
            .collect::<BTreeSet<_>>();
        for (line, name, own) in unknown {
            if drawn.contains(name) {
                continue;
            }
            let meant = match other_name(name).filter(|item| self.icons.contains(item)) {
                Some(item) => vec![item],
                None => similar(name, &self.icons),
            };
            let meant = match meant.as_slice() {
                [] => String::new(),
                [one] => format!("Did you mean {one}? "),
                [some @ .., last] => format!("Did you mean {} or {last}? ", some.join(", ")),
            };
            self.issue(
                file,
                line,
                "unknown-icon",
                false,
                format!("There is no icon '{name}'."),
                format!("{meant}Run fui docs icon for all names.{own}"),
            );
        }
    }

    /// Files are read side by side, so each one gets a list of its own.
    pub fn check(&self, file: &Path, text: &str, unnamed: &[usize]) -> Vec<Value> {
        let mut own = Self {
            diagnostics: Vec::new(),
            ..self.clone()
        };
        // The build warns about the same lines, also outside a tag.
        for &line in unnamed {
            own.issue(
                file,
                line,
                "dynamic-component",
                false,
                "A component name is only known at runtime.",
                "Keep the possible names with --include, for example --include dialog,toast.",
            );
        }
        own.inspect(file, text);
        own.diagnostics
    }

    pub fn add(&mut self, diagnostics: Vec<Value>) {
        self.diagnostics.extend(diagnostics);
    }

    fn inspect(&mut self, file: &Path, text: &str) {
        static RELEVANT: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(r"(?i-u)data-(?:fui|dialog-open|toast-target|copy)\b|formafui/react")
                .unwrap()
        });
        static DOCUMENT: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"(?i-u)<!doctype\s+html\b|<html\b").unwrap());
        static SOURCE: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"(?i)^[cm]?[jt]sx?$").unwrap());
        if !RELEVANT.is_match(text) {
            return;
        }
        let complete = file
            .extension()
            .is_some_and(|ext| ext.eq_ignore_ascii_case("html") || ext.eq_ignore_ascii_case("htm"))
            && DOCUMENT.is_match(text)
            && !["<?", "<%", "{{", "{%", "${", "<!--#", "<template"]
                .iter()
                .any(|marker| text.contains(marker));
        // An id can be there once for each branch of a condition.
        let mut targets: BTreeMap<&str, Vec<Target>> = BTreeMap::new();
        let mut references = Vec::new();
        let code = file
            .extension()
            .is_some_and(|ext| SOURCE.is_match(&ext.to_string_lossy()));
        let mut branches = None;
        let imported = if text.contains("formafui/react") {
            scan::imported(text)
        } else {
            BTreeMap::new()
        };
        let mut icons = Vec::new();
        // The options of our select and of a datalist can have an icon.
        let mut listed = false;
        for (element, attrs, rest) in tags(text, code) {
            let component = attrs.get("data-fui").and_then(|a| a.value);
            self.validate_names(file, element, &attrs, complete);
            match element.to_ascii_lowercase().as_str() {
                "select" => listed = component == Some("select"),
                "datalist" => listed = true,
                _ => {}
            }
            let option = listed && element.eq_ignore_ascii_case("option");
            let react = match element.split_once('.') {
                Some((all, name)) => imported.get(all).filter(|&all| all == "*").map(|_| name),
                None => imported.get(element).map(String::as_str),
            };
            // What stands inside an icon can be a drawing of its own.
            let open = !text[..text.len() - rest.len()].ends_with("/>");
            let filled = open && !rest.trim_start().starts_with("</");
            let named = if react == Some("Icon") {
                attrs.get("name").filter(|_| !filled)
            } else {
                let icon = component == Some("icon") && !filled;
                attrs.get("data-icon").filter(|_| icon || option)
            };
            if let Some((line, name)) = named.and_then(|attr| Some((attr.line, attr.value?))) {
                let own = match react {
                    Some(_) => " For a drawing of your own, use src or an svg inside.",
                    None if option => "",
                    None => " For a drawing of your own, use data-icon=\"custom\".",
                };
                icons.push((line, name, own));
            }
            for (_, list) in LISTS.iter().filter(|(name, _)| react == Some(*name)) {
                let list = attrs.get(list).map(|attr| listing(text, attr.raw));
                icons.extend(list.into_iter().flatten());
            }
            if let Some(copy) = attrs
                .get("data-copy")
                .or_else(|| attrs.get("data-copy-from"))
                && (!element.eq_ignore_ascii_case("button")
                    || !attrs.contains_key("data-fui")
                    || component.is_some_and(|name| name != "button"))
            {
                self.issue(
                    file,
                    copy.line,
                    "copy-button",
                    complete,
                    "Copy requires a Forma button.",
                    "Put data-copy or data-copy-from on <button data-fui=\"button\">.",
                );
            }
            if let Some(&Attribute {
                line,
                value: Some(id),
                ..
            }) = attrs.get("id")
                && !id.is_empty()
            {
                let known = targets.entry(id).or_default();
                let same = known.iter().find(|first| {
                    let branches = branches.get_or_insert_with(|| Branches::read(text, code));
                    let place = |element: &str| element.as_ptr() as usize - text.as_ptr() as usize;
                    let branch = branches.at(place(first.element));
                    branch.is_some() && branch == branches.at(place(element))
                });
                if let Some(first) = same {
                    self.issue(
                        file,
                        line,
                        "duplicate-id",
                        complete,
                        format!("Duplicate id '{id}' first declared on line {}.", first.line),
                        "Give each target its own id and update the matching references.",
                    );
                } else {
                    known.push(Target {
                        element,
                        component: attrs.get("data-fui").copied(),
                        popover: attrs.contains_key("popover"),
                        line,
                    });
                }
            }
            for (&key, attr) in &attrs {
                let Some(value) = attr.value else {
                    continue;
                };
                match key {
                    // data-command-open names a control inside the palette, not a target id.
                    "data-copy-from" => references.push((attr.line, key, value)),
                    "data-dialog-open" | "data-toast-target" => {
                        if !element.eq_ignore_ascii_case("button") {
                            self.issue(
                                file,
                                attr.line,
                                "trigger-element",
                                complete,
                                format!("{key} requires a button."),
                                "Put the trigger on a Forma button.",
                            );
                        }
                        references.push((attr.line, key, value));
                    }
                    "popovertarget" if component.is_some() => {
                        references.push((attr.line, key, value))
                    }
                    "aria-controls" | "aria-labelledby" | "aria-describedby"
                        if component.is_some() =>
                    {
                        for id in value.split_whitespace() {
                            references.push((attr.line, key, id));
                        }
                    }
                    _ => {}
                }
            }
        }
        icons.sort_by_key(|(line, ..)| *line);
        self.validate_icons(file, text, icons);
        let scripts = Scripts::read(text);
        for (line, key, id) in references {
            let named = targets.get(id).map_or(&[][..], Vec::as_slice);
            let (kind, compatible) = match key {
                "data-dialog-open" => (
                    "dialog[data-fui=\"dialog\"]",
                    named
                        .iter()
                        .any(|t| t.element.eq_ignore_ascii_case("dialog") && t.can_be("dialog")),
                ),
                "data-toast-target" => (
                    "[data-fui=\"toast-region\"]",
                    named.iter().any(|t| t.can_be("toast-region")),
                ),
                "popovertarget" => ("element with popover", named.iter().any(|t| t.popover)),
                _ => ("element", !named.is_empty()),
            };
            if !compatible {
                let (code, message) = if !named.is_empty() {
                    (
                        "incompatible-target",
                        format!("{key} points to an incompatible target '{id}'."),
                    )
                } else {
                    (
                        "missing-target",
                        format!("{key} refers to '{id}', which is missing in this file."),
                    )
                };
                let suggestion = if id.is_empty() {
                    format!("Set {key} to the id of the expected target ({kind}).")
                } else {
                    format!("Expected {kind} with id=\"{id}\". Add the target or correct {key}.")
                };
                // Dialog labels and descriptions may be rendered only when
                // opened, e.g. the payment details in the Saldo showcase. A trigger
                // looks for its target at the click, so a script can add that, too.
                let deferred = if key.starts_with("aria-") {
                    scripts.any
                } else {
                    named.is_empty() && scripts.can_add(id)
                };
                self.issue(file, line, code, complete && !deferred, message, suggestion);
            }
        }
    }

    pub fn finish(
        self,
        files: usize,
        names: &BTreeSet<String>,
        selected: &BTreeSet<String>,
        css: &str,
        js: &str,
    ) -> Result<ExitCode, String> {
        let components = names
            .iter()
            .filter(|n| self.components.contains(n.as_str()))
            .collect::<Vec<_>>();
        let behaviors = selected
            .iter()
            .filter(|n| self.scripts["entries"][*n].is_string())
            .collect::<Vec<_>>();
        let modules = javascript::entries(self.scripts, selected)
            .into_iter()
            .map(|path| path.trim_start_matches("./").trim_end_matches(".js"))
            .collect::<Vec<_>>();
        let [css_bytes, js_bytes] = output::contents(css, js, 0).map(|text| text.len());
        let errors = self
            .diagnostics
            .iter()
            .filter(|d| d["severity"] == "error")
            .count();
        let warnings = self.diagnostics.len() - errors;
        let mut text = String::new();
        if self.json {
            let answer = json!({
                "schemaVersion": 1,
                "ok": errors == 0,
                "files": files,
                "errors": errors,
                "warnings": warnings,
                "components": components,
                "behaviors": behaviors,
                "modules": modules,
                "cssBytes": css_bytes,
                "jsBytes": js_bytes,
                "diagnostics": self.diagnostics,
            });
            text = format!("{answer}\n");
        } else {
            for item in self.diagnostics {
                let get = |key: &str| item[key].as_str().unwrap();
                text += &format!(
                    "{}:{} {} [{}] {} {}\n",
                    get("file"),
                    item["line"],
                    get("severity"),
                    get("code"),
                    get("message"),
                    get("suggestion")
                );
            }
            let suffix = |n| if n == 1 { "" } else { "s" };
            text += &format!(
                "Checked {files} file{}. {errors} error{}, {warnings} warning{}.\n",
                suffix(files),
                suffix(errors),
                suffix(warnings)
            );
            if components.is_empty() {
                text += "No components found. Check the -i path or @source rules.\n";
            }
            text += &format!("CSS {css_bytes} bytes, JS {js_bytes} bytes. No files written.\n");
            if modules.is_empty() {
                text += "No JavaScript required.\n";
            } else {
                text += &format!("Behaviors: {}\n", modules.join(", "));
            }
        }
        crate::print(text)?;
        Ok(if errors == 0 {
            ExitCode::SUCCESS
        } else {
            ExitCode::FAILURE
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn found(name: &str, text: &str) -> Vec<(u64, String)> {
        let library = json!({
            "components": ["button", "icon", "select"], "knownParts": [], "scripts": {},
            "icons": ["arrow-left", "arrow-right", "bell", "circle-check", "code", "house",
                "map-pin", "trash-2"],
        });
        let mut report = Report::new(&library, true);
        report.drawn = Arc::new(BTreeSet::from(["lighthouse".to_owned()]));
        report
            .check(Path::new(name), text, &[])
            .into_iter()
            .map(|item| {
                assert_eq!(item["code"], "unknown-icon");
                assert_eq!(item["severity"], "warning");
                let line = item["line"].as_u64().unwrap();
                (line, item["suggestion"].as_str().unwrap().to_owned())
            })
            .collect()
    }

    #[test]
    fn unknown_icons_get_the_nearest_names() {
        for (name, meant) in [
            ("trash", "Did you mean trash-2?"),
            ("home", "Did you mean house?"),
            ("Bel", "Did you mean bell?"),
            ("check-circle", "Did you mean circle-check?"),
            ("arrow", "Did you mean arrow-left or arrow-right?"),
            ("rocket", "Run fui docs icon"),
        ] {
            let text = format!("\n<i data-fui=\"icon\" data-icon=\"{name}\"></i>");
            let [(line, suggestion)] = &found("a.html", &text)[..] else {
                panic!("{name}");
            };
            assert_eq!(*line, 2);
            assert!(suggestion.starts_with(meant), "{suggestion}");
        }
    }

    #[test]
    fn icons_of_the_page_itself_stay_quiet() {
        for text in [
            r#"<i data-fui="icon" data-icon="bell"></i>"#,
            r#"<i data-fui="icon" data-icon="custom" style="--fui-icon-image: url(a.svg)"></i>"#,
            r#"<i data-fui="icon" data-icon="rocket"><svg></svg></i>"#,
            r#"<i data-fui="icon" data-icon="rocket"><?= $svg ?></i>"#,
            r#"<i data-fui="icon" data-icon="lighthouse"></i>"#,
            r#"<style>[data-icon='kite'] { mask: url(a.svg) }</style><i data-fui="icon" data-icon="kite"></i>"#,
            r#"<i data-fui="icon" data-icon="{{ $name }}"></i>"#,
            r#"<i data-fui="icon" data-icon="<?= $name ?>"></i>"#,
            r#"<p data-fui="button"></p><svg data-prefix="fas" data-icon="trash"></svg>"#,
            r#"<p data-fui="button"></p><select><option data-icon="fa-trash"></select>"#,
        ] {
            assert_eq!(found("a.php", text), [], "{text}");
        }
        let option = r#"<select data-fui="select"><option data-icon="trash">A</select>"#;
        assert_eq!(found("a.html", option).len(), 1);
    }

    #[test]
    fn icons_in_react() {
        let text = r#"
            import { Icon as Glyph, SelectMenu, Editor } from 'formafui/react';
            import * as UI from 'formafui/react';
            import { Icon } from '@iconify/react';
            const formats = [
              { name: 'time', icon: 'bell' }, // icon: 'nothing'
              { name: 'place', icon: 'pin' },
            ];
            const mine = [{ icon: 'mdi:home' }];
            const quiet = <><Icon name="mdi:home" /><input name="trash" /><Menu options={mine} />
              <Glyph name={open ? 'bell' : 'nope'} /><Glyph src="/a.svg" />
              <Glyph name="rocket"><svg /></Glyph></>;
            const wrong = <>
              <Glyph name="trash" />
              <UI.Icon name={'trash'} />
              <Editor formats={formats} />
              <SelectMenu options={[
                { image: 'https://a.b/c', icon: 'house' },
                { "icon": "envelope" },
              ]} /></>;"#;
        let lines = found("a.jsx", text)
            .into_iter()
            .map(|(line, _)| line)
            .collect::<Vec<_>>();
        assert_eq!(lines, [7, 14, 15, 19]);
    }
}
