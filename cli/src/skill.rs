use serde_json::json;
use std::fs;
use std::io::{self, Write};
use std::path::Path;
use tempfile::NamedTempFile;

const SKILL: &str = include_str!("../../skills/forma-ui/SKILL.md");
const HELP: &str = "fui skill [install [--claude]] [--json]
  Show the optional Forma UI skill. Only install writes a file.
  Install in .agents/skills/forma-ui, or .claude/skills/forma-ui with --claude.
  Existing project instructions and edited skills are left alone.";

fn install(path: &Path) -> io::Result<bool> {
    let dir = path.parent().unwrap();
    // Check each parent before descending. A project may link its skills to a shared directory.
    let mut current = std::path::PathBuf::new();
    for part in dir {
        current.push(part);
        match fs::create_dir(&current) {
            Ok(()) => (),
            Err(e)
                if e.kind() == io::ErrorKind::AlreadyExists
                    && fs::symlink_metadata(&current)?.is_dir() => {}
            Err(e) => return Err(e),
        }
    }
    match fs::symlink_metadata(path) {
        Ok(meta) if meta.is_file() && fs::read(path)? == SKILL.as_bytes() => return Ok(false),
        Ok(_) => {
            return Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "Refusing to overwrite an existing skill. Run fui skill to review the new instructions.",
            ));
        }
        Err(e) if e.kind() == io::ErrorKind::NotFound => (),
        Err(e) => return Err(e),
    }
    let mut temp = NamedTempFile::new_in(dir)?;
    temp.write_all(SKILL.as_bytes())?;
    temp.persist_noclobber(path).map_err(|e| e.error)?;
    Ok(true)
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
                println!(
                    "{}",
                    crate::help_text(HELP, args.iter().any(|arg| arg == "--json"))
                );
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
            println!("{}", json!({"schemaVersion":1,"content":SKILL}));
        } else {
            print!("{SKILL}");
        }
        return Ok(());
    }
    let path = if claude {
        ".claude/skills/forma-ui/SKILL.md"
    } else {
        ".agents/skills/forma-ui/SKILL.md"
    };
    let created = install(Path::new(path)).map_err(|e| format!("Cannot install {path}: {e}"))?;
    if structured {
        println!(
            "{}",
            json!({"schemaVersion":1,"path":path,"created":created})
        );
    } else {
        println!(
            "{} {path}",
            if created {
                "Installed"
            } else {
                "Already installed at"
            }
        );
    }
    Ok(())
}
