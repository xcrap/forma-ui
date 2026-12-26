//! Read templates as text. Never execute templates or resolve application imports.
use regex::Regex;
use serde_json::Value;
use std::borrow::Cow;
use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;
use std::sync::LazyLock;

// Compile once, even when a watch build scans thousands of small files.
macro_rules! pattern {
    ($expression:expr) => {{
        static RE: LazyLock<Regex> = LazyLock::new(|| Regex::new(&ascii($expression)).unwrap());
        &*RE
    }};
}

/// What \b, \w, \d and \s mean in the JavaScript scanner: a word has only the letters of ASCII, so é
/// ends one, and the mark at the start of a file is a space.
fn ascii(expression: &str) -> String {
    let mut result = String::new();
    let mut chars = expression.chars();
    while let Some(c) = chars.next() {
        match (c, if c == '\\' { chars.next() } else { None }) {
            (_, Some('b')) => result.push_str(r"(?-u:\b)"),
            (_, Some('w')) => result.push_str("[0-9A-Za-z_]"),
            (_, Some('d')) => result.push_str("[0-9]"),
            (_, Some('s')) => result.push_str(r"[\s\u{FEFF}]"),
            (_, next) => result.extend([c].into_iter().chain(next)),
        }
    }
    result
}

/// Filter once before detection, optional behavior hints and diagnostics. A
/// comment marker inside a script, server expression or quoted attribute is
/// ordinary text. Preserve line breaks so diagnostics still point to the source.
pub fn active<'a>(text: &'a str, file: &Path) -> Cow<'a, str> {
    // Only these show <!-- --> to nobody. In any other file it can be a part of a string.
    let markup = pattern!(
        r"(?i)\.(?:[xs]?html?|php\d?|phtml|inc|vue|svelte|astro|twig|jinja2?|j2|njk|nunjucks|liquid|hbs|handlebars|mustache|erb|rhtml|ejs|eta|[hl]?eex|cshtml|vbhtml|razor|jspf?|ftlh?|vm|tpl|latte|gohtml|tmpl|as[pc]x?|master|marko|xml|svg)$"
    );
    if !text.contains("<!--") || !markup.is_match(&file.to_string_lossy()) {
        return Cow::Borrowed(text);
    }
    let tokens = pattern!(
        r#"(?isx)
        ^\s*---\r?\n.*?\n---
      | <!--.*?--> | \{\{!?--.*?--\}\} | \{\#.*?\#\} | <\?.*?(?:\?>|$) | <%.*?%>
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

/// A few characters from here on, so a pattern does not read a whole file.
fn ahead(text: &str, start: usize, length: usize) -> &str {
    let mut end = text.len().min(start + length);
    while !text.is_char_boundary(end) {
        end -= 1;
    }
    &text[start..end]
}

/// The names that an expression spells out, as 'card' or as :card in Ruby.
fn literals(value: &str) -> impl Iterator<Item = &str> {
    // Lookup keys and operands in a comparison do not become component names.
    pattern!(r#"['"`]([a-z][a-z0-9-]*)['"`]|(?:^|[\s(\[{,?]):([a-z][a-z0-9]*)\b"#)
        .captures_iter(value)
        .filter_map(|found| {
            let name = found.get(1).or(found.get(2)).unwrap();
            let quoted = found.get(1).is_some();
            let prefix = value[..name.start() - 1].trim_end();
            let suffix = value[name.end() + usize::from(quoted)..].trim_start();
            if quoted && value.as_bytes()[name.start() - 1] != value.as_bytes()[name.end()]
                || ["==", "!=", "<>"]
                    .iter()
                    .any(|op| prefix.ends_with(op) || suffix.starts_with(op))
            {
                return None;
            }
            let lookup = prefix
                .strip_suffix('[')
                .and_then(|s| s.trim_end().chars().next_back())
                .is_some_and(|c| c.is_alphanumeric() || matches!(c, '_' | ')' | ']'));
            (!lookup).then_some(name.as_str())
        })
}

// Extracting a literal fallback is useful for the bundle, but it does not
// establish what the other branch returns. Only suppress a warning when the
// expression itself, both ternary outcomes or all list items are literal names.
fn resolved(value: &str) -> bool {
    let body = pattern!(
        r"(?i)^(?:<\?(?:=|php\s+echo\b)?|<%=?|\{\{|\{!!|\{%|[$#]?\{|@)|(?:\?>|%>|%\}|!!\}|\}\}?)$"
    )
    .replace_all(value, "");
    let body = body.trim().trim_end_matches(';').trim_end();
    let body = body
        .strip_prefix('(')
        .and_then(|s| s.strip_suffix(')'))
        .unwrap_or(body)
        .trim();
    pattern!(
        r#"(?sx)^(
        (?:(?:[^?]|\?(?:\?|\.|->))+\?\s*(?:['"`][a-z][a-z0-9-]*['"`]|:[a-z][a-z0-9]*)\s*:\s*)*
        (?:['"`][a-z][a-z0-9-]*['"`]|:[a-z][a-z0-9]*)
      | \[\s*['"`][a-z][a-z0-9-]*['"`](?:\s*,\s*['"`][a-z][a-z0-9-]*['"`])*\s*,?\s*\]\s*\[[^]]+\]
    )$"#
    )
    .is_match(body)
}

/// The expression that starts here: up to the end of its argument, statement or
/// joined string.
fn operand(text: &str, start: usize, joined: bool) -> &str {
    expression(text, start, 2000, joined)
}

/// The same for one that can be longer, such as a list of options.
pub fn expression(text: &str, start: usize, length: usize, joined: bool) -> &str {
    let bytes = text.as_bytes();
    let end = bytes.len().min(start.saturating_add(length));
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

/// What a template fills in here: <?= $kind ?>, {{ kind }}, {kind}, "$kind", @kind,
/// "%s" or <#if a>.
fn tag(text: &str) -> &str {
    let whole = pattern!(
        r"(?s)^(?:<\?.*?\?>|<%.*?%>|\{\{.*?\}\}|\{%.*?%\}|\{!!.*?!!\}|</?(?:#|c:)[^>]*>|%(?:\d+\$)?s)"
    );
    if let Some(found) = whole.find(text) {
        return found.as_str();
    }
    let Some(head) = pattern!(r"^(?:[$#@]?!?\{|@(?-u:\w)*\s*\()").find(text) else {
        return pattern!(r#"(?i)^[$@]!?[a-z_](?:\??->|[^\s"'`<>(){}])*"#)
            .find(text)
            .map_or("", |found| found.as_str());
    };
    let mut depth = 1;
    for (at, byte) in text.bytes().enumerate().skip(head.end()) {
        match byte {
            b'(' | b'[' | b'{' => depth += 1,
            b')' | b']' | b'}' => depth -= 1,
            _ => {}
        }
        if depth == 0 {
            return &text[..=at];
        }
    }
    text
}

/// {% if a %}, {{#if a}}, {:else}, @endif and the like choose what comes next, but
/// print nothing.
fn silent(code: &str) -> bool {
    pattern!(
        r"(?i)^(?:(?:<\?(?:php)?|<%-?|\{\{[~-]?|\{%-?|\{[#:/]|@|</?(?:#|c:))[\s}]*[#/^]?(?:end)?(?:if|unless|isset|else|elsif|elif|elseif|switch|case|when|break|choose|otherwise|end)\b|\{(?:if|else|elseif)\b|<[?%](?:php)?[\s}]+[?%]>)"
    )
    .is_match(code)
        && !pattern!(r"\b(?:echo\b|print\b|do:)").is_match(code)
}

/// The names in an attribute that a template fills in, and whether there can be
/// others: "{{ kind }}", "{% if a %}card{% else %}tabs{% endif %}" or, in a joined
/// string, "' + kind + '". Nothing for plain text.
fn filled(text: &str, start: usize) -> Option<(Vec<String>, bool)> {
    let string = pattern!(r#"^(?:(["'`])((?-u:[\w-])*))?(["'`])\s*[.+,]\s*"#);
    if let Some(found) = string.captures(ahead(text, start, 100)) {
        let first = found.get(2).map_or("", |part| part.as_str());
        if first.is_empty() || found[1] != found[3] {
            let from = start + found[0].len();
            let code = operand(text, from, true);
            let rest = ahead(text, from + code.len(), 20);
            // 'date-' + kind is no name that can be read.
            if !first.is_empty() || pattern!(r#"^[\s.+,]*["'`](?-u:[\w-])"#).is_match(rest) {
                let name = pattern!(r"^[a-z](?-u:[\w-])*(?-u:\w)$").find(first);
                return Some((
                    name.map(|name| name.as_str().into()).into_iter().collect(),
                    true,
                ));
            }
            return Some((literals(code).map(str::to_owned).collect(), !resolved(code)));
        }
    }
    let value = ahead(text, start, 2000);
    let quote = value.chars().next().filter(|c| "\"'`".contains(*c));
    let value = &value[quote.map_or(0, char::len_utf8)..];
    let mut names = Vec::new();
    let mut open = false;
    let mut seen = false;
    // The text between the tags, with a mark where one prints something.
    let mut words = String::new();
    let mut at = 0;
    while let Some(next) = value[at..].chars().next().filter(|c| Some(*c) != quote) {
        let code = if "<{$#@%".contains(next) {
            tag(&value[at..])
        } else {
            ""
        };
        if !code.is_empty() {
            seen = true;
            if silent(code) {
                words.push(' ');
            } else {
                names.extend(literals(code).map(str::to_owned));
                open |= !resolved(code);
                words.push('\0');
            }
            at += code.len();
            if quote.is_none() {
                break;
            }
        } else if quote.is_none() || "\"'`<>".contains(next) {
            open = true;
            break;
        } else {
            words.push(next);
            at += next.len_utf8();
        }
    }
    if !seen {
        return None;
    }
    for word in words.split_whitespace() {
        if pattern!(r"^[a-z][a-z0-9-]*$").is_match(word) {
            names.push(word.to_owned());
        } else {
            open |= word != "\0";
        }
    }
    Some((names, open))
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
                || !rest.ends_with(|c: char| c.is_ascii_alphanumeric() || matches!(c, '_' | '-'))
        })
}

/// The body of data: { … } in Ruby, 'data' => [ … ] in PHP and
/// Object.assign(node.dataset, { … }).
fn hashes(text: &str) -> impl Iterator<Item = (usize, &str)> {
    pattern!(r#"\bdata(?:set)?['"]?\s*(?::|=>|,)\s*[{\[]"#)
        .find_iter(text)
        .map(|found| (found.end() - 1, operand(text, found.end() - 1, false)))
}

/// The expression that a property gets here, or nothing when it is a comparison or a type.
fn value(text: &str, start: usize) -> Option<&str> {
    let rest = ahead(text, start, 200);
    // A string with a name to fill in, or with something added to it.
    let open = pattern!(r#"^["'`][^"'`\n]*(?:[{$%]|["'`]\s*[.+])"#);
    let other = pattern!(
        r"^(?:$|[=>]|(?:string|number|boolean|any|unknown|never|undefined|null|nil|None|str|true|false)\b)"
    );
    if rest.starts_with(['"', '\'', '`']) && !open.is_match(rest) {
        let plain = pattern!(r#"^["'`][a-z][a-z0-9-]*["'`]"#).find(rest);
        return plain.map(|plain| plain.as_str());
    }
    (!other.is_match(rest)).then(|| operand(text, start, false))
}

/// Add the names in this markup, and return the places where one is only known at runtime.
fn markup(text: &str, names: &mut BTreeSet<String>, file: &Path) -> Vec<usize> {
    if !pattern!(r"(?i)fui|data").is_match(text) {
        return Vec::new();
    }
    let mut unknown = Vec::new();
    let mut expression = |names: &mut BTreeSet<String>, at, code: Option<&str>| {
        names.extend(code.into_iter().flat_map(literals).map(str::to_owned));
        if code.is_some_and(|code| !resolved(code)) {
            unknown.push(at);
        }
    };
    let attribute = pattern!(r#"(?i)\bdata-fui(?:(?:\.[\w-]+)*\]?\s*=|\]['"]\s*:)\s*"#);
    // Pug, Slim and Haml have an expression here: div(data-fui=kind) or
    // div data-fui=(a ? "b" : "c").
    let script = pattern!(r"(?i)\.(?:pug|jade|slim|haml)$").is_match(&file.to_string_lossy());
    let mut others = Vec::new();
    for found in attribute.find_iter(text) {
        let (at, start) = (found.start(), found.end());
        let rest = ahead(text, start, 2000);
        if bound(text, at) {
            let quoted = pattern!(r#"^(?:"([^"]*)"|'([^']*)'|([^\s"'`<>]+))"#).captures(rest);
            let code = quoted.and_then(|all| (1..=3).find_map(|n| all.get(n)));
            expression(names, at, code.map(|code| code.as_str()));
        } else if script {
            let start = start + usize::from(rest.starts_with('('));
            expression(names, at, value(text, start));
        } else {
            let plain = pattern!(
                r#"(?i)^(?:(["'`])([a-z][a-z0-9-]*)(["'`])|([a-z][a-z0-9-]*)(?:[\s/>]|$))"#
            )
            .captures(rest)
            .filter(|all| all.get(1).map(|q| q.as_str()) == all.get(3).map(|q| q.as_str()));
            if let Some(plain) = plain {
                names.insert(plain.get(2).or(plain.get(4)).unwrap().as_str().to_owned());
            } else if let Some((found, open)) = filled(text, start) {
                names.extend(found);
                // A selector looks a component up: '[data-fui="' + name + '"]'.
                if open && !text[..at].ends_with('[') {
                    others.push(at);
                }
            }
        }
    }
    let property = pattern!(
        r#"(?i)(?:\bdata-fui["'`]?\s*(?:[:,]|=>)?|\bfui\s*:)\s*["'`]([a-z][a-z0-9-]*)["'`]"#
    );
    for found in property.captures_iter(text) {
        names.insert(found[1].to_owned());
    }
    let assigned = pattern!(
        r#"(?i)(?:\bdataset\s*(?:\??\.\s*fui|(?:\?\.\s*)?\[\s*['"`]fui['"`]\s*\])\s*(?:\|\||\?\?|&&)?=|attr(?:ibute)?(?:NS)?\s*(?:\?\.\s*)?\(\s*(?:null\s*,\s*)?\{?\s*['"`]data-fui['"`]\s*,|['"`]data-fui['"`](?:\s*(?::|=>)|\]:|\s*\]\s*(?:\|\||\?\?|&&)?=)|\bdata_fui\s*(?::|=>|=))\s*"#
    );
    for found in assigned.find_iter(text) {
        expression(names, found.start(), value(text, found.end()));
    }
    for (offset, body) in hashes(text) {
        for found in pattern!(r#"[{\[,\s]['":]?fui['"]?\s*(?::|=>)\s*"#).find_iter(body) {
            let code = value(text, offset + found.end());
            expression(names, offset + found.start() + 1, code);
        }
    }
    triggers(text, names);
    unknown.extend(others);
    unknown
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
            [
                "busy", "copy", "tips", "toast", "command", "dialog", "viewer",
            ]
            .into_iter()
            .find(|kind| name.starts_with(kind))
            .map(|kind| if kind == "viewer" { "gallery" } else { kind })
            .map(str::to_owned),
        );
    };
    let attribute = pattern!(
        r#"(?i)\bdata[-_](?:(copy[-_]from|copy|tips|toast[-_]target|command[-_]open|dialog[-_]open|dialog[-_]close|viewer)(?:[\s:=/>"'`]|$)|(busy)["'`]?\s*(?:=>|[=:,])\s*["'`{(:\s]{0,3}(?:auto|[{$<#@]))"#
    );
    for found in attribute.captures_iter(text) {
        add(found.get(1).or(found.get(2)).unwrap().as_str());
    }
    let property = pattern!(
        r#"\bdataset\s*(?:\??\.\s*|(?:\?\.\s*)?\[\s*['"`])(?:(copyFrom|copy|tips|toastTarget|commandOpen|dialogOpen|dialogClose|viewer)(?:['"`]\s*\])?\s*(?:\|\||\?\?|&&)?=[^=]|(busy)(?:['"`]\s*\])?\s*=\s*["'`]auto)"#
    );
    for found in property.captures_iter(text) {
        add(found.get(1).or(found.get(2)).unwrap().as_str());
    }
    let key = pattern!(
        r#"(?i)[{\[,\s]['":]?(?:(copy[-_]?from|copy|tips|toast[-_]?target|command[-_]?open|dialog[-_]?(?:open|close))['"]?\s*(?::|=>)|(busy)['"]?\s*(?::|=>)\s*["'`:]auto|(viewer)['"]?\s*(?::|=>)\s*(?:true|["'`]))"#
    );
    for (_, body) in hashes(text) {
        // Any request can send data: { copy: … }, so the short words need a
        // component beside them.
        let component = pattern!(r#"[{\[,\s]['":]?fui['"]?\s*(?::|=>)"#).is_match(body);
        for found in key.captures_iter(body) {
            let name = found.iter().skip(1).flatten().next().unwrap().as_str();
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

fn include(names: &mut BTreeSet<String>, aliases: &Value, name: &str) {
    if !name.starts_with(|c: char| c.is_ascii_uppercase())
        || matches!(name, "Words" | "Description")
    {
        return;
    }
    match name {
        "ToastTrigger" => names.extend(["toast".into(), "button".into()]),
        "MoreFilters" => names.extend(["filter-bar".into(), "popover".into()]),
        // Its page size is a menu. In HTML the menu is there to be found.
        "Pagination" => names.extend(["pagination".into(), "select-menu".into()]),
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

/// Inspect the original export, never a local alias. With ...rest there can be others.
fn bindings(names: &mut BTreeSet<String>, aliases: &Value, list: &str) -> bool {
    let comments = pattern!(r"(?s)/\*.*?\*/|//[^\n]*");
    let list = comments.replace_all(&list[1..list.len() - 1], "");
    let mut all = true;
    for item in list.split(',') {
        // Use the original export in `Button as B` or `Button: B`. Ignore `type ButtonProps`.
        let name = item
            .trim()
            .split(|c: char| c.is_whitespace() || c == ':' || c == '=')
            .next()
            .unwrap();
        include(names, aliases, name);
        all &= !name.starts_with("...");
    }
    all
}

/// data-layout="ring", { layout: "ring" }, or any way in which only the page knows
/// the value: :data-layout="shape", data-layout=shape or dataset.layout.
macro_rules! option {
    ($name:literal, $values:literal) => {
        pattern!(concat!(
            r"(?i)(?::|\[attr\.)data-",
            $name,
            r"\b|\bdata[-_]",
            $name,
            r#"\s*=\s*(?:\\?["'`]?\s*(?:(?:"#,
            $values,
            r#")\b|[{$<@])|[(a-z])|['"`]data-"#,
            $name,
            r#"['"`]|\bdataset\??\.\s*"#,
            $name,
            r#"\b|\b"#,
            $name,
            r#"['"]?\s*(?::|=>)\s*['"`:](?:"#,
            $values,
            r")\b"
        ))
    };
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
        let dynamic = !behaviors.is_empty() && pattern!(r#"(?i)<\?|<%|\{\{|\{[%$]|\$\{|\{[\w.]+\}|\bdataset\b|\bsetAttribute\b|['"]data-fui['"]\s*[:=]|\bfui\s*:"#).is_match(text);
        let runtime = |name| dynamic && behaviors.contains(name);
        Self {
            // <img>, <NuxtImg>, img(…) in Pug, %img in Haml or a line of Slim. Not a CSS rule.
            image: runtime("avatar") || pattern!(r#"(?im)<[\w.-]*im(?:g|age)\b|\bnew\s+Image\b|(?:\(|,)\s*['"`]img['"`]|%img\b|\bimg\(|^\s*img\b[^{\n]*$"#).is_match(text),
            fieldset: runtime("rating") || pattern!(r#"(?im)<fieldset\b|(?:\(|,)\s*['"`]fieldset['"`]|%fieldset\b|\bfieldset\(|^\s*fieldset\b[^{\n]*$"#).is_match(text),
            dismiss: runtime("callout") || option!("part", "dismiss").is_match(text),
            progress: runtime("progress") || option!("layout", "ring").is_match(text),
            meter: runtime("meter") || option!("variant", "ring|upright").is_match(text),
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
    pub fn parse(text: &str, file: &Path, aliases: &Value) -> Self {
        let mut styles = BTreeSet::new();
        let (behaviors, unnamed) = detect(text, file, &mut styles, aliases);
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
    file: &Path,
    names: &mut BTreeSet<String>,
    aliases: &Value,
) -> (BTreeSet<String>, Vec<usize>) {
    // Quotes can be written for another language: \" and \\\" in a string, \u0022 or &quot;.
    let text = pattern!(r#"\\+(["'])"#).replace_all(text, "$1");
    let text = pattern!(r"(?i)\\u002[27]|&(?:quot|apos|#0*3[49]|#x2[27]);").replace_all(&text, "'");
    let mut behaviors = BTreeSet::new();
    let mut unknown = markup(&text, &mut behaviors, file);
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
    if pattern!(r"(?i)<progress\b").is_match(&text) {
        behaviors.insert("progress".into());
    }
    if text.contains("formafui/react") {
        unknown.extend(imports(&text, names, aliases));
    }
    // The one script that brings a component of its own, from the package or from a copy.
    if pattern!(r"[{,.]\s*(?:notify|toastBehaviors)\b").is_match(&text)
        && pattern!(r#"["'`](?:[^"'`\n]*/)?forma(?:fui)?(?:[@./-][^"'`\n]*)?["'`]"#).is_match(&text)
    {
        names.insert("toast".into());
    }
    if (names.contains("cluster") && pattern!(r"\btips\b").is_match(&text))
        || (names.contains("button") && pattern!(r"\bcopy(?:From)?\s*=").is_match(&text))
    {
        names.insert("tooltip".into());
    }
    (behaviors, lines_at(&text, unknown))
}

/// { Button, Tabs as T }, with comments that can have brackets of their own.
macro_rules! list {
    () => {
        r"\{(?:/\*(?:[^*]|\*+[^*/])*\*+/|//[^\n]*\n|[^{}/]|/[^/*{}])*\}"
    };
}
macro_rules! react {
    () => {
        r#"["'`]formafui/react(?:/[^"'`]*)?["'`]"#
    };
}

/// The components read from one variable: UI.Button, UI['Button'] or { Button } = UI.
/// There can be others when it goes somewhere else as a whole, such as { ...UI },
/// show(UI) or UI[name].
fn members(names: &mut BTreeSet<String>, aliases: &Value, variable: &str, text: &str) -> bool {
    let mut read = false;
    let mut whole = false;
    let lists = pattern!(concat!("(", list!(), r")\s*=\s*([\w$\p{L}]+)"));
    let rest = lists.replace_all(text, |found: &regex::Captures| {
        if &found[2] != variable {
            return found[0].to_owned();
        }
        read = true;
        whole |= !bindings(names, aliases, &found[1]);
        String::new()
    });
    for found in pattern!(r"[\w$\p{L}]+").find_iter(&rest) {
        if found.as_str() != variable {
            continue;
        }
        let (before, after) = (rest[..found.start()].trim_end(), &rest[found.end()..]);
        let access = pattern!(r#"^\s*(?:\??\.\s*|(?:\?\.\s*)?\[\s*["'`])([\w$\p{L}]+)"#);
        if let Some(member) = access.captures(after) {
            include(names, aliases, &member[1]);
            read = true;
        }
        let passed = ["...", "=", "(", ",", ":", "?", "[", "{", ">", "return"]
            .iter()
            .any(|token| before.ends_with(token));
        whole |= passed && pattern!(r"^\s*(?:[,;)}\]\n]|$)").is_match(after)
            || pattern!(r#"^\s*(?:\?\.\s*)?\[\s*[^\s"'`]"#).is_match(after);
    }
    read && !whole
}

/// import { Button, Tabs as T } from 'formafui/react' and import * as UI.
fn statement() -> &'static Regex {
    pattern!(concat!(
        r"\b(?:import|export)\s*(?:[\w$\p{L}]+\s*,\s*)?(?:(",
        list!(),
        r")|\*\s*(?:as\s+([\w$\p{L}]+)\s*)?)\s*from\s*",
        react!()
    ))
}

/// What this file calls the components of Forma, with the name that each has there: Glyph is
/// Icon. All of them together are *.
pub fn imported(text: &str) -> BTreeMap<String, String> {
    let comments = pattern!(r"(?s)/\*.*?\*/|//[^\n]*");
    let mut names = BTreeMap::new();
    for found in statement().captures_iter(text) {
        if let Some(list) = found.get(1) {
            let list = comments.replace_all(list.as_str(), "");
            for item in list.trim_matches(['{', '}']).split(',') {
                let mut words = item.split_whitespace();
                if let Some(name) = words.next() {
                    names.insert(words.last().unwrap_or(name).to_owned(), name.to_owned());
                }
            }
        } else if let Some(all) = found.get(2) {
            names.insert(all.as_str().to_owned(), "*".to_owned());
        }
    }
    names
}

/// The icons that a stylesheet draws itself, with a rule for [data-icon="rocket"].
pub fn icons(css: &str) -> impl Iterator<Item = String> {
    pattern!(r#"\[\s*data-icon\s*=\s*["']?([\w-]+)["']?\s*\]"#)
        .captures_iter(css)
        .map(|found| found[1].to_owned())
}

/// Add what is imported from Forma, and return the places that do not say which
/// components.
fn imports(text: &str, names: &mut BTreeSet<String>, aliases: &Value) -> Vec<usize> {
    let mut unknown = Vec::new();
    let mut known = |found: &str, text: &str| {
        if found.starts_with('{') {
            bindings(names, aliases, found)
        } else {
            members(names, aliases, found, text)
        }
    };
    for found in statement().captures_iter(text) {
        let items = found.get(1).or(found.get(2));
        if !items.is_some_and(|items| known(items.as_str(), text)) {
            unknown.push(found.get(0).unwrap().start());
        }
    }

    let call = pattern!(concat!(
        r"(?s)\b(import|require)\s*\(\s*(?:/\*.*?\*/\s*)*",
        react!(),
        r"\s*,?\s*\)"
    ));
    // const { Tabs } = await import(…), UI = interop(require(…)) and
    // const UI: Type = (await import(…))
    let target = pattern!(concat!(
        r"(?:\b(?:const|let|var)\s+(",
        list!(),
        r"|[\w$\p{L}]+)\s*:[^=;\n]*|(",
        list!(),
        r"|[\w$\p{L}]+)\s*)=\s*(?:await\b|\(|[\w$\p{L}]+\s*\(|/\*[^*]*\*/|\s)*$"
    ));
    let then = pattern!(concat!(
        r"^[\s)]*\.\s*then\s*\(\s*(?:async\s+)?(?:function\s*)?\(?\s*(",
        list!(),
        r"|[\w$\p{L}]+)\s*(?::[^)=]*)?\)?\s*(?:=>)?\s*"
    ));
    for found in call.captures_iter(text) {
        let place = found.get(0).unwrap();
        let mut from = place.start().saturating_sub(1000);
        while !text.is_char_boundary(from) {
            from += 1;
        }
        let before = &text[from..place.start()];
        let rest = ahead(text, place.end(), 1000);
        // typeof import('formafui/react') and import('formafui/react').ButtonProps are types.
        if before.trim_end().ends_with("typeof")
            || &found[1] == "import" && pattern!(r"^\s*\.\s*[A-Z]").is_match(rest)
        {
            continue;
        }
        let spelled = if let Some(callback) = then.captures(rest) {
            // lazy(() => import('formafui/react').then((m) => ({ default: m.DatePicker })))
            let start = place.end() + callback[0].len();
            known(&callback[1], operand(text, start, false))
        } else if let Some(member) =
            pattern!(r#"^[\s)]*(?:\??\.\s*|\[\s*["'`])([A-Z](?-u:\w)*)"#).captures(rest)
        {
            // (await import('formafui/react')).DatePicker
            known(&format!("{{{}}}", &member[1]), text)
        } else {
            target
                .captures(before)
                .is_some_and(|all| known(all.get(1).or(all.get(2)).unwrap().as_str(), text))
        };
        if !spelled {
            unknown.push(place.start());
        }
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
        detect(text, Path::new(""), &mut names, &aliases);
        assert_eq!(
            names,
            expected.iter().map(|name| name.to_string()).collect()
        );
    }

    fn unnamed_lines(text: &str) -> Vec<usize> {
        Template::parse(text, Path::new(""), &json!({})).unnamed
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
            <button data-toast-target="feedback"><article data-viewer>"#,
            &["dialog", "command", "tooltip", "toast", "gallery"],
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
            let found = Template::parse(&text, file, &cases["aliases"]);
            assert_eq!(json!(found.styles), case["names"], "{}", case["file"]);
            assert_eq!(json!(found.unnamed), case["lines"], "{}", case["file"]);
        }
    }

    fn scripts(text: &str, styles: &mut BTreeSet<String>) -> BTreeSet<String> {
        let mut js = detect(text, Path::new(""), styles, &json!({})).0;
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
        let mut js = detect(text, Path::new(""), &mut styles, &json!({})).0;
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
    fn optional_behaviors_in_other_languages() {
        for (text, name) in [
            ("span(data-fui='avatar')\n  img(src='a.jpg')", "avatar"),
            (
                "%span{'data-fui' => 'avatar'}\n  %img{src: 'a.jpg'}",
                "avatar",
            ),
            ("span data-fui='avatar'\n  img src='a.jpg'", "avatar"),
            (
                "<span data-fui='avatar'><NuxtImg src='/a.jpg' /></span>",
                "avatar",
            ),
            ("fieldset(data-fui='rating')\n  legend Rate", "rating"),
            ("fieldset.wide(data-fui='rating')", "rating"),
            ("%fieldset(data-fui='rating')", "rating"),
            (
                "<aside data-fui='callout'><button :data-part='part'>",
                "callout",
            ),
            (
                "%aside(data-fui='callout')\n  %button{data: {part: 'dismiss'}}",
                "callout",
            ),
            (
                "<progress data-fui='progress' :data-layout='shape'>",
                "progress",
            ),
            (
                "progress(data-fui='progress' data-layout=shape)",
                "progress",
            ),
            ("<div data-fui='meter' :data-variant='shape'>", "meter"),
            (
                "<div data-fui='meter' [attr.data-variant]='shape'>",
                "meter",
            ),
            ("%div(data-fui='meter'){data: {variant: :upright}}", "meter"),
        ] {
            let js = scripts(text, &mut BTreeSet::new());
            assert_eq!(js, BTreeSet::from([name.into()]), "{text}");
        }
        // Styles for the element, and a look that needs no script.
        let text = "<span data-fui='avatar'>A</span><i data-fui='rating'></i>
            <div data-fui='meter' data-variant='segments'></div>
            <style>\nimg {}\n fieldset { border: 0 }\n</style>";
        assert!(scripts(text, &mut BTreeSet::new()).is_empty());
        for text in [
            "<form data-busy={'auto'}>",
            "<form data-busy={mode}>",
            "h('form', { 'data-busy': 'auto' })",
            "form(data_busy: :auto)",
        ] {
            let js = scripts(text, &mut BTreeSet::new());
            assert_eq!(js, BTreeSet::from(["busy".into()]), "{text}");
        }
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
            export {ToastTrigger, Pagination as Pages} from "formafui/react";
            const { Stat: Count } = require('formafui/react');
            import { Chart } from 'other'; import type { FilePickerProps } from 'formafui/react';"#,
            &[
                "button",
                "dialog",
                "toast",
                "pagination",
                "select-menu",
                "stat",
            ],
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
