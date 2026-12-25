//! Static diagnostics for authored markup. Check one file at a time: ids can repeat
//! across routes, and a partial may rely on another template for the target.
use crate::{javascript, output};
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
    scripts: &'a Value,
    diagnostics: Vec<Value>,
}

// Names are short ASCII identifiers. Count a pair of adjacent swapped letters
// as a single edit so that e.g. 'crad' suggests 'card' rather than 'brand'.
fn closest<'a>(name: &str, choices: &BTreeSet<&'a str>) -> Option<&'a str> {
    if name.is_empty() || name.len() > 64 || !name.is_ascii() {
        return None;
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
        .min()
        .map(|(_, item)| item)
}

#[derive(Clone, Copy)]
struct Attribute<'a> {
    line: usize,
    // None means it depends on an expression. A boolean attribute has value "".
    value: Option<&'a str>,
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
    let filled = |c: char| r#"{}<>$&%@"'\(+"#.contains(c);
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
];

fn tags(text: &str) -> impl Iterator<Item = (&str, Attributes<'_>)> {
    // Skip comments, scripts and style bodies. Quote-aware boundaries keep
    // markup in ordinary strings, PHP values and JSX expressions together.
    static TAG: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
            r#"(?isx)
                <!--.*?--> | <\?.*?\?> | <%.*?%>
              | <script\b[^>]*>.*?</script\s*> | <style\b[^>]*>.*?</style\s*>
              | <([a-z][\w.:-]*)
                (\s+(?: "[^"]*" | '[^']*' | \{(?:[^{}]|\{[^{}]*\})*\}
                      | <\?.*?\?> | <%.*?%> | [^<>"'{}] )*)? /?>"#,
        )
        .unwrap()
    });
    static ATTR: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
            r#"(?isx)
                ([a-z_:][\w:.-]*)
                (?: \s*=\s* (?: "([^"]*)" | '([^']*)'
                    | (\{(?:[^{}]|\{[^{}]*\})*\} | <\?.*?\?> | <%.*?%> | [^\s"'=<>]+)
                ))?"#,
        )
        .unwrap()
    });
    let (mut offset, mut line) = (0, 1);
    TAG.captures_iter(text).filter_map(move |tag| {
        let (tag_name, list) = (tag.get(1)?, tag.get(2)?);
        let element = tag_name.as_str();
        let mut attrs = BTreeMap::new();
        for attr in ATTR.captures_iter(list.as_str().trim_end_matches('/')) {
            let Some(name) = ATTRIBUTES
                .iter()
                .copied()
                .find(|name| name.eq_ignore_ascii_case(&attr[1]))
            else {
                continue;
            };
            let at = list.start() + attr.get(1).unwrap().start();
            line += text[offset..at].matches('\n').count();
            offset = at;
            let raw = (2..=4).find_map(|i| attr.get(i)).map_or("", |m| m.as_str());
            attrs.entry(name).or_insert(Attribute {
                line,
                value: literal(raw),
            });
        }
        Some((element, attrs))
    })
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

    pub fn unreadable(&mut self, file: &Path, error: &str) {
        self.issue(
            file,
            1,
            "unreadable-file",
            false,
            format!("Cannot read this file: {error}."),
            "Correct the file, or keep its components with --include.",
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
            Regex::new(r"(?i-u)data-(?:fui|dialog-open|toast-target|copy)\b|@forma-ui/react")
                .unwrap()
        });
        static DOCUMENT: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"(?i-u)<!doctype\s+html\b|<html\b").unwrap());
        static SCRIPT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i-u)<script\b").unwrap());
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
        let mut targets: BTreeMap<&str, Target> = BTreeMap::new();
        let mut references = Vec::new();
        for (element, attrs) in tags(text) {
            let component = attrs.get("data-fui").and_then(|a| a.value);
            self.validate_names(file, element, &attrs, complete);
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
            }) = attrs.get("id")
                && !id.is_empty()
            {
                let target = Target {
                    element,
                    component: attrs.get("data-fui").copied(),
                    popover: attrs.contains_key("popover"),
                    line,
                };
                if let Some(first) = targets.get(id) {
                    self.issue(
                        file,
                        line,
                        "duplicate-id",
                        complete,
                        format!("Duplicate id '{id}' first declared on line {}.", first.line),
                        "Give each target its own id and update the matching references.",
                    );
                } else {
                    targets.insert(id, target);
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
        let scripted = SCRIPT.is_match(text);
        for (line, key, id) in references {
            let target = targets.get(id);
            let (kind, compatible) = match key {
                "data-dialog-open" => (
                    "dialog[data-fui=\"dialog\"]",
                    target.is_some_and(|t| {
                        t.element.eq_ignore_ascii_case("dialog") && t.can_be("dialog")
                    }),
                ),
                "data-toast-target" => (
                    "[data-fui=\"toast-region\"]",
                    target.is_some_and(|t| t.can_be("toast-region")),
                ),
                "popovertarget" => ("element with popover", target.is_some_and(|t| t.popover)),
                _ => ("element", target.is_some()),
            };
            if !compatible {
                let (code, message) = if target.is_some() {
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
                // opened, e.g. the payment details in the Saldo showcase.
                let deferred = key.starts_with("aria-") && scripted;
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
    ) -> ExitCode {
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
        let [css_bytes, js_bytes] = [css, js].map(|s| output::contents(s).len());
        let errors = self
            .diagnostics
            .iter()
            .filter(|d| d["severity"] == "error")
            .count();
        let warnings = self.diagnostics.len() - errors;
        if self.json {
            println!(
                "{}",
                json!({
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
                })
            );
        } else {
            for item in self.diagnostics {
                let get = |key: &str| item[key].as_str().unwrap();
                println!(
                    "{}:{} {} [{}] {} {}",
                    get("file"),
                    item["line"],
                    get("severity"),
                    get("code"),
                    get("message"),
                    get("suggestion")
                );
            }
            let suffix = |n| if n == 1 { "" } else { "s" };
            println!(
                "Checked {files} file{}. {errors} error{}, {warnings} warning{}.",
                suffix(files),
                suffix(errors),
                suffix(warnings)
            );
            if components.is_empty() {
                println!("No components found. Check the -i path or @source rules.");
            }
            println!("CSS {css_bytes} bytes, JS {js_bytes} bytes. No files written.");
            if modules.is_empty() {
                println!("No JavaScript required.");
            } else {
                println!("Behaviors: {}", modules.join(", "));
            }
        }
        if errors == 0 {
            ExitCode::SUCCESS
        } else {
            ExitCode::FAILURE
        }
    }
}
