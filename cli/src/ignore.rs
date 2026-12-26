//! The rules of .gitignore files. A scan of the whole project follows them, as Tailwind does.
use globset::{GlobBuilder, GlobMatcher};
use std::fs;
use std::path::{Path, PathBuf};

struct Rule {
    base: PathBuf,
    pattern: GlobMatcher,
    folders: bool,
    // After "!": read it again.
    again: bool,
}

#[derive(Default)]
pub struct Ignore {
    rules: Vec<Rule>,
}

fn rule(base: &Path, line: &str) -> Option<Rule> {
    let mut line = line.trim_end_matches('\r');
    if !line.ends_with("\\ ") {
        line = line.trim_end();
    }
    if line.is_empty() || line.starts_with('#') {
        return None;
    }
    let again = line.starts_with('!');
    let line = line.strip_prefix('!').unwrap_or(line);
    let folders = line.ends_with('/');
    let line = line.strip_suffix('/').unwrap_or(line);
    // A slash ties a pattern to this folder. Without one it counts at every level.
    let pattern = match line.strip_prefix('/') {
        Some(rest) => rest.to_owned(),
        None if line.contains('/') => line.to_owned(),
        None => format!("**/{line}"),
    };
    let pattern = GlobBuilder::new(&pattern)
        .literal_separator(true)
        .backslash_escape(true)
        .build()
        .ok()?
        .compile_matcher();
    Some(Rule {
        base: base.to_owned(),
        pattern,
        folders,
        again,
    })
}

// A project can be one folder inside a repository. Its parents are outside
// the watched tree. Include absent files and the boundary in the snapshot.
pub type Parents = Vec<(PathBuf, Vec<u8>)>;

pub fn parents(project: &Path) -> Parents {
    let mut above = Vec::new();
    let mut dir = project;
    while !dir.join(".git").exists() {
        let Some(parent) = dir.parent() else { break };
        let bytes = fs::read(parent.join(".gitignore")).unwrap_or_default();
        above.push((parent.to_owned(), bytes));
        dir = parent;
    }
    above
}

impl Ignore {
    fn add(&mut self, dir: &Path, bytes: &[u8]) {
        let text = String::from_utf8_lossy(bytes);
        let lines = text.trim_start_matches('\u{feff}').lines();
        self.rules.extend(lines.filter_map(|line| rule(dir, line)));
    }

    pub fn inherit(&mut self, parents: &Parents) {
        for (dir, bytes) in parents.iter().rev() {
            self.add(dir, bytes);
        }
    }

    /// Goes into a folder of the project. Give the result to `leave` afterwards.
    pub fn enter(&mut self, dir: &Path, project: bool) -> usize {
        let before = self.rules.len();
        if project {
            self.add(dir, &fs::read(dir.join(".gitignore")).unwrap_or_default());
        }
        before
    }

    /// Takes the rules of a folder away again.
    pub fn leave(&mut self, before: usize) -> Self {
        Self {
            rules: self.rules.split_off(before),
        }
    }

    /// Remembers rules for a watcher, those of deeper folders last.
    pub fn keep(&mut self, other: Self) {
        self.rules.extend(other.rules);
        self.rules.sort_by(|a, b| a.base.cmp(&b.base));
    }

    /// The last rule that fits decides, and those of a deeper folder come later.
    pub fn covers(&self, path: &Path, folder: bool) -> bool {
        self.rules
            .iter()
            .rev()
            .find(|rule| {
                (folder || !rule.folders)
                    && path
                        .strip_prefix(&rule.base)
                        .is_ok_and(|tail| rule.pattern.is_match(tail))
            })
            .is_some_and(|rule| !rule.again)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn patterns_mean_what_they_mean_to_git() {
        let base = Path::new("project");
        for (line, hits, misses) in [
            ("gen", &["gen", "a/gen"][..], &["gen.php", "agen"][..]),
            ("/gen", &["gen"], &["a/gen"]),
            ("a/*.php  ", &["a/b.php"], &["x/a/b.php", "a/b/c.php"]),
            ("a/**/b", &["a/b", "a/x/y/b"], &["b"]),
            ("**/a/b", &["a/b", "x/a/b"], &["b"]),
            ("a/**", &["a/b", "a/b/c"], &["a", "b/a/c"]),
            ("[!a-c]?.php", &["xy.php", "q/zz.php"], &["ab.php", "x.php"]),
            ("\\#a", &["#a"], &["a"]),
            ("\\!a", &["!a"], &["a"]),
            ("a\\ ", &["a "], &["a"]),
        ] {
            let ignore = Ignore {
                rules: rule(base, line).into_iter().collect(),
            };
            for (paths, expected) in [(hits, true), (misses, false)] {
                for path in paths {
                    let covered = ignore.covers(&base.join(path), false);
                    assert_eq!(covered, expected, "{line} on {path}");
                }
            }
        }
        assert!(rule(base, "# note").is_none() && rule(base, "  ").is_none());
        let folders = Ignore {
            rules: rule(base, "logs/").into_iter().collect(),
        };
        assert!(folders.covers(&base.join("x/logs"), true));
        assert!(!folders.covers(&base.join("x/logs"), false));
    }
}
