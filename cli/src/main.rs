mod javascript;
mod output;
mod scan;
mod sources;
mod styles;
mod watch;

use serde_json::Value;
use std::collections::BTreeSet;
use std::env;
use std::path::PathBuf;
use std::process::ExitCode;
use std::time::Instant;

const HELP: &str = r#"Forma UI
  fui build -i <source> -o <directory> [--watch] [--include dialog,toast]

  -i, --input     Tailwind CSS entry, template, directory or quoted glob. Repeat to combine.
  -o, --output    Write forma.min.css, forma.min.js and referenced assets here.
  -w, --watch     Rebuild on changes, additions and deletions.
      --include   Keep components whose names come from a CMS or runtime expression.
  -v, --version   Show this build's version.
  -h, --help      Show this help.

  fui build -i ./sources/styles.css -o ./public/
  fui build -i "./templates/**/*.html" -o ./dist/ --watch

Tailwind inputs tell Forma where to look. Keep your normal Tailwind build for utilities."#;

struct Options {
    inputs: Vec<PathBuf>,
    output: PathBuf,
    include: BTreeSet<String>,
    watch: bool,
}

impl Options {
    fn parse() -> Result<Option<Self>, String> {
        let mut args = env::args_os().skip(1);
        let first = args.next();
        match first.as_deref().and_then(|v| v.to_str()) {
            Some("-v" | "--version") => {
                println!("fui {}", env!("CARGO_PKG_VERSION"));
                return Ok(None);
            }
            Some("build") => (),
            None | Some("-h" | "--help" | "help") => {
                println!("{HELP}");
                return Ok(None);
            }
            _ => return Err("Unknown command. Run fui --help.".into()),
        }
        let mut inputs = Vec::new();
        let mut output = None;
        let mut include = BTreeSet::new();
        let mut watch = false;
        while let Some(flag) = args.next() {
            let option = flag.to_string_lossy();
            let mut value = || {
                args.next()
                    .filter(|v| !v.is_empty() && !v.to_string_lossy().starts_with('-'))
                    .ok_or_else(|| format!("Missing value for {option}"))
            };
            match option.as_ref() {
                "-i" | "--input" => inputs.push(PathBuf::from(value()?)),
                "-o" | "--output" if output.is_none() => output = Some(PathBuf::from(value()?)),
                "-o" | "--output" => return Err("Use only one output directory per build.".into()),
                "-w" | "--watch" => watch = true,
                "--include" => {
                    for name in value()?.to_string_lossy().split(',').map(str::trim) {
                        if name.is_empty()
                            || !name
                                .bytes()
                                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-')
                        {
                            return Err("Use component names such as --include dialog,toast".into());
                        }
                        include.insert(name.to_string());
                    }
                }
                "-h" | "--help" => {
                    println!("{HELP}");
                    return Ok(None);
                }
                _ => return Err(format!("Unknown option {option}. Run fui --help.")),
            }
        }
        if inputs.is_empty() {
            return Err("Specify a stylesheet or templates with -i.".into());
        }
        let output = output.ok_or("Specify an output directory with -o.")?;
        Ok(Some(Self {
            inputs,
            output,
            include,
            watch,
        }))
    }
}

fn build(
    opts: &Options,
    library: &Value,
    mut changes: Option<&mut watch::Changes>,
) -> Result<(), String> {
    let started = Instant::now();
    let (mut files, includes, roots) = sources::discover(&opts.inputs)?;
    files.retain(|file| {
        !matches!(
            file.file_name().and_then(|f| f.to_str()),
            Some(output::JS | output::CSS)
        )
    });
    let known = |name: &String| {
        library["components"]
            .as_array()
            .unwrap()
            .iter()
            .any(|entry| entry == name.as_str())
    };
    for name in &opts.include {
        if !known(name) {
            return Err(format!(
                "Unknown component '{name}' in --include. Use its data-fui name."
            ));
        }
    }
    let mut explicit = opts.include.clone();
    for name in includes {
        if known(&name) {
            explicit.insert(name);
        } else {
            eprintln!("fui: skipped unknown component 'fui-{name}' in @source inline.");
        }
    }
    if files.is_empty() && explicit.is_empty() && !opts.watch {
        return Err(
            "No templates matched. Check the -i path or @source rules in your stylesheet.".into(),
        );
    }
    if let Some(watch) = &mut changes {
        watch.track(roots)?;
        watch
            .cached
            .retain(|file, _| files.binary_search(file).is_ok());
    }
    let mut names = explicit.clone();
    if explicit.contains("tips") || explicit.contains("copy") {
        names.insert("tooltip".into());
    }
    if explicit.contains("copy") {
        names.insert("button".into());
    }
    let mut behaviors = explicit.clone();
    let mut hints = scan::Hints::default();
    let count = files.len();
    for file in files {
        let read = || scan::Template::read(&file, &library["parts"], explicit.is_empty());
        let once;
        let scanned = if let Some(watch) = &mut changes {
            use std::collections::btree_map::Entry;
            match watch.cached.entry(file.clone()) {
                Entry::Occupied(entry) => entry.into_mut(),
                Entry::Vacant(entry) => entry.insert(read()?),
            }
        } else {
            once = read()?;
            &once
        };
        names.extend(scanned.styles.iter().cloned());
        behaviors.extend(scanned.behaviors.iter().cloned());
        hints.merge(&scanned.hints);
    }
    hints.apply(&mut behaviors, &explicit);
    let names = styles::expand(library, names);
    let css = styles::generate(library, &names);
    let js = javascript::bundle(&library["scripts"], &behaviors)?;
    let [css_bytes, js_bytes] = output::publish(&opts.output, &css, &js)?;
    let files_label = if count == 1 { "file" } else { "files" };
    let static_note = if js.is_empty() {
        " No JavaScript required."
    } else {
        ""
    };
    println!(
        "Built {} in {} ms from {count} {files_label}. CSS {css_bytes} bytes, JS {js_bytes} bytes.{static_note}",
        opts.output.display(),
        started.elapsed().as_millis()
    );
    Ok(())
}

fn run() -> Result<(), String> {
    let Some(opts) = Options::parse()? else {
        return Ok(());
    };
    let library: Value = serde_json::from_slice(include_bytes!("../generated/library.json"))
        .map_err(|e| format!("Invalid embedded library: {e}"))?;
    if !opts.watch {
        return build(&opts, &library, None);
    }
    let mut watcher = watch::Changes::new()?;
    build(&opts, &library, Some(&mut watcher))?;
    println!("Watching for changes. Press Ctrl+C to stop.");
    loop {
        watcher.wait()?;
        if let Err(error) = build(&opts, &library, Some(&mut watcher)) {
            eprintln!("fui: {error}");
        }
    }
}

fn main() -> ExitCode {
    if let Err(error) = run() {
        eprintln!("fui: {error}");
        ExitCode::FAILURE
    } else {
        ExitCode::SUCCESS
    }
}
