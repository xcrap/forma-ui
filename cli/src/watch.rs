use crate::scan::{Hints, Template};
use crate::sources::{RECURSIVE_WATCH, WatchPlan};
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{Receiver, RecvTimeoutError, channel};
use std::time::{Duration, Instant, SystemTime};

use notify::{
    Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher, event::ModifyKind,
};

// A name leaves a build only when its last template disappears. Hints cover the five
// selectors whose parent and child can come from different files.
#[derive(Default)]
pub struct Index {
    pub explicit: BTreeSet<String>,
    pub edits: BTreeSet<PathBuf>,
    styles: BTreeMap<String, usize>,
    behaviors: BTreeMap<String, usize>,
    hints: BTreeMap<Hints, usize>,
}

fn count<K: Ord>(counts: &mut BTreeMap<K, usize>, key: K, add: bool) {
    if add {
        *counts.entry(key).or_default() += 1;
    } else {
        let n = counts.get_mut(&key).unwrap();
        *n -= 1;
        if *n == 0 {
            counts.remove(&key);
        }
    }
}

impl Index {
    pub fn new<'a>(
        explicit: BTreeSet<String>,
        templates: impl Iterator<Item = &'a Template>,
    ) -> Self {
        let mut index = Self {
            explicit,
            ..Self::default()
        };
        for template in templates {
            index.update(template, true);
        }
        index
    }

    pub fn update(&mut self, template: &Template, add: bool) {
        for name in &template.styles {
            count(&mut self.styles, name.clone(), add);
        }
        for name in &template.behaviors {
            count(&mut self.behaviors, name.clone(), add);
        }
        count(&mut self.hints, template.hints, add);
    }

    pub fn collect(
        &self,
        names: &mut BTreeSet<String>,
        behaviors: &mut BTreeSet<String>,
        hints: &mut Hints,
    ) {
        names.extend(self.styles.keys().cloned());
        behaviors.extend(self.behaviors.keys().cloned());
        for item in self.hints.keys() {
            hints.merge(item);
        }
    }
}

pub struct Output {
    pub names: BTreeSet<String>,
    pub behaviors: BTreeSet<String>,
    pub css: String,
    pub js: String,
}

/// When a file or a folder was written, how long it is and which one it is. None if it is gone.
type Mark = Option<(SystemTime, u64, u64)>;

fn mark(path: &Path) -> Mark {
    let info = fs::metadata(path).ok()?;
    #[cfg(unix)]
    let id = std::os::unix::fs::MetadataExt::ino(&info);
    #[cfg(not(unix))]
    let id = 0;
    Some((info.modified().ok()?, info.len(), id))
}

const LOOK: Duration = Duration::from_secs(1);

pub struct Changes {
    watcher: RecommendedWatcher,
    events: Receiver<notify::Result<Event>>,
    roots: BTreeMap<PathBuf, RecursiveMode>,
    plan: WatchPlan,
    // Retain names only. Template contents never need to stay in memory.
    pub cached: BTreeMap<PathBuf, Template>,
    pub index: Option<Index>,
    pub output: Option<Output>,
    // The templates of the last build that had any.
    pub matched: Vec<PathBuf>,
    // Keep reporting unknown @source names until the sheet is corrected.
    pub unknown_inline: bool,
    pub absent: Vec<PathBuf>,
    pub closed: BTreeMap<PathBuf, String>,
    // Nothing matched yet.
    pub idle: bool,
    // A busy system tells of a change late, or never. So we look for ourselves now and then.
    marks: BTreeMap<PathBuf, Mark>,
    pause: Duration,
}

/// A path and all that is in it.
fn below<T>(known: &BTreeMap<PathBuf, T>, path: &Path) -> Vec<PathBuf> {
    known
        .range(path.to_owned()..)
        .map(|(key, _)| key)
        .take_while(|key| key.starts_with(path))
        .cloned()
        .collect()
}

fn is_output(path: &Path) -> bool {
    matches!(
        path.file_name().and_then(|name| name.to_str()),
        Some(crate::output::CSS | crate::output::JS)
    )
}

impl Changes {
    pub fn new() -> Result<Self, String> {
        let (sender, events) = channel();
        let watcher = RecommendedWatcher::new(
            move |event| {
                let _ = sender.send(event);
            },
            Config::default().with_follow_symlinks(false),
        )
        .map_err(|e| e.to_string())?;
        Ok(Self {
            watcher,
            events,
            roots: BTreeMap::new(),
            plan: WatchPlan::default(),
            cached: BTreeMap::new(),
            index: None,
            output: None,
            matched: Vec::new(),
            unknown_inline: false,
            absent: Vec::new(),
            closed: BTreeMap::new(),
            idle: false,
            marks: BTreeMap::new(),
            pause: LOOK,
        })
    }

    /// Remember how everything that has been read is now, except what is known already.
    pub fn note(&mut self) {
        let folders = self.cached.keys().filter_map(|file| file.parent());
        let paths = self.plan.entries().chain(folders);
        let now = paths
            .chain(self.cached.keys().map(PathBuf::as_path))
            .collect::<BTreeSet<_>>();
        let mut old = std::mem::take(&mut self.marks);
        self.marks = now
            .into_iter()
            .map(|path| {
                let known = old.remove(path).unwrap_or_else(|| mark(path));
                (path.to_owned(), known)
            })
            .collect();
    }

    /// Whether something has changed that nobody told us about.
    fn look(&mut self) -> bool {
        let start = Instant::now();
        let mut replaced = None;
        let mut marks = std::mem::take(&mut self.marks);
        let changed = marks.iter_mut().any(|(path, old)| {
            let now = mark(path);
            if now == *old {
                return false;
            }
            let was = std::mem::replace(old, now);
            // In a folder only a new template counts. Those that were there have marks of their own.
            if was.zip(now).is_none_or(|(was, now)| was.2 != now.2) {
                replaced = Some(path.clone());
            }
            replaced.is_some() || !path.is_dir() || self.has_new(path)
        });
        self.marks = marks;
        if let Some(path) = replaced {
            self.leave(&path);
        }
        // In a project with very many files it takes longer, and then it looks less often.
        self.pause = LOOK.max(start.elapsed() * 100);
        changed
    }

    // A replacement may have the same path but a new inode. Its old watch no longer receives the
    // next edit.
    fn leave(&mut self, path: &Path) {
        self.roots.retain(|dir, _| {
            if !dir.starts_with(path) {
                return true;
            }
            let _ = self.watcher.unwatch(dir);
            false
        });
    }

    fn has_new(&self, folder: &Path) -> bool {
        fs::read_dir(folder).is_ok_and(|entries| {
            entries.flatten().map(|entry| entry.path()).any(|file| {
                !self.cached.contains_key(&file)
                    && !is_output(&file)
                    && file.is_file()
                    && self.plan.relevant(&file)
            })
        })
    }

    /// What we are told of is read again, so it gets a new mark after that.
    fn forget(&mut self, path: &Path) {
        let gone = below(&self.marks, path);
        for path in gone.iter().map(PathBuf::as_path).chain(path.parent()) {
            self.marks.remove(path);
        }
    }

    pub fn track(&mut self, plan: WatchPlan) -> Result<(), String> {
        // Source roots can overlap. Keep even a nested vendor directory if
        // explicitly requested, but only register one recursive OS watcher.
        let sources = &plan.roots;
        let mode = if RECURSIVE_WATCH {
            RecursiveMode::Recursive
        } else {
            RecursiveMode::NonRecursive
        };
        let mut next: BTreeMap<_, _> = sources
            .iter()
            .filter(|root| {
                !RECURSIVE_WATCH || !root.ancestors().skip(1).any(|p| sources.contains(p))
            })
            .map(|dir| (dir.clone(), mode))
            .collect();
        if cfg!(windows) {
            // ReadDirectoryChangesW can silently drop a deleted root. Its
            // parent still reports the removal, even for an empty directory.
            for dir in sources {
                if next.get(dir) == Some(&RecursiveMode::Recursive)
                    && let Some(parent) = dir.parent()
                {
                    next.entry(parent.to_owned())
                        .or_insert(RecursiveMode::NonRecursive);
                }
            }
        }
        // Removing a recursive parent may also cancel subscriptions below it.
        // Drop obsolete watches before subscribing to newly selected children.
        self.roots.retain(|dir, mode| {
            if next.get(dir) == Some(mode) {
                return true;
            }
            let _ = self.watcher.unwatch(dir);
            false
        });
        for (dir, mode) in next {
            if self.roots.contains_key(&dir) {
                continue;
            }
            self.watcher
                .watch(&dir, mode)
                .map_err(|e| format!("Cannot watch {}: {e}", dir.display()))?;
            self.roots.insert(dir, mode);
        }
        self.plan = plan;
        Ok(())
    }

    pub fn take_index(&mut self) -> Option<Index> {
        self.index.take().filter(|_| !self.plan.inherited_changed())
    }

    pub fn waiting_for_source(&self) -> bool {
        self.plan.missing || self.idle
    }

    /// Whether the templates are gone. If they are still there, a path has a typing mistake,
    /// and an empty build would take the styles away from the site.
    pub fn emptied(&self) -> bool {
        !self.matched.is_empty() && !self.matched.iter().any(|file| file.exists())
    }

    fn relevant(&self, event: &Event) -> bool {
        if event.need_rescan() {
            return true;
        }
        if matches!(event.kind, EventKind::Access(_)) {
            return false;
        }
        event.paths.iter().any(|path| {
            if is_output(path) {
                return false;
            }
            self.plan.relevant(path)
                || self
                    .cached
                    .range(path.clone()..)
                    .next()
                    .is_some_and(|(file, _)| file.starts_with(path))
        })
    }

    // Editors often rename a temporary file over the original. Wait for the
    // complete batch, including events affecting the directory itself.
    pub fn wait(&mut self) -> Result<(), String> {
        self.note();
        let mut deadline = None;
        loop {
            let event = if let Some(end) = deadline {
                if Instant::now() >= end {
                    return Ok(());
                }
                // Keep the full grace period for renames and source changes.
                let quiet = if self.index.is_some() { 20 } else { 55 };
                match self.events.recv_timeout(Duration::from_millis(quiet)) {
                    Ok(event) => event,
                    Err(RecvTimeoutError::Timeout) => return Ok(()),
                    Err(_) => return Err("File watcher disconnected".into()),
                }
            } else {
                match self.events.recv_timeout(self.pause) {
                    Ok(event) => event,
                    Err(RecvTimeoutError::Timeout) => {
                        if self.look() {
                            deadline = Some(Instant::now() + Duration::from_millis(200));
                            self.index = None;
                            self.cached.clear();
                            self.marks.clear();
                        }
                        continue;
                    }
                    Err(_) => return Err("File watcher disconnected".into()),
                }
            };
            let event = event.map_err(|e| e.to_string())?;
            if !self.relevant(&event) {
                continue;
            }
            deadline.get_or_insert_with(|| Instant::now() + Duration::from_millis(200));
            for path in &event.paths {
                self.forget(path);
            }
            if event.need_rescan() {
                self.index = None;
                self.cached.clear();
            } else {
                for path in event.paths {
                    if matches!(
                        event.kind,
                        EventKind::Remove(_) | EventKind::Modify(ModifyKind::Name(_))
                    ) && self.roots.contains_key(&path)
                    {
                        self.leave(&path);
                    }
                    if let Some(index) = &mut self.index {
                        // FSEvents can report a save as Create(File), Metadata and Data,
                        // even when an existing file was written in place.
                        if matches!(
                            event.kind,
                            EventKind::Modify(ModifyKind::Data(_) | ModifyKind::Metadata(_))
                                | EventKind::Create(notify::event::CreateKind::File)
                        ) && self.plan.simple_edit(&path)
                            && (self.cached.contains_key(&path) || index.edits.contains(&path))
                        {
                            if let Some(previous) = self.cached.remove(&path) {
                                index.update(&previous, false);
                            }
                            index.edits.insert(path);
                            continue;
                        }
                        // A single structural event invalidates the shortcut for the whole batch.
                        self.index = None;
                    }
                    if self.cached.remove(&path).is_none() {
                        // A directory can be moved or replaced as a unit.
                        for file in below(&self.cached, &path) {
                            self.cached.remove(&file);
                        }
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn only_a_known_template_edit_can_reuse_the_source_set() {
        use notify::event::{CreateKind, DataChange};

        let dir = tempfile::tempdir().unwrap();
        let base = dir.path().canonicalize().unwrap();
        let input = base.join("views");
        fs::create_dir(&input).unwrap();
        let page = input.join("page.html");
        let other = input.join("other.html");
        let dialog = r#"<dialog data-fui="dialog"></dialog>"#;
        for path in [&page, &other] {
            fs::write(path, dialog).unwrap();
        }
        let mut changes = Changes::new().unwrap();
        // Inject exactly the same notification sequences on all operating systems.
        let (sender, events) = channel();
        changes.events = events;
        let output = base.join("out");
        let opts = crate::Options {
            inputs: vec![input.clone()],
            mode: crate::Mode::Build(output.clone()),
            include: BTreeSet::new(),
            watch: true,
        };
        let library = serde_json::from_slice(include_bytes!("../generated/library.json")).unwrap();
        let rebuild = |changes: &mut Changes| {
            crate::compile(&opts, &library, Some(changes)).unwrap();
            let read = || {
                [crate::output::CSS, crate::output::JS]
                    .map(|file| fs::read(output.join(file)).unwrap())
            };
            let actual = read();
            crate::compile(&opts, &library, None).unwrap();
            assert!(
                read() == actual,
                "incremental output differs from a fresh scan"
            );
        };
        let edit = |path: &PathBuf| {
            sender
                .send(Ok(Event::new(EventKind::Modify(ModifyKind::Data(
                    DataChange::Content,
                )))
                .add_path(path.clone())))
                .unwrap();
        };
        rebuild(&mut changes);
        fs::write(&page, r#"<span data-fui="avatar"></span>"#).unwrap();
        edit(&page);
        edit(&page);
        changes.wait().unwrap();
        assert_eq!(changes.index.as_ref().unwrap().edits.len(), 1);
        // Only CSS changed. The cached script still needs to reach disk.
        fs::remove_file(output.join(crate::output::JS)).unwrap();
        rebuild(&mut changes);
        // The last dialog leaves and a different template supplies the avatar's image.
        fs::write(&other, "<img>").unwrap();
        edit(&other);
        changes.wait().unwrap();
        rebuild(&mut changes);
        // Removing the image changes just the script. Restore the CSS too.
        fs::remove_file(output.join(crate::output::CSS)).unwrap();
        fs::write(&other, "").unwrap();
        edit(&other);
        changes.wait().unwrap();
        rebuild(&mut changes);
        // A structural event in the same batch invalidates even earlier edits.
        fs::write(&page, dialog).unwrap();
        edit(&page);
        let new = input.join("extra.html");
        fs::write(&new, r#"<div data-fui="tabs"></div>"#).unwrap();
        sender
            .send(Ok(
                Event::new(EventKind::Create(CreateKind::File)).add_path(new)
            ))
            .unwrap();
        changes.wait().unwrap();
        assert!(changes.index.is_none());
        rebuild(&mut changes);
    }

    #[test]
    fn nested_watches_follow_a_change_in_source_scope() {
        let dir = tempfile::tempdir().unwrap();
        let base = dir.path().canonicalize().unwrap();
        let nested = base.join("node_modules/widgets");
        fs::create_dir_all(&nested).unwrap();
        let mut changes = Changes::new().unwrap();
        let edit = |file: &str| Event::new(EventKind::Any).add_path(base.join(file));
        let track = |changes: &mut Changes, inputs: &[PathBuf]| {
            let mut plan = WatchPlan::default();
            crate::sources::discover(inputs, &mut plan).unwrap();
            changes.track(plan).unwrap();
        };
        track(&mut changes, std::slice::from_ref(&base));
        assert!(!changes.relevant(&edit("node_modules/widgets/dialog.html")));
        assert!(!changes.relevant(&edit("forma-assets/styles/icons/check.svg")));
        assert!(!changes.relevant(&edit("public/forma.min.js")));
        track(&mut changes, &[base.clone(), nested.clone()]);
        assert!(changes.relevant(&edit("node_modules/widgets/dialog.html")));
        assert!(!changes.relevant(&edit("node_modules/unrelated/page.html")));
        track(&mut changes, std::slice::from_ref(&nested));
        assert!(!changes.relevant(&edit("page.html")));
        assert!(changes.relevant(&edit("node_modules/widgets/dialog.html")));
        assert!(changes.roots.contains_key(&nested));
        assert_eq!(changes.roots.len(), if cfg!(windows) { 2 } else { 1 });
    }

    #[test]
    fn a_change_is_found_when_the_system_says_nothing() {
        let dir = tempfile::tempdir().unwrap();
        let base = dir.path().canonicalize().unwrap();
        let input = base.join("views");
        let page = input.join("page.html");
        let output = base.join("out");
        fs::create_dir(&input).unwrap();
        fs::write(&page, "<p>Words</p>").unwrap();
        let opts = crate::Options {
            inputs: vec![input.clone()],
            mode: crate::Mode::Build(output.clone()),
            include: BTreeSet::new(),
            watch: true,
        };
        let library = serde_json::from_slice(include_bytes!("../generated/library.json")).unwrap();
        let mut changes = Changes::new().unwrap();
        // Nothing is ever sent here.
        let (_sender, events) = channel();
        changes.events = events;
        let build = |changes: &mut Changes| {
            // One that fails has told so, and the watcher goes on.
            let _ = crate::compile(&opts, &library, Some(changes));
            changes.note();
            fs::read_to_string(output.join(crate::output::JS)).unwrap()
        };
        assert!(!build(&mut changes).contains("dialogBehaviors"));

        fs::write(&page, r#"<dialog data-fui="dialog"></dialog>"#).unwrap();
        changes.wait().unwrap();
        assert!(build(&mut changes).contains("dialogBehaviors"));
        // A new template, and one that goes.
        let other = input.join("other.html");
        fs::write(&other, r#"<div data-fui="tabs"></div>"#).unwrap();
        changes.wait().unwrap();
        assert!(build(&mut changes).contains("tabsBehaviors"));
        fs::remove_file(&page).unwrap();
        changes.wait().unwrap();
        assert!(!build(&mut changes).contains("dialogBehaviors"));
        // The whole folder is replaced.
        fs::remove_dir_all(&input).unwrap();
        changes.wait().unwrap();
        build(&mut changes);
        fs::create_dir(&input).unwrap();
        fs::write(&page, r#"<dialog data-fui="dialog"></dialog>"#).unwrap();
        changes.wait().unwrap();
        assert!(build(&mut changes).contains("dialogBehaviors"));

        // Neither its own output nor another file in the folder is a reason to build.
        fs::write(input.join("notes.log"), "Words").unwrap();
        fs::write(input.join(crate::output::CSS), "").unwrap();
        assert!(!changes.look());
        assert!(!changes.look());
    }
}
