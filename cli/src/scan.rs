//! Read templates as text. Never execute templates or resolve application imports.
use regex::Regex;
use serde_json::Value;
use std::borrow::Cow;
use std::collections::BTreeSet;
use std::path::Path;
use std::sync::LazyLock;

// Compile once, even when a watch build scans thousands of small files.
macro_rules! pattern {
    ($expression:literal) => {{
        static RE: LazyLock<Regex> = LazyLock::new(|| Regex::new($expression).unwrap());
        &*RE
    }};
}

/// Filter once before detection, optional behavior hints and diagnostics. A
/// comment marker inside a script, server expression or quoted attribute is
/// ordinary text. Preserve line breaks so diagnostics still point to the source.
pub fn active<'a>(text: &'a str, file: &Path) -> Cow<'a, str> {
    if !text.contains("<!--")
        || pattern!(r"(?i)^[cm]?[jt]sx?$")
            .is_match(&file.extension().unwrap_or_default().to_string_lossy())
    {
        return Cow::Borrowed(text);
    }
    let tokens = pattern!(
        r#"(?isx)
        <!--.*?--> | \{\{!?--.*?--\}\} | \{\#.*?\#\} | <\?.*?(?:\?>|$) | <%.*?%>
      | <script\b(?:[^>"']|"[^"]*"|'[^']*')*>.*?(?:</script\s*>|$)
      | <style\b[^>]*>.*?(?:</style\s*>|$)
      | <textarea\b[^>]*>.*?(?:</textarea\s*>|$)
      | <[a-z](?:[^<>"']|"[^"]*"|'[^']*')*>"#
    );
    let mut result = String::new();
    let mut offset = 0;
    for token in tokens.find_iter(text) {
        if token.as_str().starts_with("<!--") && !token.as_str().starts_with("<!--#") {
            result.push_str(&text[offset..token.start()]);
            result.push(' ');
            result.extend(token.as_str().matches('\n'));
            offset = token.end();
        }
    }
    if offset == 0 {
        return Cow::Borrowed(text);
    }
    result.push_str(&text[offset..]);
    Cow::Owned(result)
}

// A name that the page fills in: "<?= $kind ?>", "{{ kind }}", "<%= kind %>",
// {kind}, "$kind", "#{kind}", "@kind" or "%s".
fn filled() -> &'static Regex {
    pattern!(
        r#"(?is)\bdata-fui\s*=\s*["'`]?\s*(<\?.*?\?>|\{\{.*?\}\}|\{%.*?%\}|<%.*?%>|[$#]?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|@\([^()]*(?:\([^()]*\)[^()]*)*\)|[$@][a-z_][^\s"'`<>]*|%(?:\d+\$)?s)"#
    )
}

fn literals(value: &str) -> impl Iterator<Item = &str> {
    // Lookup keys and operands in a comparison do not become component names.
    pattern!(r#"['"`]([a-z][a-z0-9-]*)['"`]"#)
        .captures_iter(value)
        .filter(|found| {
            let token = found.get(0).unwrap();
            let prefix = value[..token.start()].trim_end();
            let suffix = value[token.end()..].trim_start();
            if ["==", "!=", "<>"]
                .iter()
                .any(|op| prefix.ends_with(op) || suffix.starts_with(op))
            {
                return false;
            }
            !prefix
                .strip_suffix('[')
                .and_then(|s| s.trim_end().chars().next_back())
                .is_some_and(|c| c.is_alphanumeric() || matches!(c, '_' | ')' | ']'))
        })
        .map(|found| found.get(1).unwrap().as_str())
}

// Extracting a literal fallback is useful for the bundle, but it does not
// establish what the other branch returns. Only suppress a warning when the
// expression itself, both ternary outcomes or all list items are literal names.
fn resolved(value: &str) -> bool {
    let body =
        pattern!(r"(?i)^(?:<\?(?:=|php\s+echo\b)?|<%=?|\{\{|\{%|[$#]?\{|@)|(?:\?>|%>|%\}|\}\}?)$")
            .replace_all(value, "");
    let body = body.trim().trim_end_matches(';').trim_end();
    let body = body
        .strip_prefix('(')
        .and_then(|s| s.strip_suffix(')'))
        .unwrap_or(body)
        .trim();
    pattern!(
        r#"(?sx)^(
        (?:(?:[^?]|\?(?:\?|\.|->))+\?\s*['"`][a-z][a-z0-9-]*['"`]\s*:\s*)*['"`][a-z][a-z0-9-]*['"`]
      | \[\s*['"`][a-z][a-z0-9-]*['"`](?:\s*,\s*['"`][a-z][a-z0-9-]*['"`])*\s*,?\s*\]\s*\[[^]]+\]
    )$"#
    )
    .is_match(body)
}

/// The expression that starts here: up to the end of its argument, statement or
/// joined string.
fn operand(text: &str, start: usize, joined: bool) -> &str {
    let bytes = text.as_bytes();
    let end = bytes.len().min(start + 2000);
    let mut depth = 0;
    let mut at = start;
    while at < end {
        match bytes[at] {
            quote @ (b'"' | b'\'' | b'`') => {
                // Only a template literal goes on over several lines.
                let rest = &bytes[at + 1..];
                match rest.iter().position(|byte| *byte == quote) {
                    Some(length) if quote == b'`' || !rest[..length].contains(&b'\n') => {
                        at += length + 1;
                    }
                    _ => break,
                }
            }
            b'(' | b'[' | b'{' => depth += 1,
            b')' | b']' | b'}' => {
                if depth == 0 {
                    break;
                }
                depth -= 1;
            }
            _ if depth > 0 => {}
            b';' | b',' => break,
            b'?' | b'%' if bytes.get(at + 1) == Some(&b'>') => break,
            b'.' | b'+' if joined && text[at + 1..].trim_start().starts_with(['"', '\'', '`']) => {
                break;
            }
            // Without a semicolon the line ends it, unless the condition goes on.
            b'\n'
                if !text[start..at]
                    .trim_end()
                    .ends_with(['=', '?', ':', '&', '|', '+'])
                    && !text[at..]
                        .trim_start()
                        .starts_with(['?', ':', '.', '&', '|', '+']) =>
            {
                break;
            }
            _ => {}
        }
        at += 1;
    }
    at = at.min(bytes.len());
    while !text.is_char_boundary(at) {
        at -= 1;
    }
    &text[start..at]
}

// Vue, Alpine and Blade bind :data-fui="kind", v-bind: or x-bind:, and Angular
// [attr.data-fui]. Any other prefix, such as attr:data-fui="card" in Solid, still
// has a plain name.
fn bound(text: &str, at: usize) -> bool {
    let before = &text[..at];
    before.ends_with("[attr.")
        || before.strip_suffix(':').is_some_and(|rest| {
            rest.ends_with("v-bind")
                || rest.ends_with("x-bind")
                || !rest.ends_with(|c: char| c.is_alphanumeric() || matches!(c, '_' | '-'))
        })
}

/// The body of data: { … } in Ruby, 'data' => [ … ] in PHP and
/// Object.assign(node.dataset, { … }).
fn hashes(text: &str) -> impl Iterator<Item = (usize, &str)> {
    pattern!(r#"\bdata(?:set)?['"]?\s*(?::|=>|,)\s*[{\[]"#)
        .find_iter(text)
        .map(|found| (found.end() - 1, operand(text, found.end() - 1, false)))
}

/// Every place that takes a name from an expression, as where it is and the expression.
fn expressions(text: &str) -> Vec<(usize, &str)> {
    let mut places = Vec::new();
    for found in filled().captures_iter(text) {
        let at = found.get(0).unwrap().start();
        if !bound(text, at) {
            places.push((at, found.get(1).unwrap().as_str()));
        }
    }
    let attribute =
        pattern!(r#"(?i)\bdata-fui(?:\.[\w-]+)*\]?\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`<>]+))"#);
    for found in attribute.captures_iter(text) {
        let at = found.get(0).unwrap().start();
        if bound(text, at) {
            places.push((at, (1..=3).find_map(|n| found.get(n)).unwrap().as_str()));
        }
    }
    // '<div data-fui="' . $kind . '">', but not a selector: '[data-fui="' + name + '"]'.
    for found in pattern!(r#"(?i)\bdata-fui\s*=\s*["'`]{1,2}\s*[.+,]\s*"#).find_iter(text) {
        if !text[..found.start()].ends_with('[') {
            places.push((found.start(), operand(text, found.end(), true)));
        }
    }
    let mut value = |at, start: usize| {
        let rest = &text[start..];
        if let Some(plain) = pattern!(r#"^["'`][a-z][a-z0-9-]*["'`]"#).find(rest) {
            places.push((at, plain.as_str()));
        } else if rest.starts_with(['"', '\'', '`']) {
            // Only a string with a name to fill in.
            if pattern!(r#"^["'`][^"'`\n]*[{$]"#).is_match(rest) {
                places.push((at, operand(text, start, false)));
            }
        // Neither a comparison nor a type.
        } else if !pattern!(
            r"^(?:$|[=>]|(?:string|number|boolean|any|unknown|never|undefined|null|nil|None|true|false)\b)"
        )
        .is_match(rest)
        {
            places.push((at, operand(text, start, false)));
        }
    };
    let assigned = pattern!(
        r#"(?i)(?:\bdataset\s*(?:\.\s*fui|\[\s*['"]fui['"]\s*\])\s*=|attr(?:ibute)?\s*\(\s*\{?\s*['"]data-fui['"]\s*,|['"]data-fui['"]\s*(?::|=>))\s*"#
    );
    for found in assigned.find_iter(text) {
        value(found.start(), found.end());
    }
    for (offset, body) in hashes(text) {
        for found in pattern!(r#"[{\[,\s]['":]?fui['"]?\s*(?::|=>)\s*"#).find_iter(body) {
            value(offset + found.start() + 1, offset + found.end());
        }
    }
    places
}

/// Each affected line once, in order.
fn lines_at(text: &str, mut places: Vec<usize>) -> Vec<usize> {
    places.sort_unstable();
    let (mut previous, mut line) = (0, 1);
    let mut lines = Vec::new();
    for place in places {
        line += text[previous..place].matches('\n').count();
        previous = place;
        if lines.last() != Some(&line) {
            lines.push(line);
        }
    }
    lines
}

/// Some trigger buttons have no data-fui value of their own. Read data-dialog-open,
/// dataset.dialogOpen = … and data: { dialog_open: … }.
fn triggers(text: &str, names: &mut BTreeSet<String>) {
    let mut add = |name: &str| {
        let name = name.to_ascii_lowercase();
        names.extend(
            ["busy", "copy", "tips", "toast", "command", "dialog"]
                .into_iter()
                .find(|kind| name.starts_with(kind))
                .map(str::to_owned),
        );
    };
    let attribute = pattern!(
        r#"(?i)\bdata-(copy-from|copy|tips|toast-target|command-open|dialog-open|dialog-close|busy\s*=\s*["'`]?auto)(?:[\s=/>"'`]|$)"#
    );
    for found in attribute.captures_iter(text) {
        add(&found[1]);
    }
    let property = pattern!(
        r#"\bdataset\s*(?:\.\s*|\[\s*['"])(?:(copyFrom|copy|tips|toastTarget|commandOpen|dialogOpen|dialogClose)(?:['"]\s*\])?\s*=[^=]|(busy)(?:['"]\s*\])?\s*=\s*["'`]auto)"#
    );
    for found in property.captures_iter(text) {
        add(found.get(1).or(found.get(2)).unwrap().as_str());
    }
    let key = pattern!(
        r#"(?i)[{\[,\s]['":]?(?:(copy[-_]?from|copy|tips|toast[-_]?target|command[-_]?open|dialog[-_]?(?:open|close))['"]?\s*(?::|=>)|(busy)['"]?\s*(?::|=>)\s*["'`]auto)"#
    );
    for (_, body) in hashes(text) {
        // Any request can send data: { copy: … }, so the short words need a
        // component beside them.
        let component = pattern!(r#"[{\[,\s]['":]?fui['"]?\s*(?::|=>)"#).is_match(body);
        for found in key.captures_iter(body) {
            let name = found.get(1).or(found.get(2)).unwrap().as_str();
            if component
                || !["copy", "tips"]
                    .iter()
                    .any(|word| name.eq_ignore_ascii_case(word))
            {
                add(name);
            }
        }
    }
}

/// Add the names in this markup, and return the places where one is only known at runtime.
fn markup(text: &str, names: &mut BTreeSet<String>) -> Vec<usize> {
    if !pattern!(r"(?i-u)fui|data").is_match(text) {
        return Vec::new();
    }
    let attribute = pattern!(
        r#"(?i)\bdata-fui\s*=\s*(?:["'`]([a-z][a-z0-9-]*)["'`]|([a-z][a-z0-9-]*)(?:[\s/>]|$))"#
    );
    for found in attribute.captures_iter(text) {
        if !bound(text, found.get(0).unwrap().start()) {
            names.insert(found.get(1).or(found.get(2)).unwrap().as_str().to_owned());
        }
    }
    let property = pattern!(
        r#"(?i)(?:\bdataset\s*(?:\.\s*fui|\[\s*['"]fui['"]\s*\])\s*=|['"]data-fui['"]\s*(?:[:,]|=>)|\bfui\s*:)\s*["'`]([a-z][a-z0-9-]*)["'`]"#
    );
    for found in property.captures_iter(text) {
        names.insert(found[1].to_owned());
    }
    triggers(text, names);
    let mut unknown = Vec::new();
    for (at, code) in expressions(text) {
        names.extend(literals(code).map(str::to_owned));
        if !resolved(code) {
            unknown.push(at);
        }
    }
    unknown
}

fn include(names: &mut BTreeSet<String>, aliases: &Value, owner: &str, name: &str) {
    if owner == "core" {
        if matches!(name, "notify" | "toastBehaviors") {
            names.insert("toast".into());
        }
        return;
    }
    if !name.starts_with(|c: char| c.is_ascii_uppercase())
        || matches!(name, "Words" | "Description")
    {
        return;
    }
    match name {
        "ToastTrigger" => names.extend(["toast".into(), "button".into()]),
        "MoreFilters" => names.extend(["filter-bar".into(), "popover".into()]),
        _ => {
            if let Some(component) = aliases.get(name).and_then(Value::as_str) {
                names.insert(component.to_owned());
                return;
            }
            let mut slug = String::new();
            for c in name.chars() {
                if c.is_ascii_uppercase() && !slug.is_empty() {
                    slug.push('-');
                }
                slug.push(c.to_ascii_lowercase());
            }
            names.insert(slug);
        }
    }
}

fn bindings(names: &mut BTreeSet<String>, aliases: &Value, owner: &str, list: &str) {
    let comments = pattern!(r"(?s)/\*.*?\*/|//[^\n]*");
    let list = comments.replace_all(&list[1..list.len() - 1], "");
    for item in list.split(',') {
        // Use the original export in `Button as B` or `Button: B`. Ignore `type ButtonProps`.
        let name = item
            .trim()
            .split(|c: char| c.is_whitespace() || c == ':' || c == '=')
            .next()
            .unwrap();
        include(names, aliases, owner, name);
    }
}

// Optional behavior selectors can span files. A PHP partial may supply an
// avatar's image, an alert's dismiss button, or an attribute for a ring.
#[derive(Default)]
pub struct Hints {
    image: bool,
    dismiss: bool,
    fieldset: bool,
    progress: bool,
    meter: bool,
}

impl Hints {
    fn read(text: &str, behaviors: &BTreeSet<String>) -> Self {
        // Dynamic children, element factories and property assignments can
        // assemble an element without spelling out its complete markup.
        let dynamic = !behaviors.is_empty() && pattern!(r#"(?i-u)<\?|<%|\{\{|\{[%$]|\$\{|\{[\w.]+\}|\bdataset\b|\bsetAttribute\b|['"]data-fui['"]\s*[:=]|\bfui\s*:"#).is_match(text);
        let runtime = |name| dynamic && behaviors.contains(name);
        Self {
            image: runtime("avatar") || pattern!(r#"(?i-u)<img\b|\bnew\s+Image\b|(?:\(|,)\s*['"`]img['"`]"#).is_match(text),
            fieldset: runtime("rating") || pattern!(r#"(?i-u)<fieldset\b|(?:\(|,)\s*['"`]fieldset['"`]"#).is_match(text),
            dismiss: runtime("callout") || pattern!(r#"(?i-u)\bdata-part\s*=\s*\\?["'`]?\s*(?:dismiss\b|\{|\$|<)|['"`]data-part['"`]|\bdataset\.part\b"#).is_match(text),
            progress: runtime("progress") || pattern!(r#"(?i-u)\bdata-layout\s*=\s*\\?["'`]?\s*(?:ring\b|\{|\$|<)|['"`]data-layout['"`]|\bdataset\.layout\b"#).is_match(text),
            meter: runtime("meter") || pattern!(r#"(?i-u)\bdata-variant\s*=\s*\\?["'`]?\s*(?:ring\b|upright\b|\{|\$|<)|['"`]data-variant['"`]|\bdataset\.variant\b"#).is_match(text),
        }
    }

    pub fn merge(&mut self, other: &Self) {
        self.image |= other.image;
        self.dismiss |= other.dismiss;
        self.fieldset |= other.fieldset;
        self.progress |= other.progress;
        self.meter |= other.meter;
    }

    pub fn apply(&self, behaviors: &mut BTreeSet<String>, explicit: &BTreeSet<String>) {
        for (name, needed) in [
            ("avatar", self.image),
            ("callout", self.dismiss),
            ("rating", self.fieldset),
            ("progress", self.progress),
            ("meter", self.meter),
        ] {
            if !needed && !explicit.contains(name) {
                behaviors.remove(name);
            }
        }
    }
}

#[derive(Default)]
pub struct Template {
    pub styles: BTreeSet<String>,
    pub behaviors: BTreeSet<String>,
    pub hints: Hints,
    /// The lines that need --include, because their names are only known at runtime.
    pub unnamed: Vec<usize>,
}

impl Template {
    pub fn parse(text: &str, aliases: &Value) -> Self {
        let mut styles = BTreeSet::new();
        let (behaviors, unnamed) = detect(text, &mut styles, aliases);
        let hints = Hints::read(text, &behaviors);
        Self {
            styles,
            behaviors,
            hints,
            unnamed,
        }
    }
}

/// Add this template's styles to the build. Return only the markup that needs a
/// browser script, because React components attach their own behaviors, and the
/// lines with names a static scanner cannot infer.
fn detect(
    text: &str,
    names: &mut BTreeSet<String>,
    aliases: &Value,
) -> (BTreeSet<String>, Vec<usize>) {
    let escaped;
    let text = if text.contains("\\\"") || text.contains("\\'") {
        escaped = text.replace("\\\"", "\"").replace("\\'", "'");
        &escaped
    } else {
        text
    };
    let mut behaviors = BTreeSet::new();
    let mut unknown = markup(text, &mut behaviors);
    // These are attribute-driven behaviors, not standalone components.
    names.extend(
        behaviors
            .iter()
            .filter(|name| !matches!(name.as_str(), "busy" | "copy" | "tips"))
            .cloned(),
    );
    if behaviors.contains("copy") || behaviors.contains("tips") {
        names.insert("tooltip".into());
    }
    if pattern!(r"(?i-u)<progress\b").is_match(text) {
        behaviors.insert("progress".into());
    }
    if text.contains("formafui") {
        let mut imported = BTreeSet::new();
        unknown.extend(imports(text, &mut imported, aliases));
        names.extend(imported);
    }
    (behaviors, lines_at(text, unknown))
}

/// The components read from one variable: UI.Button, UI['Button'] or
/// const { Button } = UI.
fn members(
    names: &mut BTreeSet<String>,
    aliases: &Value,
    owner: &str,
    variable: &str,
    text: &str,
) -> bool {
    let mut read = false;
    let access = pattern!(r#"([\w$]+)\s*(?:\.|\[\s*['"])\s*([\w$]+)"#);
    for found in access.captures_iter(text) {
        if &found[1] == variable {
            include(names, aliases, owner, &found[2]);
            read = true;
        }
    }
    let destructure = pattern!(r"\b(?:const|let|var)\s*(\{[^{}]*\})\s*=\s*([\w$]+)");
    for found in destructure.captures_iter(text) {
        if &found[2] == variable {
            bindings(names, aliases, owner, &found[1]);
            read = true;
        }
    }
    read
}

/// 'formafui/react' has the components, everything else in the package the plain scripts.
fn owner(found: &regex::Captures, group: usize) -> &'static str {
    found.get(group).map_or("core", |_| "react")
}

/// Add what is imported from Forma, and return the places that do not say which
/// components.
fn imports(text: &str, names: &mut BTreeSet<String>, aliases: &Value) -> Vec<usize> {
    let fixed = pattern!(
        r#"\b(?:import|export)\s*(?:[\w$]+\s*,\s*)?(\{[^}]*\}|\*\s*as\s+[\w$]+)\s*from\s*['"]formafui(?:/(react))?(?:/[^'"]*)?['"]"#
    );
    let load = pattern!(
        r#"\b(?:const|let|var)\s+(\{[^}]*\}|[\w$]+)\s*=\s*(?:await\s+import|require)\s*\(\s*['"]formafui(?:/(react))?(?:/[^'"]*)?['"]\s*\)"#
    );
    let mut unknown = Vec::new();
    for found in fixed.captures_iter(text).chain(load.captures_iter(text)) {
        let (specifiers, owner) = (&found[1], owner(&found, 2));
        if specifiers.starts_with('{') {
            bindings(names, aliases, owner, specifiers);
        } else {
            let variable = specifiers.split_whitespace().next_back().unwrap();
            // It goes somewhere else as a whole, such as { ...UI } or UI[name].
            if !members(names, aliases, owner, variable, text) && owner == "react" {
                unknown.push(found.get(0).unwrap().start());
            }
        }
    }

    // lazy(() => import('formafui/react').then((m) => ({ default: m.DatePicker })))
    let late = pattern!(r#"\bimport\s*\(\s*['"]formafui(?:/(react))?(?:/[^'"]*)?['"]\s*\)"#);
    let then = pattern!(
        r"^\s*\)?\s*\.\s*then\s*\(\s*(?:async\s+)?(?:function\s*)?\(?\s*(\{[^}]*\}|[\w$]+)\s*(?::[^)=]*)?\)?\s*(?:=>)?\s*"
    );
    for found in late.captures_iter(text) {
        let (place, owner) = (found.get(0).unwrap(), owner(&found, 1));
        let rest = &text[place.end()..];
        let known = if let Some(then) = then.captures(rest) {
            let callback = operand(text, place.end() + then[0].len(), false);
            if then[1].starts_with('{') {
                bindings(names, aliases, owner, &then[1]);
                true
            } else {
                members(names, aliases, owner, &then[1], callback)
            }
        } else if let Some(member) = pattern!(r"^\s*\)\s*\.\s*([\w$]+)").captures(rest) {
            // (await import('formafui/react')).DatePicker
            include(names, aliases, owner, &member[1]);
            true
        } else {
            // A type, or a variable that is read above. Anything else passes on
            // the whole module.
            let before = text[..place.start()].trim_end();
            rest.trim_start().starts_with('.')
                || before.ends_with("typeof")
                || before
                    .strip_suffix("await")
                    .is_some_and(|assigned| assigned.trim_end().ends_with('='))
        };
        if !known && owner == "react" {
            unknown.push(place.start());
        }
    }

    // Another file imports from here, and only that one knows which components.
    let all = pattern!(r#"\bexport\s*\*\s*from\s*['"]formafui/react(?:/[^'"]*)?['"]"#);
    unknown.extend(all.find_iter(text).map(|found| found.start()));
    if (names.contains("cluster") && pattern!(r"\btips\b").is_match(text))
        || (names.contains("button") && pattern!(r"\bcopy(?:From)?\s*=").is_match(text))
    {
        names.insert("tooltip".into());
    }
    unknown
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn check(text: &str, expected: &[&str]) {
        let aliases = json!({"DialogClose":"dialog", "KbdItem":"kbd-list"});
        let mut names = BTreeSet::new();
        detect(text, &mut names, &aliases);
        assert_eq!(
            names,
            expected.iter().map(|name| name.to_string()).collect()
        );
    }

    fn unnamed_lines(text: &str) -> Vec<usize> {
        Template::parse(text, &json!({})).unnamed
    }

    #[test]
    fn template_languages() {
        check(
            r#"<div data-fui = stack><button data-fui={"button"} data-copy-from="title">
              <input data-fui="<?= $ok ? 'input' : 'textarea' ?>">
              <p data-fui={{ kind ? 'badge' : 'text' }} />
              <a data-fui={flag ? 'icon' : 'avatar'}> "#,
            &[
                "stack", "button", "tooltip", "input", "textarea", "badge", "text", "icon",
                "avatar",
            ],
        );
        check(
            r#"el.dataset.fui = 'card'; el.dataset["fui"] = "tabs";
           el.setAttribute("data-fui", "button"); const p = {"data-fui": "action-bar"};
           const q = {fui:'select'}; const row = '<td data-fui=\"item\">';"#,
            &["card", "tabs", "button", "action-bar", "select", "item"],
        );
        assert_eq!(
            unnamed_lines("a\ndata-fui={kind}\ndata-fui=\"<?= $kind ?>\"\ndata-fui={x?'a':'b'}"),
            [2, 3]
        );
    }

    #[test]
    fn comments_are_ignored_only_in_markup() {
        let text = r#"<button data-fui="button">Save</button>
            <!-- <div data-fui="editor"><img data-copy="no">
            <div data-fui="<?= $ignored ?>"></div> -->
            <script>const open = "<!--"; node.innerHTML = '<div data-fui="tabs">'; const close = "-->";</script>
            <div data-fui="<?= $kind ?>"></div>"#;
        let filtered = active(text, Path::new("page.php"));
        check(&filtered, &["button", "tabs"]);
        assert_eq!(unnamed_lines(&filtered), [5]);
        assert_eq!(active(text, Path::new("page.js")), text);
        assert_eq!(active(text, Path::new("page.tsx")), text);
    }

    #[test]
    fn fallback_does_not_resolve_runtime_names() {
        let text = r#"<div data-fui="<?= $item['type'] ?? 'card' ?>">
            <div data-fui="<?= $active ? 'button' : 'badge' ?>">
            <div data-fui="<?= $active ? 'icon' : $other ?>">
            <div data-fui={enabled ? item.kind : 'text'}>
            <div data-fui={['button', 'badge'][index]}>"#;
        check(text, &["card", "button", "badge", "icon", "text"]);
        assert_eq!(unnamed_lines(text), [1, 3, 4]);
    }

    #[test]
    fn dynamic_lookups_are_not_names() {
        let text = r#"<div data-fui="<?= $row['dialog'] ?>"></div>
            <div data-fui={item[ "tabs" ]} />"#;
        check(text, &[]);
        assert_eq!(unnamed_lines(text), [1, 2]);
        check(
            r#"<div data-fui="<?= $row['dialog'] ? 'button' : 'card' ?>">"#,
            &["button", "card"],
        );
        check(
            r#"<div data-fui={type === 'editor' ? 'button' : 'avatar'} />
               <div data-fui="<?= 'kanban' != $kind ? 'card' : 'field' ?>">"#,
            &["button", "avatar", "card", "field"],
        );
        let computed = r#"<div data-fui="<?= $row['type'] === 'editor' ? $a : $b ?>">"#;
        check(computed, &[]);
        assert_eq!(unnamed_lines(computed), [1]);
    }

    #[test]
    fn triggers() {
        check(
            r#"<form data-busy="auto"><button data-dialog-open="dlg">
            <button data-command-open='menu'><span data-tips>
            <button data-toast-target="feedback">"#,
            &["dialog", "command", "tooltip", "toast"],
        );
        check(
            "<button data-copy-style='tag' data-busy='no' data-fui='button'>",
            &["button"],
        );
    }

    #[test]
    #[ignore = "Run scripts/check-scan.mjs to generate fixtures from the JS detector"]
    fn catalog() {
        let path = std::env::var_os("FUI_SCAN_FIXTURES").unwrap();
        let cases: Value = serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
        for case in cases["files"].as_array().unwrap() {
            let file = Path::new(case["file"].as_str().unwrap());
            let text = active(case["text"].as_str().unwrap(), file);
            let found = Template::parse(&text, &cases["aliases"]);
            assert_eq!(json!(found.styles), case["names"], "{}", case["file"]);
            assert_eq!(json!(found.unnamed), case["lines"], "{}", case["file"]);
        }
    }

    fn scripts(text: &str, styles: &mut BTreeSet<String>) -> BTreeSet<String> {
        let mut js = detect(text, styles, &json!({})).0;
        Hints::read(text, &js).apply(&mut js, &BTreeSet::new());
        js
    }

    #[test]
    fn optional_behaviors_over_multiple_files() {
        let text = r#"<span data-fui="avatar">AF</span>
          <aside data-fui="callout">Notice</aside><span data-fui="rating" role="img"></span>
          <div data-fui="meter"></div><progress data-fui="progress">"#;
        let mut styles = BTreeSet::new();
        assert!(scripts(text, &mut styles).is_empty());
        let mut js = detect(text, &mut styles, &json!({})).0;
        let mut hints = Hints::read(text, &js);
        assert_eq!(js, styles);
        hints.merge(&Hints::read(
            r#"<img alt="Photo"><button data-part="dismiss">"#,
            &BTreeSet::new(),
        ));
        hints.merge(&Hints::read(r#"data-layout="ring""#, &BTreeSet::new()));
        hints.apply(&mut js, &BTreeSet::from(["rating".into()]));
        assert_eq!(
            js,
            BTreeSet::from([
                "avatar".into(),
                "callout".into(),
                "progress".into(),
                "rating".into()
            ])
        );
        assert_eq!(
            scripts(r#"<fieldset data-fui="rating">"#, &mut styles),
            BTreeSet::from(["rating".into()])
        );
        assert_eq!(
            scripts(r#"el.dataset.fui = 'avatar';"#, &mut styles),
            BTreeSet::from(["avatar".into()])
        );
        assert_eq!(
            scripts(
                r#"<aside data-fui="callout"><?= $content ?></aside>"#,
                &mut styles
            ),
            BTreeSet::from(["callout".into()])
        );
        assert_eq!(
            scripts(
                r#"<div data-fui="meter" data-variant={variant}>"#,
                &mut styles
            ),
            BTreeSet::from(["meter".into()])
        );
    }

    #[test]
    fn scripts_only_for_markup_that_needs_them() {
        let mut styles = BTreeSet::new();
        let js = scripts(
            r#"import { Dialog } from 'formafui/react';
               <button data-copy="text" data-busy="auto"><div data-fui="meter" data-tips>
               <progress data-fui="progress">"#,
            &mut styles,
        );
        assert_eq!(
            js,
            BTreeSet::from(["busy".into(), "copy".into(), "tips".into()])
        );
        assert!(
            ["dialog", "tooltip", "meter", "progress"]
                .iter()
                .all(|n| styles.contains(*n))
        );
        let js = scripts(
            r#"<progress data-layout="ring" value="0.5">
               <div data-fui="meter" data-variant="upright">"#,
            &mut styles,
        );
        assert_eq!(js, BTreeSet::from(["meter".into(), "progress".into()]));
    }

    #[test]
    fn imports() {
        check(
            r#"import {Button as B, /* UI */ DialogClose, type DatePicker} from 'formafui/react';
            export {ToastTrigger} from "formafui/react"; const { Stat: Count } = require('formafui/react');
            import { Chart } from 'other'; import type { FilePickerProps } from 'formafui/react';"#,
            &["button", "dialog", "toast", "stat"],
        );
        check(
            r#"import * as $ui from 'formafui/react'; const {Dialog, Button: B} = $ui;
            const ignored = More$ui.Calendar; const {Chart} = $uiExtra;
            const a = $ui["KbdItem"]; const s = <$ui.DatePicker />;"#,
            &["dialog", "button", "kbd-list", "date-picker"],
        );
        check(
            r#"const U = await import('formafui'); const {notify: show} = U;"#,
            &["toast"],
        );
    }
}
