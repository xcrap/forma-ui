//! Resolve files relative to the sheet that names them. A site and an admin
//! sheet can point into the same tree without inheriting each other's scopes.
use crate::watch::{Mark, mark};
use globset::{GlobBuilder, GlobMatcher};
use regex::Regex;
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};
use std::fs::{self, File};
use std::io::{self, ErrorKind, Read};
use std::path::{Component, Path, PathBuf};
use std::sync::LazyLock;

use crate::ignore::{self, Ignore};

/// Preserve the location of each component requested by a stylesheet.
type Includes = BTreeMap<String, (PathBuf, usize)>;

// FSEvents and ReadDirectoryChangesW handle whole trees natively. On Linux
// notify emulates that with a separate walk into every ignored dependency.
pub(crate) const RECURSIVE_WATCH: bool = cfg!(any(target_os = "macos", windows));

// Like Tailwind, read every text file, because any language can hold templates. Leave
// out what never does: binary files, stylesheets, logs, lock files and editor copies.
fn template(path: &Path, explicit_type: bool) -> bool {
    static SKIPPED: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
        r"(?i)(?:~|^(?:package-lock\.json|pnpm-lock\.yaml)|\.(?:css|less|s[ac]ss|styl|stylus|pcss|postcss|lockb?|log|map|bak|orig|sw[op]|tmp|avif|bmp|gif|hei[cf]|icns|ico|jpe?g|jxl|png|psd|tiff?|webp|eot|otf|tt[cf]|woff2?|3gp|aac|aiff?|avi|flac|flv|m4[asv]|mk[av]|mov|mp[34g]|mpe?g|og[agv]|opus|wav|web[am]|wm[av]|7z|br|bz2|dmg|gz|iso|jar|rar|tar|tgz|war|whl|xz|zip|zst|docx?|epub|key|numbers|od[pst]|pages|pdf|pem|pptx?|sketch|xlsx?|bin|class|dll|dylib|exe|node|py[co]|so|wasm|(?:db3?|sqlite3?)(?:-\w+)?))$"
    ).unwrap()
    });
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    (explicit_type || !SKIPPED.is_match(&name))
        && !name.ends_with(".min.js")
        && !name.ends_with(".min.mjs")
}

/// Read a template. Old pages are not always UTF-8, and all names are plain ASCII.
pub fn text(path: &Path) -> io::Result<String> {
    let mut file = File::open(path)?;
    const PREFIX: usize = 8 * 1024;
    let mut bytes = Vec::with_capacity(PREFIX);
    file.by_ref().take(PREFIX as u64).read_to_end(&mut bytes)?;
    if bytes.starts_with(&[0xff, 0xfe]) || bytes.starts_with(&[0xfe, 0xff]) {
        return Err(io::Error::other("this is UTF-16, save it as UTF-8"));
    }
    // A binary file of a type that is not in the list, such as a .ts video segment.
    if bytes.contains(&0) {
        return Ok(String::new());
    }
    // A shorter read already reached EOF.
    if bytes.len() == PREFIX {
        file.read_to_end(&mut bytes)?;
    }
    Ok(String::from_utf8(bytes)
        .unwrap_or_else(|error| String::from_utf8_lossy(error.as_bytes()).into_owned()))
}

/// Our own scripts name every component. A site can keep them in its public folder.
fn own(folder: &Path) -> bool {
    let (Some(name), Some(parent)) = (folder.file_name(), folder.parent()) else {
        return false;
    };
    if name == "src" || name == "admin" {
        return parent.join("styles/Tailwind-LICENSE.txt").is_file();
    }
    name == "formafui" && parent.ends_with("node_modules")
}

/// Dependencies, hidden files and our own copied assets are never read. `top` is a
/// folder of the project itself: a scan of all of it leaves out what other tools write.
fn ignored(path: &Path, top: bool) -> bool {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    name.starts_with('.')
        || matches!(name.as_ref(), "node_modules" | "forma-assets")
        || (top
            && matches!(
                name.as_ref(),
                "dist" | "build" | "coverage" | "vendor" | "target"
            ))
        || own(path)
}

fn canonical(path: &Path) -> Result<PathBuf, String> {
    path.canonicalize()
        .map_err(|error| format!("{}: {error}", path.display()))
}

/// The path without "." and "..". Links stay in it, because "@source not" names what a
/// scan finds through them.
pub fn plain(path: &Path) -> Result<PathBuf, String> {
    let mut result = canonical(Path::new("."))?;
    for part in path.components() {
        match part {
            Component::CurDir => {}
            Component::ParentDir => {
                result.pop();
            }
            part => result.push(part),
        }
    }
    Ok(result)
}

/// The path as in a message: from the working directory, when it is in there.
fn shown(path: &Path) -> Result<PathBuf, String> {
    let project = canonical(Path::new("."))?;
    Ok(path.strip_prefix(project).unwrap_or(path).to_owned())
}

// Split off only an existing prefix. Brackets in a project directory must
// never turn a missing file below it into a glob.
fn prefix(path: &Path) -> (&Path, &Path) {
    let parent = path
        .ancestors()
        .skip(1)
        .find(|dir| dir.is_dir())
        .unwrap_or(Path::new(""));
    let tail = path.strip_prefix(parent).unwrap();
    let base = if parent.as_os_str().is_empty() {
        Path::new(".")
    } else {
        parent
    };
    (base, tail)
}

const WILDCARD: [char; 4] = ['*', '?', '[', '{'];

// Only an implicit Tailwind project scan applies .gitignore and skips build
// directories. A named input is explicit even when it points at the same place.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Scope {
    Project,
    Explicit,
    Excluded,
}

struct Source {
    base: PathBuf,
    pattern: Option<GlobMatcher>,
    explicit_type: bool,
    // A folder with all that is in it.
    whole: bool,
    scope: Scope,
    depth: usize,
}

impl Source {
    fn new(path: &Path, scope: Scope) -> Result<Self, String> {
        // Keep the literal prefix out of the glob. This also handles projects
        // inside directories containing spaces or square brackets.
        if path.exists() {
            return Ok(Self {
                base: path.to_owned(),
                pattern: None,
                explicit_type: false,
                whole: true,
                scope,
                depth: usize::MAX,
            });
        }
        let (base, rest) = prefix(path);
        let suffix = ranges(&rest.to_string_lossy().replace('\\', "/"));
        if !suffix.contains(WILDCARD) {
            return Err(format!("Source not found: {}", shown(path)?.display()));
        }
        let glob = GlobBuilder::new(&suffix)
            .literal_separator(true)
            .build()
            .map_err(|error| format!("{}: {error}", path.display()))?;
        let depth = if !suffix.split('/').next().unwrap().contains(WILDCARD) {
            // A literal directory before the wildcard doesn't exist yet.
            // Watch its nearest parent, without scanning that parent's tree.
            0
        } else if suffix.contains("**") {
            usize::MAX
        } else {
            rest.components().count()
        };
        // A named extension opts custom template languages into the scan.
        // Broad patterns like **/* still ignore binary assets by default.
        static EXTENSION: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"\.(?:[\w-]+|\{[\w,-]+\})$").unwrap());
        Ok(Self {
            base: base.to_owned(),
            pattern: Some(glob.compile_matcher()),
            explicit_type: EXTENSION.is_match(&suffix),
            whole: suffix.ends_with("**/*") || suffix.ends_with("**"),
            scope,
            depth,
        })
    }

    fn matches(&self, path: &Path) -> bool {
        path.strip_prefix(&self.base).is_ok_and(|tail| {
            self.pattern
                .as_ref()
                .is_none_or(|pattern| pattern.is_match(tail))
        })
    }

    /// Whether this names the path or a folder that it is in.
    fn covers(&self, path: &Path) -> bool {
        path.ancestors().any(|path| self.matches(path))
    }

    /// Whether a folder can hold files of this source that are deeper.
    fn descends(&self, depth: usize) -> bool {
        depth < self.depth
    }
}

/// What "@source not" leaves out of a source. The last rule wins: a later source can name
/// something inside a folder that was left out before, and a later pattern brings back files,
/// but not folders, that a pattern left out.
struct Exclusions<'a>(Vec<(&'a Source, bool)>);

impl Exclusions<'_> {
    fn cover(&self, path: &Path, folder: bool) -> bool {
        self.0
            .iter()
            .any(|(source, only_folders)| (folder || !only_folders) && source.matches(path))
    }
}

/// Collects the files of one source.
struct Walk<'a> {
    source: &'a Source,
    exclude: Exclusions<'a>,
    files: &'a mut BTreeSet<PathBuf>,
    plan: &'a mut WatchPlan,
    ignore: Ignore,
    // The real folders that we are in now, and those that a link led to.
    within: Vec<PathBuf>,
    linked: BTreeSet<PathBuf>,
}

impl Walk<'_> {
    fn run(mut self) -> Result<(), String> {
        let base = &self.source.base;
        let file = base.is_file();
        let real = canonical(base)?;
        // A pattern is for what a scan finds, not for the folder that it starts in.
        let mut exclude = self.exclude.0.iter();
        if exclude.any(|(source, _)| (file || source.pattern.is_none()) && source.matches(base))
            || [base, &real].iter().any(|path| path.ancestors().any(own))
        {
            return Ok(());
        }
        if file {
            self.files.insert(real);
            return Ok(());
        }
        if real != *base {
            self.plan.links.push((real.clone(), base.clone()));
        }
        if self.source.scope == Scope::Project {
            let inherited = self
                .plan
                .inherited
                .entry(base.clone())
                .or_insert_with(|| ignore::parents(base));
            self.ignore.inherit(inherited);
        }
        if self.source.descends(0) {
            self.folder(base, real, 0)?;
        }
        self.plan.ignore.keep(self.ignore);
        Ok(())
    }

    /// `path` can go through a link. `real` is where the folder is.
    fn folder(&mut self, path: &Path, real: PathBuf, depth: usize) -> Result<(), String> {
        self.plan.seen.insert(real.clone(), mark(path));
        let entries = match fs::read_dir(path).and_then(Iterator::collect::<io::Result<Vec<_>>>) {
            Ok(entries) => entries,
            // It was there a moment ago.
            Err(error) if depth > 0 && error.kind() == ErrorKind::NotFound => return Ok(()),
            // One private folder must not stop the build of all the others.
            Err(error) if depth > 0 => {
                self.plan.unreadable.insert(real, error.to_string());
                return Ok(());
            }
            Err(error) => return Err(format!("{}: {error}", path.display())),
        };
        if !RECURSIVE_WATCH {
            // Include empty directories too so the first new template is noticed.
            self.plan.roots.insert(real.clone());
        }
        if entries
            .iter()
            .any(|entry| entry.file_name() == ".gitignore")
        {
            let rules = real.join(".gitignore");
            self.plan.seen.insert(rules.clone(), mark(&rules));
        }
        let outside = self.ignore.enter(path, self.source.scope == Scope::Project);
        self.within.push(real);
        for entry in entries {
            self.entry(&entry, path, depth + 1)?;
        }
        self.within.pop();
        self.plan.ignore.keep(self.ignore.leave(outside));
        Ok(())
    }

    fn entry(&mut self, entry: &fs::DirEntry, dir: &Path, depth: usize) -> Result<(), String> {
        let path = dir.join(entry.file_name());
        let parent = self.within.last().unwrap();
        let mut real = parent.join(entry.file_name());
        let Ok(mut kind) = entry.file_type() else {
            return Ok(());
        };
        let link = kind.is_symlink();
        if link {
            // One that leads nowhere is no file.
            let (Ok(target), Ok(meta)) = (path.canonicalize(), path.metadata()) else {
                return Ok(());
            };
            (real, kind) = (target, meta.file_type());
        }
        if ignored(
            &path,
            self.source.scope == Scope::Project && depth == 1 && kind.is_dir(),
        ) || self.exclude.cover(&path, kind.is_dir())
            || self.ignore.covers(&path, kind.is_dir())
        {
            return Ok(());
        }
        if kind.is_dir() {
            if !self.source.descends(depth) {
                return Ok(());
            }
            if link {
                // Never go round, and read what several links share once.
                if self.within.iter().any(|dir| dir.starts_with(&real))
                    || (self.source.pattern.is_none() && !self.linked.insert(real.clone()))
                {
                    return Ok(());
                }
                self.plan.roots.insert(real.clone());
                self.plan.links.push((real.clone(), path.clone()));
            }
            return self.folder(&path, real, depth);
        }
        if kind.is_file()
            && template(&path, self.source.explicit_type)
            && self.source.matches(&path)
        {
            if link {
                self.plan.exact.insert(real.clone());
                self.plan.roots.insert(real.parent().unwrap().to_owned());
            }
            self.files.insert(real);
        }
        Ok(())
    }
}

#[derive(Default)]
struct Sheet {
    // In the order of the stylesheet, with those from "@source not".
    sources: Vec<Source>,
    include: Includes,
    sheets: BTreeSet<PathBuf>,
    // What the Tailwind import scans: the project, unless source() says otherwise.
    automatic: Option<Automatic>,
}

#[derive(Clone)]
enum Automatic {
    Project,
    Nothing,
    Path(PathBuf),
}

impl Sheet {
    fn exclusions(&self, index: usize) -> Exclusions<'_> {
        let own = &self.sources[index];
        let excluded = self
            .sources
            .iter()
            .enumerate()
            .filter(|(at, source)| {
                source.scope == Scope::Excluded && (*at > index || !source.covers(&own.base))
            })
            .map(|(at, source)| {
                let both = !own.whole && (source.pattern.is_some() || source.base.is_file());
                (source, at < index && both)
            });
        Exclusions(excluded.collect())
    }

    fn positive(&self) -> impl Iterator<Item = (usize, &Source)> {
        self.sources
            .iter()
            .enumerate()
            .filter(|(_, source)| source.scope != Scope::Excluded)
    }
}

// Build the watch plan as we resolve paths. Even an unsuccessful discovery
// must leave the entry sheets and the first missing path observable.
#[derive(Default)]
pub struct WatchPlan {
    pub roots: BTreeSet<PathBuf>,
    /// The folders, sheets and rules that were read, as they were right before that.
    pub seen: BTreeMap<PathBuf, Option<Mark>>,
    exact: BTreeSet<PathBuf>,
    scopes: Vec<Sheet>,
    // Folders that a link leads to, with the path through the link.
    links: Vec<(PathBuf, PathBuf)>,
    inherited: BTreeMap<PathBuf, ignore::Parents>,
    // Check linked package directories on the next edit without watching all of node_modules.
    linked_packages: BTreeMap<PathBuf, PathBuf>,
    ignore: Ignore,
    pub missing: bool,
    /// Patterns in a folder that does not exist, most often a typing mistake.
    pub absent: Vec<PathBuf>,
    /// Folders that nobody may read, such as those of a database, and why.
    pub unreadable: BTreeMap<PathBuf, String>,
    /// The icons that the stylesheets of the project add.
    pub icons: BTreeSet<String>,
    /// All inline sources for --why. Normal builds retain only one location per name.
    pub origins: Option<BTreeSet<(PathBuf, usize, String)>>,
}

impl WatchPlan {
    /// The sheets, the links and the folders that everything else is found from.
    pub fn entries(&self) -> impl Iterator<Item = &Path> {
        self.exact.iter().chain(&self.roots).map(PathBuf::as_path)
    }

    fn pending(&mut self, path: &Path) -> Result<(), String> {
        let (parent, tail) = prefix(path);
        let root = canonical(parent)?;
        // A nonrecursive watcher needs to advance one directory at a time.
        if let Some(next) = tail.iter().next() {
            self.exact.insert(root.join(next));
            self.roots.insert(root);
        }
        Ok(())
    }

    fn source(&mut self, path: &Path) -> Result<Vec<Source>, String> {
        let path = &plain(path)?;
        let (base, tail) = prefix(path);
        let tail = tail.to_string_lossy().replace('\\', "/");
        if tail.contains('{') {
            // "../{app,lib}" names two folders, and one of them can still be missing. A list
            // at the end of a pattern, as in "*.{html,php}", stays one source.
            let (folder, name) = tail.rsplit_once('/').unwrap_or(("", &tail));
            let names = if tail.contains(['*', '?', '[']) {
                vec![name.to_owned()]
            } else {
                braces(name)
            };
            let mut sources = Vec::new();
            for folder in braces(folder) {
                for name in &names {
                    let path = base.join(&folder).join(name);
                    if path.exists() || name.contains(WILDCARD) || folder.contains(WILDCARD) {
                        sources.push(self.single(&path, Scope::Explicit)?);
                    } else {
                        self.pending(&path)?;
                        self.absent.push(shown(&path)?);
                    }
                }
            }
            return Ok(sources);
        }
        Ok(vec![self.single(path, Scope::Explicit)?])
    }

    fn single(&mut self, path: &Path, scope: Scope) -> Result<Source, String> {
        let source = match Source::new(path, scope) {
            Ok(source) => source,
            Err(error) => {
                if !path.exists() && !prefix(path).1.to_string_lossy().contains(WILDCARD) {
                    self.pending(path)?;
                    self.missing = true;
                }
                return Err(error);
            }
        };
        let real = canonical(&source.base)?;
        // A rename can replace a link without changing the old target. Register
        // the name in its own directory as well as the resolved source below.
        if real != source.base && source.base.is_symlink() {
            self.pending(&source.base)?;
        }
        if source.depth == 0 {
            self.pending(path)?;
            self.absent.push(shown(path)?);
        } else if real.is_file() {
            self.roots.insert(real.parent().unwrap().to_owned());
            self.exact.insert(real);
        } else {
            self.roots.insert(real);
        }
        Ok(source)
    }

    /// False for a stylesheet that only names components with @source inline().
    pub fn has_sources(&self) -> bool {
        self.scopes
            .iter()
            .any(|sheet| sheet.positive().next().is_some())
    }

    // Check once per batch, before reusing the index. A change to a parent
    // ignore file can add or remove templates without a notification here.
    pub fn inherited_changed(&self) -> bool {
        self.inherited
            .iter()
            .any(|(root, old)| ignore::parents(root) != *old)
            || self
                .linked_packages
                .iter()
                .any(|(link, target)| link.canonicalize().ok().as_ref() != Some(target))
    }

    // A path through a link, an import or a rule file can change the set of sources.
    pub fn simple_edit(&self, path: &Path) -> bool {
        !self.missing
            && self.links.is_empty()
            && !self.exact.contains(path)
            && !matches!(
                path.file_name().and_then(|part| part.to_str()),
                Some(".gitignore" | "package.json")
            )
            && !path
                .extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("css"))
            && path.symlink_metadata().is_ok_and(|info| info.is_file())
    }

    pub fn relevant(&self, path: &Path) -> bool {
        if self.exact.contains(path) || self.roots.contains(path) {
            return true;
        }
        // Other rules can change what is read below the folder.
        let rules = path.file_name().is_some_and(|name| name == ".gitignore");
        let path = path.parent().filter(|_| rules).unwrap_or(path);
        self.selects(path)
            || self.links.iter().any(|(real, link)| {
                path.strip_prefix(real)
                    .is_ok_and(|tail| self.selects(&link.join(tail)))
            })
    }

    fn selects(&self, path: &Path) -> bool {
        self.scopes.iter().any(|sheet| {
            sheet.positive().any(|(index, source)| {
                let Ok(tail) = path.strip_prefix(&source.base) else {
                    return false;
                };
                let depth = tail.components().count();
                if depth > source.depth {
                    return false;
                }
                let folder = path.is_dir();
                let exclude = sheet.exclusions(index);
                if path
                    .ancestors()
                    .take_while(|part| *part != source.base)
                    .enumerate()
                    .any(|(up, part)| {
                        let folder = up > 0 || folder;
                        ignored(part, source.scope == Scope::Project && up + 1 == depth && folder)
                            || exclude.cover(part, folder)
                            // The first edit might itself be a newly unignored file.
                            || (source.scope == Scope::Project && self.ignore.covers(part, folder)
                                && !self.inherited_changed())
                    })
                {
                    return false;
                }
                // A new directory may arrive fully populated via rename.
                (source.matches(path) && template(path, source.explicit_type))
                    || (source.descends(depth) && folder)
            })
        })
    }
}

static RANGE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\{(-?\d+)\.\.(-?\d+)(?:\.\.-?(\d+))?\}").unwrap());

/// {1..3} is short for {1,2,3}, and {01..10..3} for {01,04,07,10}.
fn ranges(text: &str) -> String {
    RANGE
        .replace_all(text, |found: &regex::Captures| {
            let number = |index: usize| {
                let text = found.get(index).map_or("1", |part| part.as_str());
                text.parse::<i32>().unwrap_or(1)
            };
            let (from, to, step) = (number(1), number(2), number(3).max(1) as usize);
            let padded = [1, 2].iter().any(|index| {
                let digits = found[*index].trim_start_matches('-');
                digits.len() > 1 && digits.starts_with('0')
            });
            let width = if padded {
                found[1].len().max(found[2].len())
            } else {
                0
            };
            // Count only the requested steps, even across the full signed range.
            let direction = if from > to { -1 } else { 1 };
            let mut all = String::from("{");
            for offset in (0..=from.abs_diff(to)).step_by(step) {
                use std::fmt::Write;
                let value = i64::from(from) + direction * i64::from(offset);
                if offset > 0 {
                    all.push(',');
                }
                write!(all, "{value:0width$}").unwrap();
            }
            all.push('}');
            all
        })
        .into_owned()
}

/// Follow only alternatives that can start with the requested prefix. A utility
/// like "{hover:,focus:,}bg-{red,blue}-{1..1000}" never needs its ranges expanded.
fn expand_braces(text: &str, prefix: &str) -> Vec<String> {
    let literal = || {
        text.strip_prefix(prefix)
            .map(str::to_owned)
            .into_iter()
            .collect()
    };
    let Some((before, rest)) = text.split_once('{') else {
        return literal();
    };
    if !before.starts_with(prefix) && !prefix.starts_with(before) {
        return Vec::new();
    }
    // A numeric choice cannot supply a letter. A negative value can supply
    // the last hyphen, so preserve diagnostics for names like fui{-3..-1}.
    if let Some(range) = RANGE
        .find(text)
        .filter(|range| range.start() == before.len())
    {
        if let Some(needed) = prefix.strip_prefix(before)
            && !needed.is_empty()
            && !(needed == "-" && range.as_str().contains('-'))
        {
            return Vec::new();
        }
        let numbers = ranges(range.as_str());
        let after = &text[range.end()..];
        return numbers[1..numbers.len() - 1]
            .split(',')
            .flat_map(|value| expand_braces(&format!("{before}{value}{after}"), prefix))
            .collect();
    }
    // Split the outermost choice first, keeping nested choices in their branch.
    let (mut depth, mut start) = (0, 0);
    let mut choices = Vec::new();
    for (at, mark) in rest.match_indices(['{', ',', '}']) {
        match mark {
            "{" => depth += 1,
            "}" if depth > 0 => depth -= 1,
            _ if depth == 0 => {
                choices.push(&rest[start..at]);
                start = at + 1;
                if mark == "}" {
                    let after = &rest[start..];
                    return choices
                        .into_iter()
                        .flat_map(|choice| {
                            expand_braces(&format!("{before}{choice}{after}"), prefix)
                        })
                        .collect();
                }
            }
            _ => {}
        }
    }
    literal()
}

fn braces(text: &str) -> Vec<String> {
    expand_braces(text, "")
}

fn inline_names(text: &str) -> Vec<String> {
    expand_braces(text, "fui-")
}

/// The file that a package has for an import: "exports" first, where a sheet has the
/// condition "style", or else the "style" of the whole package.
fn exported(package: &Path, part: &str) -> Option<PathBuf> {
    fn target(value: &Value) -> Option<&str> {
        match value {
            Value::String(path) => Some(path),
            Value::Array(list) => list.iter().find_map(target),
            _ => ["style", "default"]
                .into_iter()
                .find_map(|condition| target(value.get(condition)?)),
        }
    }
    let data = fs::read(package.join("package.json")).unwrap_or_default();
    let data: Value = serde_json::from_slice(&data).unwrap_or_default();
    let exports = &data["exports"];
    let key = format!(".{part}");
    let path = match exports.as_object() {
        Some(map) if map.keys().any(|key| key.starts_with('.')) => {
            map.get(&key)
                .and_then(target)
                .map(str::to_owned)
                .or_else(|| {
                    // The longest pattern wins, such as "./styles/*" before "./*".
                    map.iter()
                        .filter_map(|(pattern, value)| {
                            let (start, end) = pattern.split_once('*')?;
                            let middle = key.strip_prefix(start)?.strip_suffix(end)?;
                            Some((start.len(), target(value)?.replace('*', middle)))
                        })
                        .max()
                        .map(|(_, path)| path)
                })
        }
        _ if part.is_empty() => target(exports).map(str::to_owned),
        _ => None,
    };
    let own = || part.is_empty().then(|| data["style"].as_str()).flatten();
    let path = path.or_else(|| own().map(str::to_owned));
    let path = path.as_deref().unwrap_or(match part {
        "" => "index.css",
        _ => &part[1..],
    });
    Some(css(package.join(path))).filter(|file| file.is_file())
}

/// A sheet can be named without .css.
fn css(path: PathBuf) -> PathBuf {
    match path.extension() {
        Some(kind) if kind.eq_ignore_ascii_case("css") => path,
        _ => {
            let mut path = path.into_os_string();
            path.push(".css");
            path.into()
        }
    }
}

/// The sheet that an import names: './shared', or a file of a package such as
/// '@acme/styles/app.css'. Our own sheets have no sources.
fn stylesheet(dir: &Path, import: &str, plan: &mut WatchPlan) -> Option<PathBuf> {
    static OWN: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"^(?:.*/node_modules/)?formafui(?:/|$)").unwrap());
    if OWN.is_match(import) {
        return None;
    }
    if import.starts_with('.') {
        return Some(css(dir.join(import)));
    }
    // '@acme/styles/app.css' is app.css in the package '@acme/styles'.
    let names = if import.starts_with('@') { 2 } else { 1 };
    let end = import
        .match_indices('/')
        .nth(names - 1)
        .map_or(import.len(), |(at, _)| at);
    let package = dir
        .ancestors()
        .map(|parent| parent.join("node_modules").join(&import[..end]))
        .find(|package| package.is_dir())?;
    if end == 0 {
        return exported(&package, import);
    }
    // The style or exports field can redirect this import without touching either sheet.
    let real = package.canonicalize().ok()?;
    if real != package {
        plan.linked_packages.insert(package, real.clone());
    }
    plan.exact.insert(real.join("package.json"));
    plan.roots.insert(real.clone());
    exported(&real, &import[end..])
}

impl Sheet {
    /// `outer` is the source() of the import that led here.
    fn read(
        &mut self,
        file: PathBuf,
        dir: &Path,
        outer: Option<Automatic>,
        plan: &mut WatchPlan,
    ) -> Result<(), String> {
        if !self.sheets.insert(file.clone()) {
            return Ok(());
        }
        plan.roots.insert(file.parent().unwrap().to_owned());
        plan.exact.insert(file.clone());
        plan.seen.insert(file.clone(), mark(&file));
        let css = text(&file).map_err(|error| format!("{}: {error}", file.display()))?;
        plan.icons.extend(crate::scan::icons(&css));
        // Skip comments and strings as whole tokens so commented @source rules
        // and example text in CSS content do not opt files into the build.
        static TOKEN: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(
                r#"(?isx) /\*.*?(?:\*/|\z) | "(?:\\.|[^"\\])*" | '(?:\\.|[^'\\])*'
                | @source\s+(?P<not>not\s+)?(?P<inline>inline\s*\(\s*)?(?:"(?P<source>[^"]+)"|'(?P<source2>[^']+)')
                | @import\s+(?:"(?P<import>[^"]+)"|'(?P<import2>[^']+)')(?P<rest>[^;]*)
                | @tailwind\s+utilities\b(?P<utilities>[^;]*)"#,
            )
            .unwrap()
        });
        static BASE: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(r#"\bsource\(\s*(?:"([^"]+)"|'([^']+)'|none)\s*\)"#).unwrap()
        });
        // The source() of an import, else of the one around it.
        let scope = |rest: &str| {
            let own = BASE
                .captures(rest)
                .map(|found| match found.get(1).or(found.get(2)) {
                    Some(path) => Automatic::Path(dir.join(path.as_str())),
                    None => Automatic::Nothing,
                });
            outer.clone().or(own)
        };

        let (mut offset, mut line) = (0, 1);
        for token in TOKEN.captures_iter(&css) {
            if let Some(value) = token.name("source").or(token.name("source2")) {
                let negative = token.name("not").is_some();
                if token.name("inline").is_some() {
                    if !negative {
                        line += css[offset..value.start()].matches('\n').count();
                        offset = value.start();
                        for (index, row) in value.as_str().lines().enumerate() {
                            for name in row.split_whitespace().flat_map(inline_names) {
                                if !name.is_empty() {
                                    if let Some(origins) = &mut plan.origins {
                                        origins.insert((file.clone(), line + index, name.clone()));
                                    }
                                    self.include
                                        .entry(name)
                                        .or_insert_with(|| (file.clone(), line + index));
                                }
                            }
                        }
                    }
                } else {
                    let path = plain(&dir.join(value.as_str()))?;
                    if !negative {
                        self.sources.extend(plan.source(&path)?);
                    } else if path.exists() || value.as_str().contains(WILDCARD) {
                        self.sources.push(Source::new(&path, Scope::Excluded)?);
                    }
                }
            } else if let Some(import) = token.name("import").or(token.name("import2")) {
                static TAILWIND: LazyLock<Regex> = LazyLock::new(|| {
                    Regex::new(r"^tailwindcss(?:/(?:index|utilities)(?:\.css)?)?$").unwrap()
                });
                if TAILWIND.is_match(import.as_str()) {
                    self.automatic = scope(&token["rest"]).or(Some(Automatic::Project));
                } else if let Some(other) = stylesheet(dir, import.as_str(), plan) {
                    // Watch the name, even for an existing link. A rename can replace
                    // the link while the old target stays exactly as it was.
                    plan.pending(&other)?;
                    if let Ok(real) = other.canonicalize() {
                        let parent = real.parent().unwrap().to_owned();
                        self.read(real, &parent, scope(&token["rest"]), plan)?;
                    }
                }
            } else if let Some(rest) = token.name("utilities") {
                self.automatic = scope(rest.as_str()).or(Some(Automatic::Project));
            }
        }
        Ok(())
    }
}

pub fn discover(
    inputs: &[PathBuf],
    plan: &mut WatchPlan,
) -> Result<(Vec<PathBuf>, Includes), String> {
    let mut files = BTreeSet::new();
    let mut include = Includes::new();
    for input in inputs {
        let mut sheet = Sheet::default();
        if input.is_file()
            && input
                .extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("css"))
        {
            // The paths in this one count from where it is named, also when it is a link.
            let dir = canonical(prefix(input).0)?;
            let entry = dir.join(input.file_name().unwrap());
            plan.roots.insert(dir.clone());
            plan.exact.insert(entry);
            sheet.read(canonical(input)?, &dir, None, plan)?;
            // Explicit paths define this entry's scope. Without any, use the
            // invocation directory for a normal Tailwind import.
            let automatic = match sheet.automatic.take() {
                Some(Automatic::Path(path)) => plan.source(&path)?,
                Some(Automatic::Project) if sheet.positive().next().is_none() => {
                    vec![plan.single(&canonical(Path::new("."))?, Scope::Project)?]
                }
                _ => Vec::new(),
            };
            sheet.sources.splice(0..0, automatic);
            include.append(&mut sheet.include);
        } else {
            sheet.sources.extend(plan.source(input)?);
        }
        let walked = sheet.positive().try_for_each(|(index, source)| {
            Walk {
                source,
                exclude: sheet.exclusions(index),
                files: &mut files,
                plan,
                ignore: Ignore::default(),
                within: Vec::new(),
                linked: BTreeSet::new(),
            }
            .run()
        });
        // Also after a failure, or a watcher never hears that it is over.
        plan.scopes.push(sheet);
        walked?;
    }
    Ok((files.into_iter().collect(), include))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::tempdir;

    fn discover(inputs: &[PathBuf]) -> Result<(Vec<PathBuf>, Includes, Vec<PathBuf>), String> {
        let mut plan = WatchPlan::default();
        let (files, includes) = super::discover(inputs, &mut plan)?;
        Ok((files, includes, plan.roots.into_iter().collect()))
    }

    fn write(base: &Path, file: &str, text: &str) -> PathBuf {
        let path = base.join(file);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, text).unwrap();
        path
    }

    #[test]
    fn inline_choices_keep_nested_prefixes_and_stepped_ranges() {
        assert_eq!(
            inline_names("{hover:,}f{oo,u{i,x}}-{toast,date-{picker,range}}"),
            ["toast", "date-picker", "date-range"]
        );
        assert_eq!(inline_names("{bg-{1..100},fui-dialog}"), ["dialog"]);
        assert!(inline_names("{hover:,focus:,}bg-{red,blue}-{1..1000}").is_empty());
        assert!(inline_names("fui{1..1000}").is_empty());
        assert_eq!(inline_names("fui{-3..-1}"), ["3", "2", "1"]);
        assert_eq!(
            inline_names("fui-card-{08..01..-3}"),
            ["card-08", "card-05", "card-02"]
        );
        assert_eq!(
            ranges("{-2147483648..2147483647..2147483647}"),
            "{-2147483648,-1,2147483646}"
        );
        assert_eq!(ranges("{10..-4..3}"), "{10,7,4,1,-2}");
        assert_eq!(braces("page{01..09..4}"), ["page01", "page05", "page09"]);
    }

    #[test]
    fn separate_stylesheets_and_imports() {
        let dir = tempdir().unwrap();
        let root = &canonical(dir.path()).unwrap();
        let site = write(
            root,
            "sources/site.css",
            r#"
            @import "tailwindcss" source(none);
            @import './shared.css';
            @source '../public/*.php';
            @source './';
            @source inline("fui-dialog text-sm fui-{toast,tabs,date-{picker,range}} {p,m}-{1,2}");
            @source not inline("fui-badge");
            /* @source "../public/admin/*.php"; */
            a::before { content: "@source '../public/admin/*.php'"; }
        "#,
        );
        write(
            root,
            "sources/shared.css",
            r#"@import "./site.css"; @source "../public/lang/*.php";"#,
        );
        let admin = write(
            root,
            "other/admin.css",
            r#"
            @import 'tailwindcss' source('../public/admin');
            @source not '../public/admin/drafts';
            @source not '../public/admin/absent';
            @source not '../public/admin/**/*.tmp.php';
        "#,
        );
        let admin_php = write(root, "public/admin/index.php", "");
        write(root, "public/admin/drafts/index.php", "");
        write(root, "public/admin/sub/test.tmp.php", "");
        let index = write(root, "public/index.php", "");
        let lang = write(root, "public/lang/en.php", "");
        let js = write(root, "sources/main.js", "");
        let (files, names, roots) = discover(&[site]).unwrap();
        assert_eq!(files, vec![index, lang, js]);
        assert_eq!(
            names.into_keys().collect::<Vec<_>>(),
            ["date-picker", "date-range", "dialog", "tabs", "toast"]
        );
        assert_eq!(
            roots,
            [
                root.join("public"),
                root.join("public/lang"),
                root.join("sources")
            ]
        );
        assert_eq!(discover(&[admin]).unwrap().0, [admin_php]);
    }

    #[test]
    fn glob_and_directory_are_deduplicated_and_skip_output() {
        let dir = tempdir().unwrap();
        let root = &canonical(dir.path()).unwrap();
        let page = write(root, "views/flow/page.php", "");
        let nested = write(root, "views/home.html", "");
        write(root, "views/app.min.js", "");
        write(root, "views/node_modules/ui.html", "");
        write(root, "views/forma-assets/page.html", "");
        write(root, "views/.git/hidden.html", "");
        // Laravel publishes package views to resources/views/vendor.
        let vendor = write(root, "views/vendor/build/third.php", "");
        #[cfg(unix)]
        std::os::unix::fs::symlink(root, root.join("views/alias")).unwrap();
        let glob = root.join("views/**/*.{html,php}");
        let directory = root.join("views");
        assert_eq!(
            discover(&[glob.clone(), directory]).unwrap().0,
            [page.clone(), nested.clone(), vendor.clone()]
        );
        assert_eq!(discover(&[glob]).unwrap().0, [page, nested, vendor]);
        assert!(discover(&[root.join("views/*.php")]).unwrap().0.is_empty());
        assert!(discover(&[root.join("typo.php")]).is_err());
    }

    #[test]
    fn glob_inside_literal_brackets_and_empty_pattern() {
        let dir = tempdir().unwrap();
        let root = &canonical(dir.path()).unwrap();
        let page = write(root, "A [site]/views/page.astro", "");
        let (files, _, roots) = discover(&[
            root.join("A [site]/views/*.astro"),
            root.join("A [site]/future/**/*.astro"),
        ])
        .unwrap();
        assert_eq!(files, [page]);
        assert_eq!(roots, [root.join("A [site]"), root.join("A [site]/views")]);
        let mut plan = WatchPlan::default();
        assert!(super::discover(&[root.join("A [site]/missing/page.php")], &mut plan).is_err());
        assert!(plan.missing);
        assert!(plan.relevant(&root.join("A [site]/missing")));
        assert!(!plan.relevant(&root.join("A [site]/unrelated.log")));
    }

    #[test]
    fn watched_directories_respect_exclusions_and_depth() {
        let dir = tempdir().unwrap();
        let root = canonical(dir.path()).unwrap();
        let sheet = write(
            &root,
            "config/styles.css",
            r#"
          @source "../views/**/*.html";
          @source not "../views/drafts";
          @source "../public/*.php";
        "#,
        );
        write(&root, "views/node_modules/external/index.html", "");
        write(&root, "views/drafts/page.html", "");
        write(&root, "views/.git/config", "");
        write(&root, "public/admin/page.php", "");
        fs::create_dir_all(root.join("views/shared")).unwrap();
        let mut plan = WatchPlan::default();
        super::discover(&[sheet], &mut plan).unwrap();
        assert!(plan.relevant(&root.join("config/styles.css")));
        assert!(plan.relevant(&root.join("views/shared/new.html")));
        assert!(!plan.relevant(&root.join("views/drafts/new.html")));
        assert!(!plan.relevant(&root.join("views/debug.log")));
        assert!(!plan.relevant(&root.join("public/admin/page.php")));
        assert!(plan.relevant(&root.join("public/new.php")));
        let mut wanted = vec![root.join("config"), root.join("public"), root.join("views")];
        if !RECURSIVE_WATCH {
            wanted.push(root.join("views/shared"));
        }
        assert_eq!(plan.roots.into_iter().collect::<Vec<_>>(), wanted);
    }

    #[test]
    fn every_text_file_can_be_a_template() {
        let dir = tempdir().unwrap();
        let root = canonical(dir.path()).unwrap();
        for name in [
            "site.min.js",
            "photo.png",
            "site.css",
            "theme.scss",
            "yarn.lock",
            "package-lock.json",
            "app.js.map",
            "debug.log",
            "page.php~",
            "site.db-journal",
        ] {
            write(&root, &format!("views/{name}"), "");
        }
        let files = [
            "LICENSE",
            "card.ex",
            "card.rb",
            "deep/two.php",
            "one.custom",
        ]
        .map(|name| write(&root, &format!("views/{name}"), ""));
        assert_eq!(discover(&[root.join("views")]).unwrap().0, files);
        assert_eq!(discover(&[root.join("views/**/*")]).unwrap().0, files);
        // A named extension also opts in a type that is left out above.
        assert_eq!(
            discover(&[root.join("views/**/*.{custom,js,log}")])
                .unwrap()
                .0,
            [root.join("views/debug.log"), root.join("views/one.custom")]
        );
    }

    #[cfg(unix)]
    #[test]
    fn a_linked_package_is_read_when_it_is_named() {
        let dir = tempdir().unwrap();
        let root = canonical(dir.path()).unwrap();
        let file = write(&root, "packages/ui/dist/index.js", "");
        fs::create_dir_all(root.join("node_modules/@acme")).unwrap();
        std::os::unix::fs::symlink(root.join("packages/ui"), root.join("node_modules/@acme/ui"))
            .unwrap();
        for source in ["ui", "ui/dist/*.js", "ui/**/*.js"] {
            let path = root.join("node_modules/@acme").join(source);
            assert_eq!(discover(&[path]).unwrap().0, std::slice::from_ref(&file));
        }
    }

    #[test]
    fn imports_without_extension_and_from_packages() {
        let dir = tempdir().unwrap();
        let root = &canonical(dir.path()).unwrap();
        let site = write(
            root,
            "site/src/site.css",
            "@import './parts/more'; @import '@acme/styles/app.css'; @import 'formafui/auto.css';",
        );
        write(root, "site/src/parts/more.css", "@source '../../pages';");
        write(
            root,
            "node_modules/@acme/styles/app.css",
            "@import 'tailwindcss' source(none); @source '../cards/dist';",
        );
        write(root, "node_modules/formafui/auto.css", "@source './own';");
        write(root, "node_modules/formafui/own/a.html", "");
        let card = write(root, "node_modules/@acme/cards/dist/card.js", "");
        let page = write(root, "site/pages/index.php", "");
        assert_eq!(discover(&[site]).unwrap().0, [card, page]);
    }

    #[test]
    fn a_package_manifest_can_redirect_a_watched_sheet() {
        let dir = tempdir().unwrap();
        let root = canonical(dir.path()).unwrap();
        let site = write(&root, "site.css", "@import 'skin'; @source './views';");
        let page = write(&root, "views/page.html", "");
        let package = root.join("node_modules/skin");
        let manifest = write(&package, "package.json", r#"{"style":"./css/one.css"}"#);
        write(&package, "css/one.css", "@source inline('fui-dialog');");
        write(&package, "css/two.css", "@source inline('fui-tabs');");
        let mut plan = WatchPlan::default();
        let (_, before) = super::discover(std::slice::from_ref(&site), &mut plan).unwrap();
        assert!(before.contains_key("dialog"));
        assert!(plan.simple_edit(&page));
        assert!(plan.roots.contains(&package));
        assert!(!plan.roots.contains(&root.join("node_modules")));
        fs::write(&manifest, r#"{"exports":{".":{"style":"./css/two.css"}}}"#).unwrap();
        assert!(plan.relevant(&manifest) && !plan.simple_edit(&manifest));
        let (_, after, _) = discover(&[site]).unwrap();
        assert!(after.contains_key("tabs") && !after.contains_key("dialog"));
    }

    #[test]
    fn inherited_rules_and_repository_boundaries_invalidate_the_index() {
        let dir = tempdir().unwrap();
        let repo = canonical(dir.path()).unwrap();
        let site = repo.join("site");
        write(&repo, ".git", "gitdir: worktree");
        let page = write(&site, "legacy.html", "");
        let home = write(&site, "home.html", "");
        let scan = || {
            let source = Source::new(&site, Scope::Project).unwrap();
            let mut plan = WatchPlan::default();
            let mut files = BTreeSet::new();
            Walk {
                source: &source,
                exclude: Exclusions(Vec::new()),
                files: &mut files,
                plan: &mut plan,
                ignore: Ignore::default(),
                within: Vec::new(),
                linked: BTreeSet::new(),
            }
            .run()
            .unwrap();
            plan.scopes.push(Sheet {
                sources: vec![source],
                ..Sheet::default()
            });
            (plan, files)
        };
        let (initial, files) = scan();
        assert!(initial.simple_edit(&home) && files.contains(&page));
        assert!(!initial.inherited_changed());
        write(&repo, ".gitignore", "site/legacy.html");
        assert!(initial.inherited_changed());
        let (ignored, files) = scan();
        assert!(!ignored.inherited_changed() && !files.contains(&page));
        assert!(!ignored.relevant(&page));
        write(&repo, ".gitignore", "site/other1.html");
        assert!(ignored.inherited_changed() && ignored.relevant(&page));
        assert!(scan().1.contains(&page));
        write(&repo, ".gitignore", "site/legacy.html");
        write(&site, ".git", "gitdir: nested");
        assert!(ignored.inherited_changed() && ignored.relevant(&page));
        assert!(scan().1.contains(&page));
    }

    #[test]
    fn a_watcher_follows_ignore_rules_of_the_project() {
        let dir = tempdir().unwrap();
        let root = canonical(dir.path()).unwrap();
        write(&root, ".gitignore", "_site\n*.old.php\n");
        write(&root, "views/.gitignore", "!kept.old.php\n");
        for name in ["_site/a.php", "vendor/a.php", "views/b.old.php"] {
            write(&root, name, "");
        }
        let wanted = ["a.php", "views/kept.old.php", "views/vendor/a.php"]
            .map(|name| write(&root, name, ""));
        let source = Source::new(&root, Scope::Project).unwrap();
        let mut sheet = Sheet::default();
        sheet.sources.push(source);
        let mut plan = WatchPlan::default();
        let mut files = BTreeSet::new();
        Walk {
            source: &sheet.sources[0],
            exclude: Exclusions(Vec::new()),
            files: &mut files,
            plan: &mut plan,
            ignore: Ignore::default(),
            within: Vec::new(),
            linked: BTreeSet::new(),
        }
        .run()
        .unwrap();
        plan.scopes.push(sheet);
        assert!(files.iter().eq(&wanted));
        for (name, relevant) in [
            ("new.php", true),
            ("views/vendor/new.php", true),
            ("views/kept.old.php", true),
            ("views/new.old.php", false),
            ("_site/new.php", false),
            ("views/_site/new.php", false),
            ("vendor/new.php", false),
            // Its rules change what is read.
            (".gitignore", true),
            ("views/.gitignore", true),
            ("_site/.gitignore", false),
        ] {
            assert_eq!(plan.relevant(&root.join(name)), relevant, "{name}");
        }
        // An explicitly named folder can overlap the implicit project. Even
        // with cached ignore rules, new templates in both scopes must be seen.
        let (named, _) = super::discover(std::slice::from_ref(&root), &mut plan).unwrap();
        assert_eq!(named.len(), wanted.len() + 3);
        for name in ["_site/new.php", "vendor/new.php", "views/new.old.php"] {
            assert!(plan.relevant(&root.join(name)), "{name}");
        }
    }

    #[cfg(unix)]
    #[test]
    fn a_watcher_sees_changes_behind_a_link() {
        use std::os::unix::fs::symlink;
        let dir = tempdir().unwrap();
        let root = canonical(dir.path()).unwrap();
        let page = write(&root, "real/deep/a.php", "");
        write(&root, "real/off/a.php", "");
        let single = write(&root, "single/b.php", "");
        fs::create_dir_all(root.join("views")).unwrap();
        symlink("../real", root.join("views/shared")).unwrap();
        symlink("../views", root.join("real/round")).unwrap();
        symlink("../single/b.php", root.join("views/b.php")).unwrap();
        // The paths of an entry count from the link, those of an import from the real sheet.
        write(&root, "sheets/deep/site.css", "@import './parts';");
        let parts = write(
            &root,
            "sheets/parts.css",
            "@source '../views'; @source not '../views/shared/off';",
        );
        fs::create_dir_all(root.join("src")).unwrap();
        symlink("../sheets/deep/site.css", root.join("src/site.css")).unwrap();
        symlink("../sheets/parts.css", root.join("src/parts.css")).unwrap();
        let mut plan = WatchPlan::default();
        let (files, _) = super::discover(&[root.join("src/site.css")], &mut plan).unwrap();
        assert_eq!(files, [page.clone(), single.clone()]);
        for path in [
            page,
            single,
            parts,
            root.join("src/parts.css"),
            root.join("real/new.php"),
        ] {
            assert!(plan.relevant(&path), "{path:?}");
        }
        for name in ["real/off/a.php", "single/c.php", "real/a.png"] {
            assert!(!plan.relevant(&root.join(name)), "{name}");
        }
        assert!(plan.roots.contains(&root.join("real")));
        assert!(plan.roots.contains(&root.join("single")));
        write(&root, "sheets/new.css", "@source inline('fui-tabs');");
        symlink("../sheets/new.css", root.join("src/next.css")).unwrap();
        fs::rename(root.join("src/next.css"), root.join("src/parts.css")).unwrap();
        let (files, includes, _) = discover(&[root.join("src/site.css")]).unwrap();
        assert!(files.is_empty() && includes.contains_key("tabs"));
    }

    #[test]
    fn reads_templates_across_the_binary_probe_boundary() {
        let dir = tempdir().unwrap();
        for length in [8191, 8192, 8193] {
            let page = "x".repeat(length);
            let path = write(dir.path(), "page.html", &page);
            assert_eq!(text(&path).unwrap(), page);
        }
    }

    #[test]
    fn reads_what_is_not_utf8() {
        let dir = tempdir().unwrap();
        let file = dir.path().join("page.php");
        let read = |bytes: &[u8]| {
            fs::write(&file, bytes).unwrap();
            text(&file)
        };
        let latin = read(b"<h1>Avalia\xe7\xe3o\xe9\"</h1>\n<p data-fui=\"card\">").unwrap();
        assert!(latin.ends_with("\"</h1>\n<p data-fui=\"card\">"));
        assert_eq!(read(b"G@\0\x10 data-fui=\"card\"").unwrap(), "");
        assert!(read(b"\xff\xfe<\0p\0").is_err());
        let long = "é".repeat(9000);
        assert_eq!(read(long.as_bytes()).unwrap(), long);
    }
}
