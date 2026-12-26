use crate::output::{hash, stage};
use crate::print;
use serde_json::json;
use std::fs;
use std::io;
use std::path::{Component, Path};

const SKILL: &str = include_str!("../../skills/forma-ui/SKILL.md");
const RELEASED: u64 = 0x2666e12a83f13279;
const HELP: &str = "fui skill [install [--claude]] [--json]
  Show the optional Forma UI skill. Only install writes a file.
  Install in .agents/skills/forma-ui, or .claude/skills/forma-ui with --claude.
  Existing project instructions and edited skills are left alone.";

/// Whether this is a skill as some version of fui wrote it, so a newer one can replace it.
/// Its last line holds the hash of the text before it. Version 0.1.0 had no such line.
fn untouched(text: &str) -> bool {
    let (body, mark) = text.trim_end().rsplit_once('\n').unwrap_or_default();
    mark == stamp(body) || hash(text) == RELEASED
}

fn stamp(body: &str) -> String {
    format!("<!-- fui {:016x} -->", hash(body))
}

#[derive(Clone, Copy, PartialEq)]
enum Change {
    Created,
    Updated,
    Nothing,
}

fn install(path: &Path) -> io::Result<Change> {
    let dir = path.parent().unwrap();
    // Check each parent before descending. A project may link its skills to a shared directory.
    let mut current = std::path::PathBuf::new();
    for part in dir.components() {
        current.push(part);
        // Windows refuses to create the root of a drive, even one that is there.
        if matches!(part, Component::Prefix(_) | Component::RootDir) {
            continue;
        }
        match fs::create_dir(&current) {
            Ok(()) => (),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {
                let kind = fs::symlink_metadata(&current)?.file_type();
                if !kind.is_dir() {
                    let what = if kind.is_symlink() {
                        "a link. Install the skill in the project that it leads to"
                    } else {
                        "not a directory"
                    };
                    let what = format!("{} is {what}.", current.display());
                    return Err(io::Error::new(io::ErrorKind::AlreadyExists, what));
                }
            }
            Err(e) => return Err(e),
        }
    }
    let mut change = Change::Created;
    match fs::symlink_metadata(path) {
        Ok(meta) => {
            let old = if meta.is_file() {
                fs::read(path)?
            } else {
                Vec::new()
            };
            let old = String::from_utf8_lossy(&old).replace("\r\n", "\n");
            if old == SKILL {
                return Ok(Change::Nothing);
            }
            if !untouched(&old) {
                return Err(io::Error::new(
                    io::ErrorKind::AlreadyExists,
                    "Refusing to overwrite an existing skill. Run fui skill to review the new instructions.",
                ));
            }
            change = Change::Updated;
        }
        Err(e) if e.kind() == io::ErrorKind::NotFound => (),
        Err(e) => return Err(e),
    }
    let temp = stage(path, SKILL.as_bytes())?;
    if change == Change::Updated {
        temp.persist(path)
    } else {
        temp.persist_noclobber(path)
    }
    .map_err(|e| e.error)?;
    Ok(change)
}

pub fn run(args: &[String]) -> Result<(), String> {
    let mut write = false;
    let mut claude = false;
    let mut structured = false;
    for arg in args {
        match arg.as_str() {
            "install" if !write => write = true,
            "--claude" if !claude => claude = true,
            "--json" if !structured => structured = true,
            "--help" | "-h" => {
                let structured = args.iter().any(|arg| arg == "--json");
                print(crate::help_text(HELP, structured))?;
                return Ok(());
            }
            _ => return Err(format!("Unexpected argument {arg}. Run fui skill --help.")),
        }
    }
    if !write {
        if claude {
            return Err("Use fui skill install --claude for Claude Code.".into());
        }
        if structured {
            let answer = json!({"schemaVersion":1,"content":SKILL});
            print(format!("{answer}\n"))?;
        } else {
            print(SKILL)?;
        }
        return Ok(());
    }
    let path = if claude {
        ".claude/skills/forma-ui/SKILL.md"
    } else {
        ".agents/skills/forma-ui/SKILL.md"
    };
    let change = install(Path::new(path)).map_err(|e| format!("Cannot install {path}: {e}"))?;
    if structured {
        let (created, updated) = (change == Change::Created, change == Change::Updated);
        let answer = json!({"schemaVersion":1,"path":path,"created":created,"updated":updated});
        print(format!("{answer}\n"))?;
    } else {
        let done = match change {
            Change::Created => "Installed",
            Change::Updated => "Updated",
            Change::Nothing => "Already installed at",
        };
        print(format!("{done} {path}\n"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_skill_ends_with_the_hash_of_its_text() {
        let (body, mark) = SKILL.trim_end().rsplit_once('\n').unwrap();
        assert_eq!(
            mark,
            stamp(body),
            "SKILL.md has changed: make this its last line"
        );
    }

    #[test]
    fn replaces_only_what_it_wrote_itself() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        let path = root.join("skills/forma-ui/SKILL.md");
        assert!(install(&path).unwrap() == Change::Created);
        assert!(install(&path).unwrap() == Change::Nothing);
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = fs::metadata(&path).unwrap().permissions().mode();
            assert_eq!(mode & 0o777, 0o644);
        }
        fs::write(&path, SKILL.replace('\n', "\r\n")).unwrap();
        assert!(install(&path).unwrap() == Change::Nothing);
        let older = "# An older skill";
        fs::write(&path, format!("{older}\n{}\n", stamp(older))).unwrap();
        assert!(install(&path).unwrap() == Change::Updated);
        assert_eq!(fs::read_to_string(&path).unwrap(), SKILL);
        let edited = SKILL.replacen('a', "b", 1);
        fs::write(&path, &edited).unwrap();
        assert!(install(&path).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), edited);
    }
}
