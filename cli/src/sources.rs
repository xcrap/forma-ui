//! Resolve files relative to the sheet that names them. A site and an admin
//! sheet can point into the same tree without inheriting each other's scopes.
use globset::{GlobBuilder, GlobMatcher};
use regex::Regex;
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::LazyLock;
use walkdir::WalkDir;

/// Preserve the location of each component requested by a stylesheet.
type Includes = BTreeMap<String, (PathBuf, usize)>;

// FSEvents and ReadDirectoryChangesW handle whole trees natively. On Linux
// notify emulates that with a separate walk into every ignored dependency.
pub(crate) const RECURSIVE_WATCH: bool = cfg!(any(target_os = "macos", windows));

fn template(path: &Path, explicit_type: bool) -> bool {
    static FILE: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
        r"(?i)\.(?:[cm]?[jt]sx?|html?|php\d*|phtml|twig|liquid|vue|svelte|astro|ejs|erb|hbs|njk|mdx?|jinja2?|razor|cshtml|tpl|mustache|handlebars|blade|heex|haml|pug|edge|gohtml|templ|tmpl|j2|latte)$"
    ).unwrap()
    });
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    (explicit_type || FILE.is_match(&name))
        && !name.ends_with(".min.js")
        && !name.ends_with(".min.mjs")
}

fn ignored(path: &Path) -> bool {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    name.starts_with('.')
        || matches!(
            name.as_ref(),
            "dist" | "build" | "coverage" | "node_modules" | "vendor" | "forma-assets" | "target"
        )
}

fn canonical(path: &Path) -> Result<PathBuf, String> {
    path.canonicalize()
        .map_err(|error| format!("{}: {error}", path.display()))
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

struct Source {
    base: PathBuf,
    pattern: Option<GlobMatcher>,
    explicit_type: bool,
    depth: usize,
}

impl Source {
    fn new(path: &Path) -> Result<Self, String> {
        // Keep the literal prefix out of the glob. This also handles projects
        // inside directories containing spaces or square brackets.
        if path.exists() {
            if path.is_symlink() {
                return Err(format!(
                    "{} is a symbolic link. Use its target instead.",
                    path.display()
                ));
            }
            return Ok(Self {
                base: canonical(path)?,
                pattern: None,
                explicit_type: false,
                depth: usize::MAX,
            });
        }
        let (base, rest) = prefix(path);
        let suffix = rest.to_string_lossy().replace('\\', "/");
        if !suffix.contains(WILDCARD) || base.is_symlink() {
            return Err(format!("Source not found: {}", path.display()));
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
            base: canonical(base)?,
            pattern: Some(glob.compile_matcher()),
            explicit_type: EXTENSION.is_match(&suffix),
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

    fn collect(
        &self,
        exclude: &[Source],
        files: &mut BTreeSet<PathBuf>,
        roots: &mut BTreeSet<PathBuf>,
    ) -> Result<(), String> {
        let entries = WalkDir::new(&self.base)
            .follow_root_links(false)
            .max_depth(self.depth)
            .into_iter()
            .filter_entry(|entry| {
                (entry.depth() == 0 || !ignored(entry.path()))
                    && !exclude.iter().any(|source| source.matches(entry.path()))
            });
        for entry in entries {
            let entry = entry.map_err(|error| error.to_string())?;
            if !RECURSIVE_WATCH && entry.file_type().is_dir() && entry.depth() < self.depth {
                // Include empty directories too so the first new template is noticed.
                roots.insert(entry.into_path());
                continue;
            }
            if entry.file_type().is_file()
                && (entry.depth() == 0 || template(entry.path(), self.explicit_type))
                && self.matches(entry.path())
            {
                files.insert(entry.into_path());
            }
        }
        Ok(())
    }
}

#[derive(Default)]
struct Sheet {
    sources: Vec<Source>,
    excludes: Vec<Source>,
    include: Includes,
    sheets: BTreeSet<PathBuf>,
    implicit: bool,
}

// Build the watch plan as we resolve paths. Even an unsuccessful discovery
// must leave the entry sheets and the first missing path observable.
#[derive(Default)]
pub struct WatchPlan {
    pub roots: BTreeSet<PathBuf>,
    exact: BTreeSet<PathBuf>,
    scopes: Vec<Sheet>,
    pub missing: bool,
}

impl WatchPlan {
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

    fn source(&mut self, path: &Path) -> Result<Source, String> {
        let source = match Source::new(path) {
            Ok(source) => source,
            Err(error) => {
                if !path.exists() && !prefix(path).1.to_string_lossy().contains(WILDCARD) {
                    self.pending(path)?;
                    self.missing = true;
                }
                return Err(error);
            }
        };
        if source.depth == 0 {
            self.pending(path)?;
        } else if source.base.is_file() {
            self.exact.insert(source.base.clone());
            self.roots.insert(source.base.parent().unwrap().to_owned());
        } else {
            self.roots.insert(source.base.clone());
        }
        Ok(source)
    }

    pub fn relevant(&self, path: &Path) -> bool {
        if self.exact.contains(path) || self.roots.contains(path) {
            return true;
        }
        self.scopes.iter().any(|sheet| {
            sheet.sources.iter().any(|source| {
                let Ok(tail) = path.strip_prefix(&source.base) else {
                    return false;
                };
                if tail.components().count() > source.depth
                    || path
                        .ancestors()
                        .take_while(|p| *p != source.base)
                        .any(|p| ignored(p) || sheet.excludes.iter().any(|s| s.matches(p)))
                {
                    return false;
                }
                // A new directory may arrive fully populated via rename.
                (source.matches(path) && template(path, source.explicit_type))
                    || (tail.components().count() < source.depth && path.is_dir())
            })
        })
    }
}

impl Sheet {
    fn read(&mut self, input: &Path, plan: &mut WatchPlan) -> Result<(), String> {
        let file = canonical(input)?;
        if !self.sheets.insert(file.clone()) {
            return Ok(());
        }
        let dir = file.parent().unwrap();
        plan.roots.insert(dir.to_owned());
        plan.exact.insert(file.clone());
        let css =
            fs::read_to_string(&file).map_err(|error| format!("{}: {error}", file.display()))?;
        // Skip comments and strings as whole tokens so commented @source rules
        // and example text in CSS content do not opt files into the build.
        static TOKEN: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(
            r#"(?is)/\*.*?\*/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@source\s+(not\s+)?(inline\s*\(\s*)?["']([^"']+)["']|@import\s+["']([^"']+)["']([^;]*)"#
        ).unwrap()
        });
        static BASE: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r#"\bsource\(\s*(?:["']([^"']+)["']|none)\s*\)"#).unwrap());

        let (mut offset, mut line) = (0, 1);
        for token in TOKEN.captures_iter(&css) {
            if let Some(value) = token.get(3) {
                let negative = token.get(1).is_some();
                if token.get(2).is_some() {
                    if !negative {
                        line += css[offset..value.start()].matches('\n').count();
                        offset = value.start();
                        for (index, row) in value.as_str().lines().enumerate() {
                            for name in row
                                .split_whitespace()
                                .filter_map(|s| s.strip_prefix("fui-"))
                            {
                                if !name.is_empty() {
                                    self.include
                                        .entry(name.into())
                                        .or_insert_with(|| (file.clone(), line + index));
                                }
                            }
                        }
                    }
                } else {
                    let path = dir.join(value.as_str());
                    if negative {
                        if path.exists() || value.as_str().contains(WILDCARD) {
                            self.excludes.push(Source::new(&path)?);
                        }
                    } else {
                        self.sources.push(plan.source(&path)?)
                    }
                }
            } else if let Some(import) = token.get(4) {
                let import = import.as_str();
                if matches!(
                    import,
                    "tailwindcss" | "tailwindcss/utilities" | "tailwindcss/utilities.css"
                ) {
                    match BASE.captures(&token[5]) {
                        Some(source) => {
                            if let Some(base) = source.get(1) {
                                self.sources.push(plan.source(&dir.join(base.as_str()))?);
                            }
                        }
                        None => self.implicit = true,
                    }
                } else if import.starts_with('.')
                    && import.ends_with(".css")
                    && !Path::new(import).iter().any(|part| part == "node_modules")
                {
                    let other = dir.join(import);
                    if other.is_file() && !other.is_symlink() {
                        self.read(&other, plan)?;
                    } else if !other.exists() {
                        plan.pending(&other)?;
                    }
                }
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
            sheet.read(input, plan)?;
            // Explicit paths define this entry's scope. Without any, use the
            // invocation directory for a normal Tailwind import.
            if sheet.sources.is_empty() && sheet.implicit {
                sheet.sources.push(plan.source(Path::new("."))?);
            }
            include.append(&mut sheet.include);
        } else {
            sheet.sources.push(plan.source(input)?);
        }
        for source in &sheet.sources {
            source.collect(&sheet.excludes, &mut files, &mut plan.roots)?;
        }
        plan.scopes.push(sheet);
    }
    Ok((files.into_iter().collect(), include))
}

#[cfg(test)]
mod tests {
    use super::*;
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
            @source inline("fui-dialog text-sm fui-toast");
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
        assert_eq!(names.into_keys().collect::<Vec<_>>(), ["dialog", "toast"]);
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
        write(root, "views/vendor/third.php", "");
        write(root, "views/.git/hidden.html", "");
        #[cfg(unix)]
        std::os::unix::fs::symlink(root, root.join("views/alias")).unwrap();
        let glob = root.join("views/**/*.{html,php}");
        let directory = root.join("views");
        assert_eq!(
            discover(&[glob.clone(), directory]).unwrap().0,
            [page.clone(), nested.clone()]
        );
        assert_eq!(discover(&[glob]).unwrap().0, [page, nested]);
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
    fn explicitly_requested_custom_templates() {
        let dir = tempdir().unwrap();
        let root = canonical(dir.path()).unwrap();
        let page = write(&root, "views/one.custom", "");
        let other = write(&root, "views/deep/two.php", "");
        write(&root, "views/site.min.js", "");
        write(&root, "views/photo.png", "");
        assert_eq!(
            discover(&[root.join("views/**/*")]).unwrap().0,
            std::slice::from_ref(&other)
        );
        assert_eq!(
            discover(&[root.join("views/**/*.{custom,js,php}")])
                .unwrap()
                .0,
            [other, page]
        );
    }
}
