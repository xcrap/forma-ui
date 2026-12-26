use crate::scan::Template;
use crate::sources::{RECURSIVE_WATCH, WatchPlan};
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::mpsc::{Receiver, RecvTimeoutError, channel};
use std::time::{Duration, Instant};

use notify::{
    Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher, event::ModifyKind,
};

pub struct Changes {
    watcher: RecommendedWatcher,
    events: Receiver<notify::Result<Event>>,
    roots: BTreeMap<PathBuf, RecursiveMode>,
    plan: WatchPlan,
    // Retain names only. Template contents never need to stay in memory.
    pub cached: BTreeMap<PathBuf, Template>,
    // The templates of the last build that had any.
    pub matched: Vec<PathBuf>,
    pub absent: Vec<PathBuf>,
    pub closed: BTreeMap<PathBuf, String>,
    // Nothing matched yet.
    pub idle: bool,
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
            matched: Vec::new(),
            absent: Vec::new(),
            closed: BTreeMap::new(),
            idle: false,
        })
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
            if matches!(
                path.file_name().and_then(|s| s.to_str()),
                Some(crate::output::CSS | crate::output::JS)
            ) {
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
        let mut deadline = None;
        loop {
            let event = if let Some(end) = deadline {
                if Instant::now() >= end {
                    return Ok(());
                }
                match self.events.recv_timeout(Duration::from_millis(55)) {
                    Ok(event) => event,
                    Err(RecvTimeoutError::Timeout) => return Ok(()),
                    Err(_) => return Err("File watcher disconnected".into()),
                }
            } else {
                self.events.recv().map_err(|e| e.to_string())?
            };
            let event = event.map_err(|e| e.to_string())?;
            if !self.relevant(&event) {
                continue;
            }
            deadline.get_or_insert_with(|| Instant::now() + Duration::from_millis(200));
            if event.need_rescan() {
                self.cached.clear();
            } else {
                for path in event.paths {
                    if matches!(
                        event.kind,
                        EventKind::Remove(_) | EventKind::Modify(ModifyKind::Name(_))
                    ) && self.roots.contains_key(&path)
                    {
                        // A replacement may have the same path but a new inode.
                        // Its old watch no longer receives the next edit.
                        self.roots.retain(|dir, _| {
                            if !dir.starts_with(&path) {
                                return true;
                            }
                            let _ = self.watcher.unwatch(dir);
                            false
                        });
                    }
                    if self.cached.remove(&path).is_none() {
                        // A directory can be moved or replaced as a unit.
                        let descendants = self
                            .cached
                            .range(path.clone()..)
                            .map(|(key, _)| key)
                            .take_while(|key| key.starts_with(&path))
                            .cloned()
                            .collect::<Vec<_>>();
                        for file in descendants {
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
}
