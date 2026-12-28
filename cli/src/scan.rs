//! Read templates as text. Never execute templates or resolve application imports.
use crate::why::{Record, Source, Why};
use regex::{Match, Regex};
use serde_json::Value;
use std::borrow::Cow;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::path::{Component, Path, PathBuf};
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

/// Finds the next match from a place on, and keeps the answer. A file with thousands of brackets
/// that never close is then read once, and not again for each of them.
pub struct Finder<'a> {
    text: &'a str,
    pattern: &'static Regex,
    // The last answer, for every place between these two.
    from: usize,
    to: Option<usize>,
    found: Option<Match<'a>>,
}

impl<'a> Finder<'a> {
    pub fn new(text: &'a str, pattern: &'static Regex) -> Self {
        Self {
            text,
            pattern,
            from: 0,
            to: None,
            found: None,
        }
    }

    pub fn next(&mut self, at: usize) -> Option<Match<'a>> {
        if at < self.from || self.to.is_none_or(|to| at > to) {
            self.from = at;
            self.found = self.pattern.find_at(self.text, at);
            self.to = Some(self.found.map_or(self.text.len(), |found| found.start()));
        }
        self.found
    }
}

enum Step {
    To(usize),
    End(Option<usize>),
}

/// Goes from place to place until one ends. Ways that meet are only walked once.
#[derive(Default)]
struct Follower(HashMap<usize, Option<usize>>);

impl Follower {
    fn end(&mut self, mut place: usize, mut next: impl FnMut(usize) -> Step) -> Option<usize> {
        let mut passed = Vec::new();
        let end = loop {
            if let Some(end) = self.0.get(&place) {
                break *end;
            }
            passed.push(place);
            match next(place) {
                Step::To(other) => place = other,
                Step::End(end) => break end,
            }
        };
        self.0.extend(passed.into_iter().map(|place| (place, end)));
        end
    }
}

/// Finds where the opening tag of a script ends. A quote in it can hold a ">".
pub struct Opening<'a> {
    text: &'a str,
    marks: Finder<'a>,
    ends: Follower,
}

impl<'a> Opening<'a> {
    pub fn new(text: &'a str) -> Self {
        Self {
            text,
            marks: Finder::new(text, pattern!(r#"[>"']"#)),
            ends: Follower::default(),
        }
    }

    /// From the end of its name.
    pub fn end(&mut self, at: usize) -> Option<usize> {
        let text = self.text;
        let first = self.marks.next(at)?.start();
        self.ends.end(first, |place| {
            let quote = &text[place..=place];
            if quote == ">" {
                return Step::End(Some(place + 1));
            }
            let next = text[place + 1..].find(quote).and_then(|length| {
                let after = place + length + 2;
                Some(after + text[after..].find(['>', '"', '\''])?)
            });
            next.map_or(Step::End(None), Step::To)
        })
    }
}

/// The end of any other tag. It has no "<" outside of quotes.
fn tag_end(text: &str, mut at: usize) -> Option<usize> {
    loop {
        at += text[at..].find(['<', '>', '"', '\''])? + 1;
        match &text[at - 1..at] {
            ">" => return Some(at),
            "<" => return None,
            quote => at += text[at..].find(quote)? + 1,
        }
    }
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
    let find = |pattern| Finder::new(text, pattern);
    let mut comments = find(pattern!("-->"));
    let mut blade = find(pattern!(r"--\}\}"));
    let mut twig = find(pattern!(r"#\}"));
    let mut ruby = find(pattern!("%>"));
    let mut brackets = find(pattern!(">"));
    let mut scripts = Opening::new(text);
    let name = pattern!(r"(?i)^(?:(script)|(style)|(textarea))\b");
    let mut body = |at: usize| {
        let name = name.captures(ahead(text, at, 12))?;
        let after = at + name[0].len();
        let (open, close) = if name.get(1).is_some() {
            (scripts.end(after)?, pattern!(r"(?i)</script\s*>"))
        } else if name.get(2).is_some() {
            (brackets.next(after)?.end(), pattern!(r"(?i)</style\s*>"))
        } else {
            (brackets.next(after)?.end(), pattern!(r"(?i)</textarea\s*>"))
        };
        let end = close.find_at(text, open);
        Some(end.map_or(text.len(), |end| end.end()))
    };
    let token = pattern!(r"(?i)<!--|\{\{!?--|\{#|<[?%]|<[a-z]");
    // What stands before the page in Astro and Markdown.
    let front = pattern!(r"(?s)^\s*---\r?\n.*?\n---").find(text);
    let mut at = front.map_or(0, |front| front.end());
    let mut result = String::new();
    let mut offset = 0;
    while let Some(found) = token.find_at(text, at) {
        let start = found.end();
        let end = match found.as_str() {
            "<!--" => comments.next(start).map(|end| end.end()),
            "{{--" | "{{!--" => blade.next(start).map(|end| end.end()),
            "{#" => twig.next(start).map(|end| end.end()),
            "<%" => ruby.next(start).map(|end| end.end()),
            "<?" => Some(
                text[start..]
                    .find("?>")
                    .map_or(text.len(), |end| start + end + 2),
            ),
            _ => body(start - 1).or_else(|| tag_end(text, start)),
        };
        let Some(end) = end else {
            at = found.start() + 1;
            continue;
        };
        at = end;
        if found.as_str() == "<!--" && !text[start..].starts_with('#') {
            result.push_str(&text[offset..found.start()]);
            result.push(' ');
            result.extend(text[start..end].matches('\n'));
            offset = end;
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
    let mut end = text.len().min(start.saturating_add(length));
    while !text.is_char_boundary(end) {
        end -= 1;
    }
    &text[start..end]
}

const COMPARED: [&str; 3] = ["==", "!=", "<>"];

// A comment or a type assertion can stand between a string and its operator.
fn following(text: &str) -> &str {
    let text = text.trim_start();
    if !text.starts_with('/') && !text.starts_with("as") {
        return text;
    }
    let end = pattern!(r"^(?:(?:/\*(?s:.*?)\*/|//[^\n]*|as\s+const\b)\s*)+")
        .find(text)
        .map_or(0, |item| item.end());
    &text[end..]
}

fn comparison(text: &str) -> bool {
    COMPARED.iter().any(|op| text.starts_with(op))
        || pattern!(r"^(?:in|instanceof)\b").is_match(text)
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
            let suffix = following(&value[name.end() + usize::from(quoted)..]);
            if quoted && value.as_bytes()[name.start() - 1] != value.as_bytes()[name.end()]
                || COMPARED.iter().any(|op| prefix.ends_with(op))
                || comparison(suffix)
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
    let code = ahead(text, start, length);
    let whole = start + code.len() == text.len();
    let bytes = code.as_bytes();
    let next = |mark: u8, at: usize| {
        let found = bytes[at..].iter().position(|byte| *byte == mark);
        found.map(|length| at + length)
    };
    let mut depth = 0;
    let mut line = 0;
    let mut at = 0;
    while at < bytes.len() {
        match bytes[at] {
            quote @ (b'"' | b'\'' | b'`') => {
                // Only a template literal goes on over several lines.
                if line <= at {
                    line = next(b'\n', at).unwrap_or(usize::MAX);
                }
                let line = if quote == b'`' { usize::MAX } else { line };
                match next(quote, at + 1) {
                    Some(close) if close < line => at = close,
                    None if !whole && line == usize::MAX => return code,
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
            b'.' | b'+' if joined && code[at + 1..].trim_start().starts_with(['"', '\'', '`']) => {
                break;
            }
            // Without a semicolon the line ends it, unless the condition goes on.
            b'\n' => {
                let rest = code[at..].trim_start();
                if !code[..at]
                    .trim_end()
                    .ends_with(['=', '?', ':', '&', '|', '+'])
                    && !rest.starts_with(['?', ':', '.', '&', '|', '+'])
                    && !comparison(following(rest))
                {
                    break;
                }
                at = code.len() - rest.len() - 1;
            }
            _ => {}
        }
        at += 1;
    }
    // What stops it is never in the middle of a letter.
    &code[..at.min(code.len())]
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

/// What data: { … } in Ruby, 'data' => [ … ] in PHP and Object.assign(node.dataset, { … })
/// hold: the places of a fui and of its value, and the names of what needs a script.
fn hashes(text: &str) -> (Vec<(usize, usize)>, Vec<&str>) {
    let mut places = Vec::new();
    let mut triggers = Vec::new();
    let mut keys = None;
    let (mut first, mut read) = (0, 0);
    for found in pattern!(r#"\bdata(?:set)?['"]?\s*(?::|=>|,)\s*[{\[]"#).find_iter(text) {
        let keys = keys.get_or_insert_with(|| {
            pattern!(
                r#"(?i)[{\[,\s]['":]?(?:(fui|copy[-_]?from|copy|tips|toast[-_]?target|command[-_]?open|dialog[-_]?(?:open|close))['"]?\s*(?::|=>)|(busy)['"]?\s*(?::|=>)\s*["'`:]auto|(viewer)['"]?\s*(?::|=>)\s*(?:true|["'`]))"#
            )
            .captures_iter(text)
            .map(|key| {
                let name = key.iter().skip(1).flatten().next().unwrap().as_str();
                (key.get(0).unwrap().range(), name)
            })
            .collect::<Vec<_>>()
        });
        let start = found.end() - 1;
        while keys.get(first).is_some_and(|(key, _)| key.start < start) {
            first += 1;
        }
        if first == keys.len() {
            break;
        }
        let end = start + operand(text, start, false).len();
        let count = keys[first..]
            .iter()
            .take_while(|(key, _)| key.end <= end)
            .count();
        let own = &keys[first..first + count];
        // Any request can send data: { copy: … }, so the short words need a
        // component beside them.
        let component = own.iter().any(|(_, name)| *name == "fui");
        for (at, (key, name)) in own.iter().enumerate() {
            if *name == "fui" {
                // One hash can stand in another. Read what is in both once.
                if first + at >= read {
                    let value = &text[key.end..];
                    let space = value.len() - value.trim_start().len();
                    places.push((key.start + 1, key.end + space));
                }
            } else if !name.eq_ignore_ascii_case("fui")
                && (component
                    || !["copy", "tips"]
                        .iter()
                        .any(|word| name.eq_ignore_ascii_case(word)))
            {
                triggers.push(*name);
            }
        }
        read = read.max(first + count);
    }
    (places, triggers)
}

/// The expression that a property gets here, or nothing when it is a comparison or a type.
fn value(text: &str, start: usize) -> Option<&str> {
    let rest = ahead(text, start, 200);
    let other = pattern!(
        r"^(?:$|[=>]|(?:string|number|boolean|any|unknown|never|undefined|null|nil|None|str|true|false)\b)"
    );
    if other.is_match(rest) {
        return None;
    }
    // In Pug and Slim a word can follow a complete string. An operator continues it.
    if let Some(plain) = pattern!(r#"^["'`][^"'`\n{$%]*["'`]"#).find(rest) {
        let next = following(&text[start + plain.end()..]);
        // Begin at the operator, past any commas or quotes inside the comment.
        if comparison(next) {
            return Some(operand(text, text.len() - next.len(), false));
        }
        if pattern!(r"(?i)^(?:$|[;,\]})]|\w|</script\b)").is_match(next) {
            return pattern!(r#"^["'`][a-z][a-z0-9-]*["'`]$"#)
                .find(plain.as_str())
                .map(|name| name.as_str());
        }
    }
    Some(operand(text, start, false))
}

/// Add the names in this markup, and return the places where one is only known at runtime.
fn markup<T: Record>(
    text: &str,
    names: &mut BTreeSet<String>,
    file: &Path,
    trace: &mut T,
) -> Vec<usize> {
    if !pattern!(r"(?i)fui|data").is_match(text) {
        return Vec::new();
    }
    let mut unknown = Vec::new();
    let mut expression = |names: &mut BTreeSet<String>, at, code: Option<&str>, trace: &mut T| {
        for name in code.into_iter().flat_map(literals) {
            trace.hit(&text[at..], name, Source::Markup);
            names.insert(name.to_owned());
        }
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
            expression(names, at, code.map(|code| code.as_str()), trace);
        } else if script {
            let start = start + usize::from(rest.starts_with('('));
            expression(names, at, value(text, start), trace);
        } else {
            let plain = pattern!(
                r#"(?i)^(?:(["'`])([a-z][a-z0-9-]*)(["'`])|([a-z][a-z0-9-]*)(?:[\s/>]|$))"#
            )
            .captures(rest)
            .filter(|all| all.get(1).map(|q| q.as_str()) == all.get(3).map(|q| q.as_str()));
            if let Some(plain) = plain {
                let name = plain.get(2).or(plain.get(4)).unwrap().as_str();
                trace.hit(&text[at..], name, Source::Markup);
                names.insert(name.to_owned());
            } else if let Some((found, open)) = filled(text, start) {
                for name in found {
                    trace.hit(&text[at..], &name, Source::Markup);
                    names.insert(name);
                }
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
        let next = following(&text[found.get(0).unwrap().end()..]);
        if !comparison(next) {
            trace.hit(&found[1], &found[1], Source::Markup);
            names.insert(found[1].to_owned());
        }
    }
    let assigned = pattern!(
        r#"(?i)(?:\bdataset\s*(?:\??\.\s*fui|(?:\?\.\s*)?\[\s*['"`]fui['"`]\s*\])\s*(?:\|\||\?\?|&&)?=|attr(?:ibute)?(?:NS)?\s*(?:\?\.\s*)?\(\s*(?:null\s*,\s*)?\{?\s*['"`]data-fui['"`]\s*,|['"`]data-fui['"`](?:\s*(?::|=>)|\]:|\s*\]\s*(?:\|\||\?\?|&&)?=)|\bdata_fui\s*(?::|=>|=))\s*"#
    );
    for found in assigned.find_iter(text) {
        expression(names, found.start(), value(text, found.end()), trace);
    }
    let (places, named) = hashes(text);
    for (at, start) in places {
        expression(names, at, value(text, start), trace);
    }
    triggers(text, named, names, trace);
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
fn triggers(text: &str, named: Vec<&str>, names: &mut BTreeSet<String>, trace: &mut impl Record) {
    let mut add = |name: &str| {
        let lower = name.to_ascii_lowercase();
        if let Some(component) = [
            "busy", "copy", "tips", "toast", "command", "dialog", "viewer",
        ]
        .into_iter()
        .find(|kind| lower.starts_with(kind))
        .map(|kind| if kind == "viewer" { "gallery" } else { kind })
        {
            trace.named(name, component, Source::Trigger, name);
            names.insert(component.into());
        }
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
    named.into_iter().for_each(add);
}

fn include(
    names: &mut BTreeSet<String>,
    aliases: &Value,
    name: &str,
    at: &str,
    trace: &mut impl Record,
) {
    if !name.starts_with(|c: char| c.is_ascii_uppercase())
        || matches!(name, "Words" | "Description")
    {
        return;
    }
    let mut add = |item: &str| {
        trace.named(at, item, Source::React, name);
        names.insert(item.to_owned());
    };
    match name {
        "ToastTrigger" => ["toast", "button"].into_iter().for_each(add),
        "MoreFilters" => ["filter-bar", "popover"].into_iter().for_each(add),
        "ColumnManager" => COLUMNS.into_iter().for_each(add),
        // Its page size is a menu. In HTML the menu is there to be found.
        "Pagination" => ["pagination", "select-menu"].into_iter().for_each(add),
        _ => {
            if let Some(component) = aliases.get(name).and_then(Value::as_str) {
                add(component);
                return;
            }
            let mut slug = String::new();
            for c in name.chars() {
                if c.is_ascii_uppercase() && !slug.is_empty() {
                    slug.push('-');
                }
                slug.push(c.to_ascii_lowercase());
            }
            trace.named(at, &slug, Source::React, name);
            names.insert(slug);
        }
    }
}

/// Inspect the original export, never a local alias. With ...rest there can be others.
fn bindings(
    names: &mut BTreeSet<String>,
    aliases: &Value,
    list: &str,
    trace: &mut impl Record,
) -> bool {
    let comments = pattern!(r"(?s)/\*.*?\*/|//[^\n]*");
    let raw = &list[1..list.len() - 1];
    let list = comments.replace_all(raw, |m: &regex::Captures| " ".repeat(m[0].len()));
    let mut offset = 0;
    let mut all = true;
    for item in list.split(',') {
        // Use the original export in `Button as B` or `Button: B`. Ignore `type ButtonProps`.
        let name = item
            .trim()
            .split(|c: char| c.is_whitespace() || c == ':' || c == '=')
            .next()
            .unwrap();
        let start = offset + item.len() - item.trim_start().len();
        include(names, aliases, name, &raw[start..], trace);
        offset += item.len() + 1;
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
#[derive(Clone, Copy, Default, PartialEq, Eq, PartialOrd, Ord)]
pub struct Hints {
    image: bool,
    dismiss: bool,
    fieldset: bool,
    progress: bool,
    meter: bool,
}

impl Hints {
    fn read(text: &str, behaviors: &BTreeSet<String>, trace: &mut impl Record) -> Self {
        // Dynamic children, element factories and property assignments can
        // assemble an element without spelling out its complete markup.
        let code = pattern!(
            r#"(?i)<\?|<%|\{\{|\{[%$]|\$\{|\{[\w.]+\}|\bdataset\b|\bsetAttribute\b|['"]data-fui['"]\s*[:=]|\bfui\s*:"#
        );
        let dynamic = !behaviors.is_empty() && code.is_match(text);
        trace.start(text);
        let mut needed = |name: &str, pattern: &Regex| {
            if dynamic && behaviors.contains(name) {
                trace.matches(text, code, name, Source::Hint);
                true
            } else if pattern.is_match(text) {
                trace.matches(text, pattern, name, Source::Hint);
                true
            } else {
                false
            }
        };
        Self {
            // <img>, <NuxtImg>, img(…) in Pug, %img in Haml or a line of Slim. Not a CSS rule.
            image: needed(
                "avatar",
                pattern!(
                    r#"(?im)<[\w.-]*im(?:g|age)\b|\bnew\s+Image\b|(?:\(|,)\s*['"`]img['"`]|%img\b|\bimg\(|^\s*img\b[^{\n]*$"#
                ),
            ),
            fieldset: needed(
                "rating",
                pattern!(
                    r#"(?im)<fieldset\b|(?:\(|,)\s*['"`]fieldset['"`]|%fieldset\b|\bfieldset\(|^\s*fieldset\b[^{\n]*$"#
                ),
            ),
            dismiss: needed("callout", option!("part", "dismiss")),
            progress: needed("progress", option!("layout", "ring")),
            meter: needed("meter", option!("variant", "ring|upright")),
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
    props: Option<Box<ReactProps>>,
}

impl Template {
    pub fn parse(text: &str, file: &Path, aliases: &Value) -> Self {
        Self::record(text, file, aliases, &mut ())
    }

    pub fn record(text: &str, file: &Path, aliases: &Value, trace: &mut impl Record) -> Self {
        let mut styles = BTreeSet::new();
        let (behaviors, unnamed, props) = detect(text, file, &mut styles, aliases, trace);
        let hints = Hints::read(text, &behaviors, trace);
        Self {
            styles,
            behaviors,
            hints,
            unnamed,
            props,
        }
    }
}

const COLUMNS: [&str; 7] = [
    "switch",
    "item",
    "item-list",
    "cluster",
    "button",
    "popover",
    "icon",
];

/// Add this template's styles to the build. Return only the markup that needs a
/// browser script, because React components attach their own behaviors, and the
/// lines with names a static scanner cannot infer.
fn detect(
    text: &str,
    file: &Path,
    names: &mut BTreeSet<String>,
    aliases: &Value,
    trace: &mut impl Record,
) -> (BTreeSet<String>, Vec<usize>, Option<Box<ReactProps>>) {
    // Quotes can be written for another language: \" and \\\" in a string, \u0022 or &quot;.
    let text = pattern!(r#"\\+(["'])"#).replace_all(text, "$1");
    let text = pattern!(r"(?i)\\u002[27]|&(?:quot|apos|#0*3[49]|#x2[27]);").replace_all(&text, "'");
    let mut behaviors = BTreeSet::new();
    trace.start(&text);
    let mut unknown = markup(&text, &mut behaviors, file, trace);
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
    let native = pattern!(r"(?i)<progress\b");
    if native.is_match(&text) {
        trace.matches(&text, native, "progress", Source::Native);
        behaviors.insert("progress".into());
    }
    let mut dynamic = Vec::new();
    if text.contains("formafui/react") {
        unknown.extend(imports(&text, names, aliases, &mut dynamic, trace));
    }
    // These scripts create their own markup, even when imported apart from a component.
    let mut helper = |pattern: &Regex, components: &[&str]| {
        for name in components {
            trace.matches(&text, pattern, name, Source::Helper);
            names.insert((*name).into());
        }
    };
    let toast = pattern!(r"[{,.]\s*(?:notify|toastBehaviors)\b");
    let hints = pattern!(r"[{,.]\s*(?:copyText|copyBehaviors|tipsBehaviors)\b");
    let notify = toast.is_match(&text);
    let tips = hints.is_match(&text);
    if (notify || tips)
        && pattern!(r#"["'`](?:[^"'`\n]*/)?forma(?:fui)?(?:[@./-][^"'`\n]*)?["'`]"#).is_match(&text)
    {
        if notify {
            helper(toast, &["toast"]);
        }
        if tips {
            helper(hints, &["tooltip"]);
        }
    }
    // A project may have its own createColumns and also use Forma. Check
    // the dedicated entry point before including the controls it renders.
    if text.contains("notifyUndo")
        && pattern!(
            r#"["'`](?:[^"'`\n]*/)?(?:formafui/undo|(?:forma|packages/core)/src/undo\.js)["'`]"#
        )
        .is_match(&text)
    {
        let undo = pattern!(r"[{,.]\s*notifyUndo\b");
        if undo.is_match(&text) {
            helper(undo, &["toast"]);
        }
    }
    if (text.contains("createColumns") || text.contains("columnPanel"))
        && pattern!(
            r#"["'`](?:[^"'`\n]*/)?(?:formafui/columns|(?:forma|packages/core)/src/columns\.js)["'`]"#
        )
        .is_match(&text)
    {
        let columns = pattern!(r"[{,.]\s*(?:createColumns|columnPanel)\b");
        if columns.is_match(&text) {
            helper(columns, &COLUMNS);
        }
    }
    (
        behaviors,
        lines_at(&text, unknown),
        ReactProps::read(&text, names, dynamic, trace),
    )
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

/// The end of each list of names that is open at a place.
struct Lists<'a> {
    text: &'a str,
    comments: Finder<'a>,
    lines: Finder<'a>,
    ends: Follower,
}

impl<'a> Lists<'a> {
    fn new(text: &'a str) -> Self {
        Self {
            text,
            comments: Finder::new(text, pattern!(r"\*/")),
            lines: Finder::new(text, pattern!(r"\n")),
            ends: Follower::default(),
        }
    }

    fn end(&mut self, at: usize) -> Option<usize> {
        let Self {
            text,
            comments,
            lines,
            ends,
        } = self;
        ends.end(at, |place| {
            let Some(length) = text[place..].find(['{', '}', '/']) else {
                return Step::End(None);
            };
            let after = place + length + 1;
            let close = match (&text[after - 1..after], text.as_bytes().get(after)) {
                ("{", _) => None,
                ("}", _) => return Step::End(Some(after)),
                (_, Some(b'*')) => comments.next(after + 1),
                (_, Some(b'/')) => lines.next(after + 1),
                _ => return Step::To(after),
            };
            close.map_or(Step::End(None), |close| Step::To(close.end()))
        })
    }
}

/// The variables of a text that hold all components, and whether what is read from each says
/// which ones: UI.Button, UI['Button'] or { Button } = UI. There can be others when it goes
/// somewhere else as a whole, such as { ...UI }, show(UI) or UI[name].
fn members<'a>(
    names: &mut BTreeSet<String>,
    aliases: &Value,
    variables: &HashSet<&str>,
    text: &'a str,
    trace: &mut impl Record,
) -> HashMap<&'a str, bool> {
    let mut read = HashSet::new();
    let mut whole = HashSet::new();
    let mut done = HashSet::new();
    if variables.is_empty() {
        return HashMap::new();
    }
    let mut lists = Lists::new(text);
    let mut at = 0;
    while let Some(open) = text[at..].find('{') {
        let start = at + open;
        at = start + 1;
        let Some(end) = lists.end(at) else {
            continue;
        };
        let given = pattern!(r"^\s*=\s*([\w$\p{L}]+)").captures(&text[end..]);
        if let Some(name) = given.and_then(|given| given.get(1)) {
            at = end + name.end();
            if variables.contains(name.as_str()) {
                read.insert(name.as_str());
                done.insert(end + name.start());
                if !bindings(names, aliases, &text[start..end], trace) {
                    whole.insert(name.as_str());
                }
            }
        }
    }
    for found in pattern!(r"[\w$\p{L}]+").find_iter(text) {
        let name = found.as_str();
        if !variables.contains(name) || done.contains(&found.start()) {
            continue;
        }
        let (before, after) = (text[..found.start()].trim_end(), &text[found.end()..]);
        let access = pattern!(r#"^\s*(?:\??\.\s*|(?:\?\.\s*)?\[\s*["'`])([\w$\p{L}]+)"#);
        if let Some(member) = access.captures(after) {
            include(names, aliases, &member[1], &member[1], trace);
            read.insert(name);
        }
        let passed = ["...", "=", "(", ",", ":", "?", "[", "{", ">", "return"]
            .iter()
            .any(|token| before.ends_with(token));
        if passed && pattern!(r"^\s*(?:[,;)}\]\n]|$)").is_match(after)
            || pattern!(r#"^\s*(?:\?\.\s*)?\[\s*[^\s"'`]"#).is_match(after)
        {
            whole.insert(name);
        }
    }
    let known = |name| (name, !whole.contains(name));
    read.into_iter().map(known).collect()
}

/// import { Button, Tabs as T } from 'formafui/react' and import * as UI: the place of each,
/// with its list or variable.
fn statements(text: &str) -> Vec<(usize, Option<&str>)> {
    let head = pattern!(concat!(
        r"\b(?:import|export)(?:\s+[\w$\p{L}]+\s*,)?\s*(?:\{|\*(?:\s*as\s+([\w$\p{L}]+))?\s*from\s*",
        react!(),
        ")"
    ));
    let origin = pattern!(concat!(r"^\s*from\s*", react!()));
    let mut lists = Lists::new(text);
    let mut result = Vec::new();
    let mut at = 0;
    while let Some(found) = head.captures_at(text, at) {
        let all = found.get(0).unwrap();
        at = all.end();
        if all.as_str().ends_with('{') {
            if let Some(end) = lists.end(at)
                && let Some(origin) = origin.find(&text[end..])
            {
                result.push((all.start(), Some(&text[at - 1..end])));
                at = end + origin.end();
            }
        } else {
            result.push((all.start(), found.get(1).map(|name| name.as_str())));
        }
    }
    result
}

// Keep just the named links between scanned files, never the source of a template.
#[derive(Default)]
struct ReactProps {
    exports: Links,
    stars: Vec<String>,
    uses: HashSet<(String, String, &'static str, usize)>,
}

type Links = HashMap<String, (String, String)>;

fn bind(target: &mut Links, source: &str, binding: &str, member: &str) {
    if !binding.starts_with('{') {
        target.insert(binding.to_owned(), (source.to_owned(), member.to_owned()));
        return;
    }
    let items = pattern!(r"(?s)/\*.*?\*/|//[^\n]*").replace_all(&binding[1..binding.len() - 1], "");
    for item in items.split(',') {
        let item = item.split_once('=').map_or(item, |(key, _)| key);
        let mut words = item
            .split(|c: char| c.is_whitespace() || c == ':')
            .filter(|part| !part.is_empty() && *part != "as");
        let Some(original) = words.next() else {
            continue;
        };
        if original != "type" {
            let alias = words.next().unwrap_or(original);
            target.insert(alias.to_owned(), (source.to_owned(), original.to_owned()));
        }
    }
}

impl ReactProps {
    fn read(
        text: &str,
        names: &mut BTreeSet<String>,
        dynamic: Vec<(&str, &str)>,
        trace: &mut impl Record,
    ) -> Option<Box<Self>> {
        let props = pattern!(r"\b(?:copy(?:From)?|tips)\b").is_match(text);
        if !props && !text.contains("export") {
            return None;
        }
        let mut result = Self::default();
        let mut locals = Links::new();
        for (binding, member) in dynamic {
            bind(&mut locals, "formafui/react", binding, member);
        }
        for item in pattern!(r#"\bimport\s+([\w$\p{L}]+)\s+from\s*["'`]([^"'`\n]+)["'`]"#)
            .captures_iter(text)
        {
            bind(&mut locals, &item[2], &item[1], "default");
        }
        for item in
            pattern!(r#"\bexport\s*\*\s*from\s*["'`](\.[^"'`\n]*)["'`]"#).captures_iter(text)
        {
            result.stars.push(item[1].to_owned());
        }
        let head = pattern!(
            r"\b(import|export)(?:\s+([\w$\p{L}]+)\s*,)?\s*(?:\{|\*\s*as\s+([\w$\p{L}]+))"
        );
        let from = pattern!(r#"^\s*from\s*["'`]([^"'`\n]+)["'`]"#);
        let mut lists = Lists::new(text);
        for found in head.captures_iter(text) {
            let start = found.get(0).unwrap().end();
            let (binding, end) = if let Some(alias) = found.get(3) {
                (alias.as_str(), start)
            } else if let Some(end) = lists.end(start) {
                (&text[start - 1..end], end)
            } else {
                continue;
            };
            let source = from
                .captures(&text[end..])
                .and_then(|item| item.get(1))
                .map_or("", |name| name.as_str());
            if &found[1] == "export" {
                bind(&mut result.exports, source, binding, "*");
            } else if !source.is_empty() {
                if let Some(default) = found.get(2) {
                    bind(&mut locals, source, default.as_str(), "default");
                }
                bind(&mut locals, source, binding, "*");
            }
        }

        // Follow simple aliases, destructuring and React.memo in declaration order.
        let alias = pattern!(
            r#"(?:\b(?:const|let|var)\s+|,\s*)(\{[^{}]*\}|[\w$\p{L}]+)\s*(?::[^;=,\n]*)?=\s*(?:(?:React\.)?memo\s*\(\s*)?([\w$\p{L}]+)(?:\s*\??\.\s*([\w$\p{L}]+)|\s*\[\s*["'`]([\w$\p{L}]+)["'`]\s*\])?"#
        );
        for item in alias.captures_iter(text) {
            let Some((source, original)) = locals.get(&item[2]).cloned() else {
                continue;
            };
            if !pattern!(r"^[^\S\n]*(?:$|[;,\n})]|as\b|satisfies\b|/[*/])")
                .is_match(&text[item.get(0).unwrap().end()..])
            {
                continue;
            }
            let member = item.get(3).or(item.get(4));
            if original == "*" || (member.is_none() && !item[1].starts_with('{')) {
                bind(
                    &mut locals,
                    &source,
                    &item[1],
                    member.map_or(&original, |m| m.as_str()),
                );
            }
        }
        result.exports.retain(|_, link| {
            if link.0.is_empty() {
                let Some(import) = locals.get(&link.1) else {
                    return false;
                };
                *link = import.clone();
            }
            true
        });
        // Only a prop on the imported opening tag counts, not a local component's "copy".
        if props && !locals.is_empty() {
            // A factory or spread can provide tips without a literal JSX attribute.
            if names.contains("cluster")
                && let Some(tips) = pattern!(r"\btips\s*:|[,{]\s*tips\s*[,}]").find(text)
                && pattern!(r"\bcreateElement\s*\(|\{\s*\.\.\.").is_match(text)
            {
                trace.hit(tips.as_str(), "tooltip", Source::Prop);
                names.insert("tooltip".into());
            }
            let wrapped: HashSet<_> = pattern!(
                r"\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:\{|(?:React\.)?(?:lazy|dynamic)\s*\()"
            )
            .captures_iter(text)
            .map(|item| item.get(1).unwrap().as_str())
            .collect();
            let token = pattern!(
                r#""[^"\n]*"|\w'|'[^'\n]*'|<([\w$.\p{L}]+)|[{}<>]|\s(tips\b|copy(?:From)?\s*=)"#
            );
            let mut tags = Vec::new();
            let mut tag = None;
            for part in token.captures_iter(text) {
                match &part[0] {
                    "{" => tags.push(tag.take()),
                    "}" => tag = tags.pop().flatten(),
                    mark if mark.starts_with('<') || mark == ">" => tag = part.get(1),
                    _ => {
                        let (Some(tag), Some(prop)) = (tag, part.get(2)) else {
                            continue;
                        };
                        let (owner, style) = if prop.as_str() == "tips" {
                            ("Cluster", "cluster")
                        } else {
                            ("Button", "button")
                        };
                        let mut parts = tag.as_str().split('.');
                        let local = parts.next().unwrap();
                        let member = parts.next();
                        let Some((source, original)) = locals.get(local) else {
                            // Be conservative for same-file wrappers whose implementation is dynamic.
                            if wrapped.contains(local)
                                && member.is_none_or(|key| {
                                    locals.get(key).is_some_and(|link| link.1 == owner)
                                })
                                && names.contains(style)
                            {
                                trace.hit(prop.as_str(), "tooltip", Source::Prop);
                                names.insert("tooltip".into());
                            }
                            continue;
                        };
                        let name = if original == "*" {
                            let Some(member) = member else { continue };
                            member
                        } else {
                            original
                        };
                        if source == "formafui/react" || source.starts_with("formafui/react/") {
                            if name == owner {
                                trace.hit(prop.as_str(), "tooltip", Source::Prop);
                                names.insert("tooltip".into());
                            }
                        } else if source.starts_with('.') {
                            result.uses.insert((
                                source.clone(),
                                name.to_owned(),
                                owner,
                                trace.line(prop.as_str()),
                            ));
                        }
                    }
                }
            }
        }
        (!result.exports.is_empty() || !result.uses.is_empty() || !result.stars.is_empty())
            .then(|| Box::new(result))
    }
}

/// Match relative imports to this build's inputs only, including ./ui.js written for ./ui.ts.
pub fn react_styles(
    templates: &BTreeMap<PathBuf, Template>,
    names: &mut BTreeSet<String>,
    mut why: Option<&mut Why>,
) {
    if (names.contains("tooltip") && why.is_none())
        || !(names.contains("button") || names.contains("cluster"))
    {
        return;
    }
    let base = |path: &Path| {
        if path
            .extension()
            .and_then(|kind| kind.to_str())
            .is_some_and(|kind| {
                matches!(
                    kind,
                    "ts" | "tsx" | "js" | "jsx" | "mts" | "cts" | "mjs" | "cjs"
                )
            })
        {
            path.with_extension("")
        } else {
            path.to_owned()
        }
    };
    let modules = templates
        .iter()
        .filter_map(|(path, template)| Some((path, template.props.as_ref()?)));
    let mut files = HashMap::new();
    for (path, _) in modules.clone() {
        files
            .entry(base(path))
            .and_modify(|entry| *entry = None)
            .or_insert(Some(path));
    }
    for (file, module) in modules {
        for (source, name, owner, line) in &module.uses {
            let mut pending = vec![(file, source, name)];
            let mut seen = HashSet::new();
            while let Some((path, source, name)) = pending.pop() {
                if name == owner
                    && (source == "formafui/react" || source.starts_with("formafui/react/"))
                {
                    names.insert("tooltip".into());
                    if let Some(why) = &mut why {
                        why.note(file, *line, "tooltip", Source::Prop);
                        break;
                    }
                    return;
                }
                if !source.starts_with('.') {
                    continue;
                }
                let mut target = path.parent().unwrap_or(Path::new("")).to_owned();
                for part in Path::new(source).components() {
                    match part {
                        Component::CurDir => {}
                        Component::ParentDir => {
                            target.pop();
                        }
                        part => target.push(part),
                    }
                }
                let base = base(&target);
                let Some(next) = templates
                    .get_key_value(&target)
                    .map(|(path, _)| path)
                    .or_else(|| {
                        files
                            .get(&base)
                            .or_else(|| files.get(&base.join("index")))
                            .copied()
                            .flatten()
                    })
                else {
                    continue;
                };
                if !seen.insert(next) {
                    continue;
                }
                let Some(module) = templates[next].props.as_ref() else {
                    continue;
                };
                if let Some((from, original)) = module.exports.get(name) {
                    pending.push((next, from, original));
                } else if name != "default" {
                    pending.extend(module.stars.iter().map(|star| (next, star, name)));
                }
            }
        }
    }
}

/// The icons that a stylesheet draws itself, with a rule for [data-icon="rocket"].
pub fn icons(css: &str) -> impl Iterator<Item = String> {
    pattern!(r#"\[\s*data-icon\s*=\s*["']?([\w-]+)["']?\s*\]"#)
        .captures_iter(css)
        .map(|found| found[1].to_owned())
}

/// Add what is imported from Forma, and return the places that do not say which
/// components.
fn imports<'a>(
    text: &'a str,
    names: &mut BTreeSet<String>,
    aliases: &Value,
    dynamic: &mut Vec<(&'a str, &'a str)>,
    trace: &mut impl Record,
) -> Vec<usize> {
    // Each place, with the list of names or the variable that it gives.
    let mut places = statements(text);
    let mut unknown = Vec::new();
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
    let called = pattern!(concat!("^", react!(), r"\s*,?\s*\)"));
    let mut comments = Finder::new(text, pattern!(r"\*/\s*"));
    let mut arguments = Follower::default();
    let mut at = 0;
    while let Some(found) = pattern!(r"\b(import|require)\s*\(\s*").captures_at(text, at) {
        let place = found.get(0).unwrap();
        at = place.end();
        let argument = arguments.end(at, |place| {
            let comment = text[place..].starts_with("/*");
            match comment.then(|| comments.next(place + 2)).flatten() {
                Some(close) => Step::To(close.end()),
                None => Step::End(Some(place)),
            }
        });
        let argument = argument.unwrap();
        let Some(called) = called.find(&text[argument..]) else {
            continue;
        };
        let end = argument + called.end();
        at = end;
        let mut from = place.start().saturating_sub(1000);
        while !text.is_char_boundary(from) {
            from += 1;
        }
        let before = &text[from..place.start()];
        let rest = ahead(text, end, 1000);
        // typeof import('formafui/react') and import('formafui/react').ButtonProps are types.
        if before.trim_end().ends_with("typeof")
            || &found[1] == "import" && pattern!(r"^\s*\.\s*[A-Z]").is_match(rest)
        {
            continue;
        }
        let variable = || {
            target
                .captures(before)
                .and_then(|all| all.get(1).or(all.get(2)))
                .map(|given| given.as_str())
        };
        if let Some(callback) = then.captures(rest) {
            // lazy(() => import('formafui/react').then((m) => ({ default: m.DatePicker })))
            let given = callback.get(1).unwrap().as_str();
            dynamic.push((given, "*"));
            let known = if given.starts_with('{') {
                bindings(names, aliases, given, trace)
            } else {
                let code = operand(text, end + callback[0].len(), false);
                members(names, aliases, &HashSet::from([given]), code, trace).get(given)
                    == Some(&true)
            };
            if !known {
                unknown.push(place.start());
            }
        } else if let Some(member) =
            pattern!(r#"^[\s)]*(?:\??\.\s*|\[\s*["'`])([A-Z](?-u:\w)*)"#).captures(rest)
        {
            // (await import('formafui/react')).DatePicker
            include(names, aliases, &member[1], &member[1], trace);
            if let Some(binding) = variable() {
                dynamic.push((binding, member.get(1).unwrap().as_str()));
            }
        } else {
            let given = variable();
            if let Some(binding) = given {
                dynamic.push((binding, "*"));
            }
            places.push((place.start(), given));
        }
    }

    let variables = places
        .iter()
        .filter_map(|(_, given)| given.filter(|given| !given.starts_with('{')))
        .collect();
    let known = members(names, aliases, &variables, text, trace);
    for (place, given) in places {
        let spelled = given.is_some_and(|given| {
            if given.starts_with('{') {
                bindings(names, aliases, given, trace)
            } else {
                known.get(given) == Some(&true)
            }
        });
        if !spelled {
            unknown.push(place);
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
        detect(text, Path::new(""), &mut names, &aliases, &mut ());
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
        for case in cases["propCases"].as_array().unwrap() {
            let mut templates = BTreeMap::new();
            let mut names = BTreeSet::new();
            for (file, text) in case[0].as_object().unwrap() {
                let path = PathBuf::from(file);
                let found = Template::parse(text.as_str().unwrap(), &path, &cases["aliases"]);
                names.extend(found.styles.iter().cloned());
                assert!(found.behaviors.is_empty());
                templates.insert(path, found);
            }
            react_styles(&templates, &mut names, None);
            assert_eq!(names.contains("tooltip"), case[1], "{case}");
        }
    }

    fn scripts(text: &str, styles: &mut BTreeSet<String>) -> BTreeSet<String> {
        let mut js = detect(text, Path::new(""), styles, &json!({}), &mut ()).0;
        Hints::read(text, &js, &mut ()).apply(&mut js, &BTreeSet::new());
        js
    }

    #[test]
    fn optional_behaviors_over_multiple_files() {
        let text = r#"<span data-fui="avatar">AF</span>
          <aside data-fui="callout">Notice</aside><span data-fui="rating" role="img"></span>
          <div data-fui="meter"></div><progress data-fui="progress">"#;
        let mut styles = BTreeSet::new();
        assert!(scripts(text, &mut styles).is_empty());
        let mut js = detect(text, Path::new(""), &mut styles, &json!({}), &mut ()).0;
        let mut hints = Hints::read(text, &js, &mut ());
        assert_eq!(js, styles);
        hints.merge(&Hints::read(
            r#"<img alt="Photo"><button data-part="dismiss">"#,
            &BTreeSet::new(),
            &mut (),
        ));
        hints.merge(&Hints::read(
            r#"data-layout="ring""#,
            &BTreeSet::new(),
            &mut (),
        ));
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
