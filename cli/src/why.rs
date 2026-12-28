//! Record the scanner's own decisions only on request. Do not retain source text or
//! try to reconstruct a match by searching for the name in the finished bundle.
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet, VecDeque};
use std::path::{Path, PathBuf};

#[derive(Ord, PartialOrd, Eq, PartialEq, Clone, Copy)]
pub enum Source {
    Markup,
    Trigger,
    Native,
    React,
    Prop,
    Helper,
    Hint,
    Inline,
    Include,
}

impl Source {
    fn label(self) -> &'static str {
        match self {
            Self::Markup => "data-fui",
            Self::Trigger => "trigger",
            Self::Native => "native element",
            Self::React => "React import",
            Self::Prop => "React prop",
            Self::Helper => "helper",
            Self::Hint => "behavior hint",
            Self::Inline => "@source inline",
            Self::Include => "--include",
        }
    }

    fn behavior(self) -> bool {
        !matches!(self, Self::React | Self::Prop | Self::Helper)
    }
}

/// A normal build uses (), so even the calls to the recorder compile away.
pub trait Record {
    fn start(&mut self, _text: &str) {}
    fn hit(&mut self, at: &str, name: &str, source: Source) {
        self.named(at, name, source, "");
    }
    fn named(&mut self, _at: &str, _name: &str, _source: Source, _matched: &str) {}
    fn line(&self, _at: &str) -> usize {
        0
    }
    fn matches(&mut self, _text: &str, _pattern: &regex::Regex, _name: &str, _source: Source) {}
}
impl Record for () {}

#[derive(Ord, PartialOrd, Eq, PartialEq)]
pub struct Site {
    line: usize,
    source: Source,
    name: String,
    matched: String,
}

pub struct Recorder<'a> {
    why: &'a Why,
    breaks: Vec<usize>,
    sites: BTreeSet<Site>,
}

impl Record for Recorder<'_> {
    fn start(&mut self, text: &str) {
        // Matches are slices of the normalized text. Its byte offsets can differ
        // from the original (e.g. &quot;), but both have the same line breaks.
        self.breaks.clear();
        self.breaks.extend(
            text.match_indices('\n')
                .map(|(i, _)| text.as_ptr().addr() + i),
        );
    }

    fn line(&self, at: &str) -> usize {
        self.breaks.partition_point(|pos| *pos < at.as_ptr().addr()) + 1
    }

    fn matches(&mut self, text: &str, pattern: &regex::Regex, name: &str, source: Source) {
        if self.why.relevant(name, source) {
            for found in pattern.find_iter(text) {
                if matches!(source, Source::Helper) {
                    let symbol = found.as_str()[1..].trim_start();
                    self.named(symbol, name, source, symbol);
                } else {
                    self.hit(found.as_str(), name, source);
                }
            }
        }
    }
    fn named(&mut self, at: &str, name: &str, source: Source, matched: &str) {
        if self.why.relevant(name, source) {
            self.sites.insert(Site {
                line: self.line(at),
                source,
                name: name.into(),
                matched: matched.into(),
            });
        }
    }
}

impl Recorder<'_> {
    pub fn finish(self) -> BTreeSet<Site> {
        self.sites
    }
}

pub struct Why {
    target: String,
    // One shortest CSS dependency chain from each possible root to the requested component.
    paths: BTreeMap<String, Vec<String>>,
    // The same JavaScript can be registered under several component names.
    aliases: BTreeSet<String>,
    sites: BTreeMap<PathBuf, BTreeSet<Site>>,
}

impl Why {
    pub fn new(target: &str, library: &Value) -> Result<Self, String> {
        if !crate::known(library, target) {
            let names = library["components"]
                .as_array()
                .unwrap()
                .iter()
                .filter_map(Value::as_str)
                .collect();
            let suggestion = crate::check::closest(target, &names).map_or_else(
                || "Use its data-fui name.".to_string(),
                |name| format!("Did you mean '{name}'?"),
            );
            return Err(format!(
                "Unknown component '{target}' in --why. {suggestion}"
            ));
        }
        let mut paths = BTreeMap::from([(target.to_owned(), vec![target.to_owned()])]);
        let mut queue = VecDeque::from([target]);
        let dependencies = library["dependencies"].as_object().unwrap();
        while let Some(next) = queue.pop_front() {
            for (root, children) in dependencies {
                if !paths.contains_key(root)
                    && children.as_array().unwrap().iter().any(|name| name == next)
                {
                    let mut path = vec![root.clone()];
                    path.extend_from_slice(&paths[next]);
                    paths.insert(root.clone(), path);
                    queue.push_back(root);
                }
            }
        }
        let entries = &library["scripts"]["entries"];
        let aliases = entries
            .as_object()
            .unwrap()
            .iter()
            .filter(|(_, module)| **module == entries[target])
            .map(|(name, _)| name.clone())
            .collect();
        Ok(Self {
            target: target.into(),
            paths,
            aliases,
            sites: BTreeMap::new(),
        })
    }

    fn relevant(&self, name: &str, source: Source) -> bool {
        self.paths.contains_key(name)
            || source.behavior() && self.aliases.contains(name)
            || matches!(name, "copy" | "tips") && self.target == "tooltip"
            || name == "copy"
                && self.target == "button"
                && matches!(source, Source::Include | Source::Inline)
    }

    pub fn recorder(&self) -> Recorder<'_> {
        Recorder {
            why: self,
            breaks: Vec::new(),
            sites: BTreeSet::new(),
        }
    }

    pub fn add(&mut self, file: &Path, sites: BTreeSet<Site>) {
        if !sites.is_empty() {
            self.sites.entry(file.into()).or_default().extend(sites);
        }
    }

    pub fn note(&mut self, file: &Path, line: usize, name: &str, source: Source) {
        if self.relevant(name, source) {
            self.sites.entry(file.into()).or_default().insert(Site {
                line,
                source,
                name: name.to_owned(),
                matched: String::new(),
            });
        }
    }

    pub fn report(
        &self,
        names: &BTreeSet<String>,
        selected: &[&String],
        scripts: &Value,
        base: Option<&Path>,
    ) -> Value {
        let target = &self.target;
        let css = names.contains(target) && !matches!(target.as_str(), "busy" | "copy" | "tips");
        let js = selected.iter().any(|name| self.aliases.contains(*name));
        let mut reasons = Vec::new();
        for (file, sites) in &self.sites {
            let file = base
                .and_then(|base| file.strip_prefix(base).ok())
                .unwrap_or(file);
            for Site {
                line,
                name,
                source,
                matched,
            } in sites
            {
                let script =
                    source.behavior() && self.aliases.contains(name) && selected.contains(&name);
                let mut path = self
                    .paths
                    .get(name)
                    .cloned()
                    .unwrap_or_else(|| vec![name.clone()]);
                if matches!(name.as_str(), "copy" | "tips") && target == "tooltip"
                    || name == "copy"
                        && target == "button"
                        && matches!(source, Source::Include | Source::Inline)
                {
                    path.push(target.clone());
                }
                let style = css
                    && !matches!(source, Source::Native | Source::Hint)
                    && path.last() == Some(target);
                if !style && !script {
                    continue;
                }
                let mut reason =
                    json!({"source": source.label(), "via": path, "css":style, "js":script});
                if !matched.is_empty() {
                    reason["match"] = json!(matched);
                }
                if *line > 0 {
                    reason["file"] = json!(file.to_string_lossy());
                    reason["line"] = json!(line);
                }
                reasons.push(reason);
            }
        }
        let module = scripts["entries"][target]
            .as_str()
            .filter(|_| js)
            .map(|path| path.trim_start_matches("./").trim_end_matches(".js"));
        json!({"component":target,"css":css,"js":js,"module":module,"reasons":reasons})
    }
}

pub fn describe(answer: &Value) -> String {
    let target = answer["component"].as_str().unwrap();
    let mut result = format!("{target} is not included.\n");
    if answer["css"] == true || answer["js"] == true {
        result = format!("{target} in this build\n");
    }
    for reason in answer["reasons"].as_array().unwrap() {
        let assets = match (reason["css"] == true, reason["js"] == true) {
            (true, true) => "CSS and JS",
            (true, false) => "CSS",
            _ => "JS",
        };
        let path = reason["via"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(Value::as_str)
            .collect::<Vec<_>>()
            .join(" -> ");
        result += "  ";
        if let Some(file) = reason["file"].as_str() {
            result += &format!("{file}:{} ", reason["line"]);
        }
        result += reason["source"].as_str().unwrap();
        if let Some(symbol) = reason["match"].as_str() {
            result += &format!(" {symbol} ->");
        }
        result += &format!(" {path} ({assets})\n");
    }
    if let Some(module) = answer["module"].as_str() {
        result += &format!("  JS module: {module}\n");
    }
    result
}
