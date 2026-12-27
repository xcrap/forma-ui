//! Follows a name through the imports and exports of a project, such as a file of its own that
//! passes our components on. No program is run: what is not clear leads nowhere.
use crate::sources;
use regex::Regex;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::path::{Component, Path, PathBuf};
use std::rc::Rc;
use std::sync::LazyLock;
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};

macro_rules! pattern {
    ($expression:expr) => {{
        static RE: LazyLock<Regex> = LazyLock::new(|| Regex::new($expression).unwrap());
        &*RE
    }};
}

/// What a name stands for.
#[derive(Clone, PartialEq)]
pub enum Meaning {
    /// An export of Forma UI. All of them together are *.
    Library(String),
    /// All that a file exports.
    All(PathBuf),
    /// The expression at this place of a file.
    Value(PathBuf, usize),
    /// Something else of the project, such as a function.
    Other,
}

enum What {
    /// The file or package that an import names, and the export. All of them are *.
    Import(String, String),
    Value(usize),
    Other,
}

/// A name, and where in the file it has this meaning.
struct Binding {
    from: usize,
    to: usize,
    what: What,
}

enum Export {
    Local(String),
    From(String, String),
    Value(usize),
}

pub struct Module {
    pub path: PathBuf,
    /// The file with spaces for its comments, so that every place stays the same.
    pub text: String,
    /// The same without what is in strings.
    code: String,
    /// Where each bracket closes.
    closes: HashMap<usize, usize>,
    names: HashMap<String, Vec<Binding>>,
    exports: HashMap<String, Export>,
    /// The files of "export * from".
    stars: Vec<String>,
    breaks: Vec<usize>,
    /// How much of the file can still be read again. Only a damaged file needs more.
    left: AtomicUsize,
}

fn space(code: &mut [u8], from: usize, to: usize) {
    for byte in &mut code[from..to] {
        if *byte != b'\n' {
            *byte = b' ';
        }
    }
}

fn is_word(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'$' || byte >= 0x80
}

/// The word that starts here.
fn word(code: &str, at: usize) -> &str {
    let rest = &code[at..];
    let end = rest.bytes().position(|byte| !is_word(byte));
    &rest[..end.unwrap_or(rest.len())]
}

fn skip(code: &str, at: usize) -> usize {
    code.len() - code[at..].trim_start().len()
}

impl Module {
    pub fn read(path: PathBuf, text: &str) -> Self {
        let mut module = Self {
            path,
            text: String::new(),
            code: String::new(),
            closes: HashMap::new(),
            names: HashMap::new(),
            exports: HashMap::new(),
            stars: Vec::new(),
            breaks: text.match_indices('\n').map(|(at, _)| at).collect(),
            left: AtomicUsize::new(text.len().saturating_mul(8)),
        };
        module.divide(text);
        module.declarations();
        module
    }

    /// Finds the comments, the strings and the pairs of brackets.
    fn divide(&mut self, source: &str) {
        let bytes = source.as_bytes();
        let mut text = bytes.to_vec();
        let mut code = bytes.to_vec();
        let mut open: Vec<(u8, usize)> = Vec::new();
        // How many of each bracket are open.
        let mut counts = [0; 256];
        // Up to where there is no other " or ' in the line, and no end of a comment.
        let mut none = [0; 256];
        let mut before = b';';
        let mut at = 0;
        while at < bytes.len() {
            let byte = bytes[at];
            let next = bytes.get(at + 1).copied().unwrap_or(b'\n');
            if open.last().is_some_and(|(kind, _)| *kind == b'`') {
                // In a template string only ${ … } is code.
                match (byte, next) {
                    (b'`', _) => {
                        open.pop();
                        before = byte;
                    }
                    (b'$', b'{') => {
                        open.push((b'{', at + 1));
                        counts[usize::from(b'{')] += 1;
                        space(&mut code, at, at + 1);
                        before = b'{';
                        at += 1;
                    }
                    (b'\\', _) => {
                        let end = bytes.len().min(at + 2);
                        space(&mut code, at, end);
                        at += 1;
                    }
                    _ => space(&mut code, at, at + 1),
                }
                at += 1;
                continue;
            }
            match byte {
                b'/' if next == b'*' && none[usize::from(b'*')] == 0 => {
                    if let Some(length) = source[at + 2..].find("*/") {
                        let end = at + length + 4;
                        space(&mut code, at, end);
                        space(&mut text, at, end);
                        at = end;
                        continue;
                    }
                    none[usize::from(b'*')] = bytes.len();
                }
                // An address in the text of a page has them, too.
                b'/' if next == b'/' && !source[..at].ends_with(':') => {
                    let length = source[at..].find('\n').unwrap_or(bytes.len() - at);
                    space(&mut code, at, at + length);
                    space(&mut text, at, at + length);
                    at += length;
                    continue;
                }
                // A string, or a regular expression where a value can start.
                b'"' | b'\'' | b'/'
                    if at >= none[usize::from(byte)]
                        && (byte != b'/' || next != b'>' && b"(,=:[!&|?{;".contains(&before)) =>
                {
                    let mut end = at + 1;
                    let mut set = false;
                    while let Some(&other) = bytes.get(end) {
                        match other {
                            b'\n' => break,
                            b'\\' => end += 1,
                            b'[' if byte == b'/' => set = true,
                            b']' => set = false,
                            _ if other == byte && !set => break,
                            _ => {}
                        }
                        end += 1;
                    }
                    if bytes.get(end) == Some(&byte) {
                        space(&mut code, at + 1, end);
                        before = byte;
                        at = end + 1;
                        continue;
                    }
                    // An apostrophe in the text of a page.
                    none[usize::from(byte)] = end;
                }
                b'`' => open.push((byte, at)),
                b'(' | b'[' | b'{' => {
                    open.push((byte, at));
                    counts[usize::from(byte)] += 1;
                }
                b')' | b']' | b'}' => {
                    let kind = match byte {
                        b')' => b'(',
                        b']' => b'[',
                        _ => b'{',
                    };
                    // One that nothing opened is text.
                    while counts[usize::from(kind)] > 0 {
                        let Some(&(other, start)) = open.last().filter(|(kind, _)| *kind != b'`')
                        else {
                            break;
                        };
                        open.pop();
                        counts[usize::from(other)] -= 1;
                        if other == kind {
                            self.closes.insert(start, at);
                            break;
                        }
                    }
                }
                _ => {}
            }
            if !byte.is_ascii_whitespace() {
                before = byte;
            }
            at += 1;
        }
        // Only whole characters became spaces.
        let string = |bytes| String::from_utf8(bytes).unwrap_or_else(|_| source.to_owned());
        (self.text, self.code) = (string(text), string(code));
    }

    fn spend(&self, count: usize) -> bool {
        let left = self.left.load(Relaxed);
        self.left.store(left.saturating_sub(count), Relaxed);
        left > count
    }

    /// Where the expression that starts here ends. Without `lines` a new line never ends it.
    fn end(&self, mut at: usize, lines: bool) -> usize {
        let bytes = self.code.as_bytes();
        while let Some(byte) = bytes.get(at).filter(|_| self.spend(1)) {
            match byte {
                b'(' | b'[' | b'{' => at = self.closes.get(&at).copied().unwrap_or(at),
                b')' | b']' | b'}' | b',' | b';' => break,
                b'\n' if lines => {
                    let rest = self.code[at..].trim_start();
                    let goes_on = |c: char| "?:.&|+=".contains(c);
                    if !self.code[..at].trim_end().ends_with(goes_on)
                        && !rest.starts_with(goes_on)
                        && !rest.starts_with([')', ']', '}', ',', ';'])
                    {
                        break;
                    }
                    at = self.code.len() - rest.len();
                    continue;
                }
                _ => {}
            }
            at += 1;
        }
        at
    }

    fn bind(&mut self, name: &str, (from, to): (usize, usize), what: What) {
        self.names
            .entry(name.to_owned())
            .or_default()
            .push(Binding { from, to, what });
    }

    /// Every word between two places, which are parameters or the variables in { a, b: c }.
    fn words(&self, from: usize, to: usize) -> Vec<String> {
        // Nobody has more than this, and one pair of brackets can be in another.
        let to = to.min(from + 2000);
        if !self.spend(to - from) {
            return Vec::new();
        }
        let mut words = Vec::new();
        let mut at = from;
        while at < to {
            let name = word(&self.code, at);
            if !name.is_empty() {
                words.push(name.to_owned());
            }
            at += name.len().max(1);
        }
        words
    }

    /// Finds what the file imports, exports and declares.
    fn declarations(&mut self) {
        let code = self.code.clone();
        let whole = (0, code.len());
        // The end of each open bracket, with the block around what is in it.
        let mut open = vec![(code.len(), whole)];
        let token = pattern!(
            r"[()\[\]{}]|\b(?:import|export|const|let|var|function|class|enum)\b|[\w$]+\s*=>"
        );
        for found in token.find_iter(&code) {
            let at = found.start();
            let &(outer, block) = open.last().unwrap();
            // A function without brackets around its body goes on to the end of the expression.
            let body = |after: usize| {
                let start = skip(&code, after);
                match self.closes.get(&start) {
                    Some(close) if code[start..].starts_with(['{', '(']) => *close,
                    _ => self.end(start, false).min(outer),
                }
            };
            match found.as_str() {
                "(" | "[" | "{" => {
                    let Some(&close) = self.closes.get(&at) else {
                        continue;
                    };
                    let inner = if found.as_str() == "{" {
                        (at, close)
                    } else {
                        block
                    };
                    open.push((close, inner));
                    if found.as_str() != "(" {
                        continue;
                    }
                    let after = pattern!(r"^\s*(:[^;{}()=]{0,200})?(?:=>|\{)");
                    let Some(after) = after.captures(&code[close + 1..]) else {
                        continue;
                    };
                    let before = code[..at].trim_end();
                    let start = before.bytes().rposition(|byte| !is_word(byte));
                    let before = &before[start.unwrap_or(0)..];
                    let statement = ["if", "for", "while", "switch", "with"].iter().any(|name| {
                        before.trim_start_matches(|c: char| !c.is_alphabetic()) == *name
                    });
                    // "a ? (b) : (c) => d" is a condition.
                    if statement || before == "?" && after.get(1).is_some() {
                        continue;
                    }
                    let mut end = close + 1 + after[0].len();
                    if after[0].ends_with('{') {
                        end -= 1;
                    }
                    let end = body(end);
                    for name in self.words(at + 1, close) {
                        self.bind(&name, (at, end), What::Other);
                    }
                }
                ")" | "]" | "}" => {
                    if outer == at && open.len() > 1 {
                        open.pop();
                    }
                }
                "import" => self.import(at),
                "export" => self.export(at),
                "const" | "let" | "var" => self.variables(at, found.end(), block),
                "function" | "class" | "enum" => {
                    let after = skip(&code, found.end());
                    let star = usize::from(code[after..].starts_with('*'));
                    let name = word(&code, skip(&code, after + star));
                    self.bind(name, block, What::Other);
                    let before = code[..at].trim_end();
                    let before = before.strip_suffix("async").unwrap_or(before);
                    if before.trim_end().ends_with("export") {
                        self.exports
                            .insert(name.to_owned(), Export::Local(name.to_owned()));
                    }
                }
                arrow => {
                    let end = body(found.end());
                    self.bind(word(arrow, 0), (at, end), What::Other);
                }
            }
        }
    }

    /// The names in { a, b as c }: what each is called there, and here.
    fn pairs(&self, from: usize, to: usize) -> Vec<(String, String)> {
        let items = self.code[from..to].split(',').filter_map(|item| {
            let mut words = item.split_whitespace().filter(|word| *word != "type");
            let name = words.next()?;
            Some((
                name.to_owned(),
                words.next_back().unwrap_or(name).to_owned(),
            ))
        });
        items.collect()
    }

    fn import(&mut self, at: usize) {
        let statement = pattern!(
            r#"^import\s+(?:type\s+)?(?:([\w$]+)\s*(?:,\s*)?)?(?:\{([^{}]*)\}\s*|\*\s*as\s+([\w$]+)\s+)?from\s*["'](\s*)["']"#
        );
        let place = |found: regex::Match| (at + found.start(), at + found.end());
        let Some(found) = statement.captures(&self.code[at..]) else {
            return;
        };
        let source = |module: &Self| {
            let (from, to) = place(found.get(4).unwrap());
            module.text[from..to].to_owned()
        };
        let mut names = Vec::new();
        if let Some(name) = found.get(1) {
            names.push(("default".to_owned(), name.as_str().to_owned()));
        }
        if let Some((from, to)) = found.get(2).map(place) {
            names.extend(self.pairs(from, to));
        }
        if let Some(name) = found.get(3) {
            names.push(("*".to_owned(), name.as_str().to_owned()));
        }
        let source = source(self);
        let whole = (0, self.code.len());
        for (name, own) in names {
            self.bind(&own, whole, What::Import(source.clone(), name));
        }
    }

    fn export(&mut self, at: usize) {
        let statement = pattern!(
            r#"^export\s*(?:type\s*)?(?:\{([^{}]*)\}|\*(?:\s*as\s+([\w$]+))?)(?:\s*from\s*["'](\s*)["'])?|^export\s+default\s+(function|class|async|abstract|interface)?"#
        );
        let Some(found) = statement.captures(&self.code[at..]) else {
            return;
        };
        let place = |found: regex::Match| (at + found.start(), at + found.end());
        let source = found.get(3).map(|found| {
            let (from, to) = place(found);
            self.text[from..to].to_owned()
        });
        let mut exports = Vec::new();
        if let Some((from, to)) = found.get(1).map(place) {
            for (name, given) in self.pairs(from, to) {
                let export = match &source {
                    Some(source) => Export::From(source.clone(), name),
                    None => Export::Local(name),
                };
                exports.push((given, export));
            }
        } else if let Some(source) = source {
            match found.get(2) {
                Some(name) => {
                    exports.push((name.as_str().into(), Export::From(source, "*".into())));
                }
                None => self.stars.push(source),
            }
        } else if found[0].contains("default") {
            exports.push(("default".into(), Export::Value(at + found[0].len())));
        }
        self.exports.extend(exports);
    }

    /// const a = 1, b: Type = 2, { c, d } = e
    fn variables(&mut self, start: usize, mut at: usize, scope: (usize, usize)) {
        let exported = self.code[..start].trim_end().ends_with("export");
        let constant = self.code[start..].starts_with("const");
        loop {
            at = skip(&self.code, at);
            let names;
            let value;
            if let Some(&close) = self.closes.get(&at) {
                names = self.words(at, close);
                value = self.value(close + 1);
                at = close + 1;
                for name in &names {
                    self.bind(name, scope, What::Other);
                }
            } else {
                let name = word(&self.code, at).to_owned();
                if name.is_empty() || name == "enum" {
                    return;
                }
                at += name.len();
                value = self.value(at);
                let what = match value {
                    // A string in another kind of variable can change later.
                    Some(value) if constant || self.code[value..].starts_with('[') => {
                        What::Value(value)
                    }
                    _ => What::Other,
                };
                self.bind(&name, scope, what);
                names = vec![name];
            }
            if exported {
                for name in names {
                    self.exports.insert(name.clone(), Export::Local(name));
                }
            }
            at = self.end(value.unwrap_or(at), true);
            if !self.code[at..].starts_with(',') {
                return;
            }
            at += 1;
        }
    }

    /// Where the value of a variable starts, after its name and type.
    fn value(&self, mut at: usize) -> Option<usize> {
        let bytes = self.code.as_bytes();
        at = skip(&self.code, at);
        let typed = matches!(bytes.get(at), Some(b':' | b'!'));
        let mut depth = 0;
        while let Some(byte) = bytes.get(at).filter(|_| self.spend(1)) {
            match byte {
                b'=' if bytes.get(at + 1) == Some(&b'>') => at += 1,
                b'=' => return Some(skip(&self.code, at + 1)),
                _ if !typed => return None,
                b'(' | b'[' | b'{' => at = *self.closes.get(&at)?,
                b'<' => depth += 1,
                b'>' => depth -= 1,
                b',' if depth > 0 => {}
                b')' | b']' | b'}' | b',' | b';' => return None,
                _ => {}
            }
            at += 1;
        }
        None
    }

    /// What this name is at this place.
    fn binding(&self, name: &str, at: usize) -> Option<&What> {
        let all = self.names.get(name)?;
        // A bundle uses the same short names thousands of times.
        if all.len() > 500 {
            return Some(&What::Other);
        }
        let near = all.iter().filter(|one| one.from <= at && at <= one.to);
        let from = near.clone().map(|one| one.from).max()?;
        let mut near = near.filter(|one| one.from == from);
        let first = near.next()?;
        Some(near.next().map_or(&first.what, |_| &What::Other))
    }

    /// Whether an expression ends here, and is not a part of a longer one.
    fn closed(&self, at: usize) -> bool {
        let rest = &self.code[at..];
        let next = rest.trim_start();
        let line = rest[..rest.len() - next.len()].contains('\n');
        next.is_empty()
            || next.starts_with([';', ',', ')', ']', '}'])
            || ["as", "satisfies"].contains(&word(next, 0))
            || line && next.starts_with(|c: char| c.is_alphabetic() || "<@_$".contains(c))
    }

    /// Where the value starts and whether it is a complete reference.
    fn expression(&self, at: usize) -> (usize, Option<&str>) {
        let named = pattern!(r"^[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*");
        let at = match self.code[at..].strip_prefix("Object.freeze(") {
            Some(rest) => skip(&self.code, self.code.len() - rest.len()),
            None => at,
        };
        let name = named
            .find(&self.code[at..])
            .filter(|name| self.closed(at + name.end()));
        (at, name.map(|name| name.as_str()))
    }

    /// A local function or parameter cannot be a library component. Keep aliases and
    /// object members for the project pass, which can follow them through other files.
    pub fn may_import(&self, name: &str, at: usize) -> bool {
        let first = name.split('.').next().unwrap().trim_end_matches('?');
        match self.binding(first, at) {
            Some(What::Import(..)) => true,
            Some(What::Value(place)) => name.contains('.') || self.expression(*place).1.is_some(),
            _ => false,
        }
    }

    /// The text in quotes that starts here.
    pub fn string(&self, at: usize) -> Option<(usize, &str)> {
        let quote = self.code[at..].chars().next()?;
        if !"\"'`".contains(quote) {
            return None;
        }
        let rest = self.code[at + 1..].trim_start_matches([' ', '\n']);
        let end = self.code.len() - rest.len();
        let whole = rest.starts_with(quote) && self.closed(end + 1);
        whole.then(|| (at + 1, &self.text[at + 1..end]))
    }

    /// The icons that a list names, and the other lists in it: { icon: 'mail' }, ...more.
    /// Of an icon that a variable names, the place of that.
    pub fn list(&self, from: usize, to: usize) -> Vec<(usize, bool)> {
        let item = pattern!(
            r#"(?:['"]?\bicon['"]?\s*:|(\.\.\.))\s*(['"`]|[A-Za-z_$])|'[^'\n]*'|"[^"\n]*""#
        );
        if !self.spend(to - from) {
            return Vec::new();
        }
        item.captures_iter(&self.text[from..to])
            .filter_map(|found| {
                let place = from + found.get(2)?.start();
                Some((place, found.get(1).is_some()))
            })
            .collect()
    }

    /// Where the expression that starts here ends, also when it goes on in the next line.
    pub fn until(&self, at: usize) -> usize {
        self.end(at, true)
    }

    pub fn line(&self, at: usize) -> usize {
        self.breaks.partition_point(|&line| line < at) + 1
    }
}

/// The names in an object, with the place of what each stands for.
struct Object {
    places: HashMap<String, usize>,
    /// Only what comes after "...other" is sure.
    from: usize,
}

enum Target {
    Library,
    File(PathBuf),
}

/// The "paths" of a tsconfig.json, and the folder that they start from.
#[derive(Clone, Default)]
struct Paths {
    base: Option<PathBuf>,
    paths: Vec<(String, Vec<String>)>,
}

#[derive(Default)]
pub struct Modules {
    files: HashMap<PathBuf, Option<Rc<Module>>>,
    objects: HashMap<(PathBuf, usize), Rc<Object>>,
    exported: HashMap<(PathBuf, String), Option<Meaning>>,
    configs: HashMap<PathBuf, Rc<Vec<Paths>>>,
    // Resolution (including misses) is shared by importers in one directory for this check.
    targets: HashMap<(PathBuf, String), Option<PathBuf>>,
    // What the question of now went through, so that a circle ends.
    seen: HashSet<(PathBuf, String)>,
    depth: usize,
}

impl Modules {
    pub fn add(&mut self, module: Module) -> Rc<Module> {
        let module = Rc::new(module);
        self.files.insert(module.path.clone(), Some(module.clone()));
        module
    }

    pub fn get(&mut self, path: &Path) -> Option<Rc<Module>> {
        if let Some(module) = self.files.get(path) {
            return module.clone();
        }
        let module = sources::text(path)
            .ok()
            .map(|text| Rc::new(Module::read(path.to_owned(), &text)));
        self.files.insert(path.to_owned(), module.clone());
        module
    }

    /// What a name such as Icon, UI.Icon or icons.next means at this place of a file.
    pub fn find(&mut self, module: &Module, name: &str, at: usize) -> Option<Meaning> {
        let mut parts = name.split('.').map(|part| part.trim_end_matches('?'));
        let first = parts.next()?;
        // One name can stand for another, and that for the first again.
        if self.depth > 30 {
            return None;
        }
        self.depth += 1;
        let mut meaning = match module.binding(first, at) {
            Some(What::Import(source, name)) => match self.target(&module.path, source) {
                Some(Target::Library) => Some(Meaning::Library(name.clone())),
                Some(Target::File(path)) if name == "*" => Some(Meaning::All(path)),
                Some(Target::File(path)) => self.export(&path, name),
                None => None,
            },
            Some(What::Value(place)) => self.follow(module, *place),
            Some(What::Other) => Some(Meaning::Other),
            None => None,
        };
        for part in parts {
            meaning = match meaning {
                Some(Meaning::Library(all)) if all == "*" => Some(Meaning::Library(part.into())),
                Some(Meaning::All(path)) => self.export(&path, part),
                Some(Meaning::Value(path, place)) => self.member(&path, place, part),
                _ => None,
            };
        }
        self.depth -= 1;
        meaning
    }

    /// The expression here, or what it names.
    pub fn follow(&mut self, module: &Module, at: usize) -> Option<Meaning> {
        match module.expression(at) {
            (at, Some(name)) => self.find(module, name, at),
            (at, None) => Some(Meaning::Value(module.path.clone(), at)),
        }
    }

    fn member(&mut self, path: &Path, at: usize, name: &str) -> Option<Meaning> {
        let module = self.get(path)?;
        let object = self
            .objects
            .entry((path.to_owned(), at))
            .or_insert_with(|| Rc::new(module.object(at)))
            .clone();
        let place = object.places.get(name).filter(|at| **at > object.from)?;
        self.follow(&module, *place)
    }

    /// What a file exports under this name.
    fn export(&mut self, path: &Path, name: &str) -> Option<Meaning> {
        let key = (path.to_owned(), name.to_owned());
        if let Some(meaning) = self.exported.get(&key) {
            return meaning.clone();
        }
        if !self.seen.insert(key.clone()) {
            return None;
        }
        let first = self.seen.len() == 1;
        let meaning = self.lookup(path, name);
        if first {
            self.seen.clear();
            self.exported.insert(key, meaning.clone());
        }
        meaning
    }

    fn lookup(&mut self, path: &Path, name: &str) -> Option<Meaning> {
        let module = self.get(path)?;
        match module.exports.get(name) {
            Some(Export::Local(own)) => {
                return self.find(&module, own, 0).or(Some(Meaning::Other));
            }
            Some(Export::Value(at)) => return self.follow(&module, *at).or(Some(Meaning::Other)),
            Some(Export::From(source, other)) => {
                let meaning = match self.target(path, source) {
                    Some(Target::Library) => Some(Meaning::Library(other.clone())),
                    Some(Target::File(path)) if other == "*" => Some(Meaning::All(path)),
                    Some(Target::File(path)) => self.export(&path, other),
                    None => None,
                };
                return meaning.or(Some(Meaning::Other));
            }
            None if name == "default" => return None,
            None => {}
        }
        // Two files that both have this name give nothing.
        let mut found = None;
        for source in &module.stars {
            let meaning = match self.target(path, source) {
                Some(Target::Library) => Some(Meaning::Library(name.to_owned())),
                Some(Target::File(path)) => self.export(&path, name),
                None => None,
            };
            if meaning.is_some() && found.is_some() && meaning != found {
                return Some(Meaning::Other);
            }
            found = found.or(meaning);
        }
        found
    }

    fn target(&mut self, from: &Path, source: &str) -> Option<Target> {
        if source == "formafui/react" || source.starts_with("formafui/react/") {
            return Some(Target::Library);
        }
        let folder = from.parent()?;
        let key = (folder.to_owned(), source.to_owned());
        if let Some(path) = self.targets.get(&key) {
            return path.clone().map(Target::File);
        }
        let path = self.resolve(folder, source);
        self.targets.insert(key, path.clone());
        path.map(Target::File)
    }

    fn resolve(&mut self, folder: &Path, source: &str) -> Option<PathBuf> {
        if source.starts_with("./") || source.starts_with("../") || [".", ".."].contains(&source) {
            return file(&folder.join(source));
        }
        let mut found = None;
        for config in self.config(folder).iter() {
            let path = config.find(source);
            // Two parts of a project can have an answer of their own.
            if path.is_some() && found.is_some() && path != found {
                return None;
            }
            found = found.or(path);
        }
        found
    }

    /// The nearest tsconfig.json, or the ones that it is divided into.
    fn config(&mut self, folder: &Path) -> Rc<Vec<Paths>> {
        if let Some(found) = self.configs.get(folder) {
            return found.clone();
        }
        let own = ["tsconfig.json", "jsconfig.json"]
            .iter()
            .map(|name| folder.join(name))
            .find(|path| path.is_file());
        let found = match (own, folder.parent()) {
            (Some(path), _) => {
                let mut all = vec![Paths::read(&path, 0).unwrap_or_default()];
                let parts = json(&path)["references"].as_array().cloned();
                for part in parts.unwrap_or_default() {
                    let part = folder.join(part["path"].as_str().unwrap_or("."));
                    let part = if part.is_dir() {
                        part.join("tsconfig.json")
                    } else {
                        part
                    };
                    all.extend(Paths::read(&part, 0));
                }
                Rc::new(all)
            }
            (None, Some(parent)) => self.config(parent),
            (None, None) => Rc::default(),
        };
        self.configs.insert(folder.to_owned(), found.clone());
        found
    }
}

impl Module {
    fn object(&self, at: usize) -> Object {
        let mut object = Object {
            places: HashMap::new(),
            from: 0,
        };
        let close = match self.closes.get(&at) {
            Some(close) if self.code[at..].starts_with('{') => *close,
            _ => return object,
        };
        let mut at = at + 1;
        loop {
            at = skip(&self.code, at);
            if at >= close {
                return object;
            }
            let rest = &self.code[at..];
            let end = self.end(at, false);
            let (name, after) = if rest.starts_with(['"', '\'']) {
                let length = rest[1..].find(&rest[..1]).unwrap_or(0) + 1;
                (&self.text[at + 1..at + length], at + length + 1)
            } else {
                let name = word(&self.code, at);
                (name, at + name.len())
            };
            let after = skip(&self.code, after);
            if name.is_empty() {
                // "...other" or "[name]:" can be any of them.
                object.from = at;
            } else if self.code[after..].starts_with(':') {
                let value = skip(&self.code, after + 1);
                object.places.insert(name.to_owned(), value);
            } else {
                object.places.insert(name.to_owned(), at);
            }
            at = end.max(at) + 1;
        }
    }
}

const KINDS: [&str; 8] = ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"];

/// The file that an import without its extension names.
fn file(path: &Path) -> Option<PathBuf> {
    // Without the "." and ".." in it.
    let mut plain = PathBuf::new();
    for part in path.components() {
        match part {
            Component::CurDir => {}
            Component::ParentDir => {
                plain.pop();
            }
            part => plain.push(part),
        }
    }
    let path = plain;
    let kind = path.extension().and_then(|kind| kind.to_str());
    let known = kind.is_some_and(|kind| KINDS.contains(&kind));
    // Every tool has an order of its own when there are two, such as a .ts with its .js.
    let one = |base: &Path| {
        let mut all = KINDS.iter().filter_map(|kind| {
            let mut name = base.as_os_str().to_owned();
            name.push(".");
            name.push(kind);
            Some(PathBuf::from(name)).filter(|path| path.is_file())
        });
        let first = all.next()?;
        all.next().is_none().then_some(first)
    };
    let found = if known && path.is_file() {
        Some(path)
    } else if known {
        // TypeScript writes ./icons.js for icons.ts.
        one(&path.with_extension(""))
    } else {
        one(&path).or_else(|| path.is_dir().then(|| one(&path.join("index"))).flatten())
    };
    found.and_then(|path| path.canonicalize().ok())
}

/// A settings file of TypeScript, with comments and commas at the end.
fn json(path: &Path) -> Value {
    let text = sources::text(path).unwrap_or_default();
    let note = pattern!(r#"(?s)("(?:\\.|[^"\\])*")|//[^\n]*|/\*.*?\*/"#);
    let comma = pattern!(r#"(?s)("(?:\\.|[^"\\])*")|,(\s*[}\]])"#);
    let text = note.replace_all(&text, "$1");
    let text = comma.replace_all(&text, "$1$2");
    serde_json::from_str(text.trim_start_matches('\u{feff}')).unwrap_or_default()
}

impl Paths {
    fn read(path: &Path, depth: usize) -> Option<Self> {
        if depth > 10 || !path.is_file() {
            return None;
        }
        let folder = path.parent()?;
        let config = json(path);
        let parents = match &config["extends"] {
            Value::Array(list) => list.clone(),
            one => vec![one.clone()],
        };
        let mut result = Self::default();
        for parent in parents.iter().filter_map(Value::as_str) {
            let mut parent = folder.join(parent);
            if !parent.is_file() {
                parent.as_mut_os_string().push(".json");
            }
            if let Some(parent) = Self::read(&parent, depth + 1) {
                result.base = parent.base.or(result.base);
                if !parent.paths.is_empty() {
                    result.paths = parent.paths;
                }
            }
        }
        let options = &config["compilerOptions"];
        if let Some(base) = options["baseUrl"].as_str() {
            result.base = Some(folder.join(base));
        }
        if let Some(paths) = options["paths"].as_object() {
            let base = result.base.as_deref().unwrap_or(folder);
            let whole = |path: &Value| Some(base.join(path.as_str()?).to_str()?.to_owned());
            let list = |list: &Value| {
                list.as_array()?
                    .iter()
                    .map(whole)
                    .collect::<Option<Vec<_>>>()
            };
            result.paths = paths
                .iter()
                .filter_map(|(name, places)| Some((name.clone(), list(places)?)))
                .collect();
        }
        Some(result)
    }

    fn find(&self, source: &str) -> Option<PathBuf> {
        // The longest pattern wins, such as "@/icons/*" before "@/*".
        let matched = self.paths.iter().filter_map(|(name, places)| {
            let Some((start, end)) = name.split_once('*') else {
                return (name == source).then_some((usize::MAX, "", places));
            };
            let middle = source.strip_prefix(start)?.strip_suffix(end)?;
            Some((start.len(), middle, places))
        });
        if let Some((_, middle, places)) = matched.max_by_key(|(length, ..)| *length) {
            let mut places = places.iter().map(|place| place.replace('*', middle));
            return places.find_map(|place| file(Path::new(&place)));
        }
        file(&self.base.as_ref()?.join(source))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn import_targets_are_shared_only_within_one_folder_and_check() {
        let project = tempfile::tempdir().unwrap();
        let root = project.path().canonicalize().unwrap();
        let other = root.join("other");
        fs::create_dir(&other).unwrap();
        fs::write(
            root.join("tsconfig.json"),
            r#"{"compilerOptions":{"paths":{"@ui":["./ui"]}}}"#,
        )
        .unwrap();
        let first = root.join("a.tsx");
        let second = root.join("b.tsx");
        let mut modules = Modules::default();
        assert!(modules.target(&first, "./ui").is_none());
        let ui = root.join("ui.ts");
        fs::write(&ui, "export { Icon as Glyph } from 'formafui/react';").unwrap();
        assert!(modules.target(&second, "./ui").is_none());
        let page = Module::read(first, "import { Glyph as Mark } from '@ui';");
        assert!(
            matches!(modules.find(&page, "Mark", 0), Some(Meaning::Library(name)) if name == "Icon")
        );

        let mut next = Modules::default();
        assert!(matches!(next.target(&second, "./ui"), Some(Target::File(path)) if path == ui));
        assert!(next.target(&other.join("a.tsx"), "./ui").is_none());
        fs::write(root.join("ui.js"), "").unwrap();
        assert!(matches!(next.target(&page.path, "./ui"), Some(Target::File(path)) if path == ui));
        let mut ambiguous = Modules::default();
        assert!(ambiguous.target(&second, "./ui").is_none());
        assert!(ambiguous.find(&page, "Mark", 0).is_none());
        assert!(
            matches!(ambiguous.target(&second, "./ui.ts"), Some(Target::File(path)) if path == ui)
        );
    }
}
