mod catalog;
mod check;
mod javascript;
mod output;
mod scan;
mod skill;
mod sources;
mod styles;
mod watch;

use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use std::env;
use std::ffi::OsString;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

const HELP: &str = r#"Forma UI
  fui build -i <source> -o <directory> [--watch] [--include dialog,toast]
  fui check -i <source> [--include dialog,toast] [--json]
  fui search <query> [--json]
  fui docs <component|guide> [--format html|tailwind|react] [--example name] [--code | --json]
  fui info [--json]
  fui skill [install [--claude]] [--json]

  -i, --input     Tailwind CSS entry, template, directory or quoted glob. Repeat to combine.
  -o, --output    Write forma.min.css, forma.min.js and referenced assets here.
  -w, --watch     Rebuild on changes, additions and deletions.
      --include   Keep components whose names come from a CMS or runtime expression.
      --json      Machine-readable results for check, search, docs, info, skill and help.
  -v, --version   Show this build's version.
  -h, --help      Show this help.

  fui build -i ./sources/styles.css -o ./public/
  fui build -i "./templates/**/*.html" -o ./dist/ --watch
  fui search "confirm delete"
  fui docs alert-dialog --format html --code
  fui check -i ./sources/styles.css --json

Check reads the build inputs without writing files. Exit 0 means no errors, 1 means
invalid markup and 2 means invalid arguments or unreadable inputs. Warnings are advisory.
Use fui skill to read the optional agent instructions or install them for this project.
Tailwind inputs tell Forma where to look. Keep your normal Tailwind build for utilities."#;

fn help_text(message: &str, structured: bool) -> String {
    if structured {
        json!({"schemaVersion": 1, "help": message}).to_string()
    } else {
        message.to_string()
    }
}

enum Mode {
    Build(PathBuf),
    Check { json: bool },
}

struct Options {
    inputs: Vec<PathBuf>,
    mode: Mode,
    include: BTreeSet<String>,
    watch: bool,
}

impl Options {
    fn parse(args: &[OsString], check: bool) -> Result<Option<Self>, String> {
        if args.iter().any(|arg| arg == "--help" || arg == "-h") {
            println!(
                "{}",
                help_text(HELP, args.iter().any(|arg| arg == "--json"))
            );
            return Ok(None);
        }
        let mut args = args.iter();
        let mut inputs = Vec::new();
        let mut output = None;
        let mut include = BTreeSet::new();
        let mut watch = false;
        let mut json = false;
        while let Some(flag) = args.next() {
            let option = flag.to_string_lossy();
            let mut value = || {
                args.next()
                    .filter(|v| !v.is_empty() && !v.to_string_lossy().starts_with('-'))
                    .ok_or_else(|| format!("Missing value for {option}"))
            };
            match option.as_ref() {
                "-i" | "--input" => inputs.push(PathBuf::from(value()?)),
                "-o" | "--output" | "-w" | "--watch" if check => {
                    return Err(format!("fui check is read only. Remove {option}."));
                }
                "--json" if check => json = true,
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
                _ => return Err(format!("Unknown option {option}. Run fui --help.")),
            }
        }
        if inputs.is_empty() {
            return Err("Specify a stylesheet or templates with -i.".into());
        }
        let mode = if check {
            Mode::Check { json }
        } else {
            Mode::Build(output.ok_or("Specify an output directory with -o.")?)
        };
        Ok(Some(Self {
            inputs,
            mode,
            include,
            watch,
        }))
    }
}

/// Most of the time goes to waiting for the disk, so read files side by side. The
/// results keep the order of the files.
fn parallel<T: Send>(files: &[PathBuf], work: impl Fn(&Path) -> T + Sync) -> Vec<T> {
    let threads = std::thread::available_parallelism()
        .map_or(1, |count| count.get())
        .min(8)
        .min(files.len() / 16 + 1);
    let next = AtomicUsize::new(0);
    let run = || {
        let mut done = Vec::new();
        loop {
            let index = next.fetch_add(1, Ordering::Relaxed);
            let Some(file) = files.get(index) else {
                return done;
            };
            done.push((index, work(file)));
        }
    };
    let mut results = std::thread::scope(|scope| {
        let threads: Vec<_> = (1..threads).map(|_| scope.spawn(run)).collect();
        let mut results = run();
        for thread in threads {
            results.extend(thread.join().unwrap());
        }
        results
    });
    results.sort_unstable_by_key(|(index, _)| *index);
    results.into_iter().map(|(_, result)| result).collect()
}

fn compile(
    opts: &Options,
    library: &Value,
    mut changes: Option<&mut watch::Changes>,
) -> Result<ExitCode, String> {
    let started = Instant::now();
    let mut report = match opts.mode {
        Mode::Check { json } => Some(check::Report::new(library, json)),
        Mode::Build(_) => None,
    };
    let mut plan = sources::WatchPlan::default();
    let discovered = sources::discover(&opts.inputs, &mut plan);
    let templated = plan.has_sources();
    if let Some(watch) = &mut changes {
        if discovered.is_err() {
            // Some sources may be out of scope until discovery succeeds again.
            watch.cached.clear();
        }
        watch.track(plan)?;
    }
    let (mut files, includes) = discovered?;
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
    for (name, (file, line)) in includes {
        if known(&name) {
            explicit.insert(name);
        } else if let Some(report) = &mut report {
            report.unknown_inline(&file, line, &name);
        } else {
            eprintln!("fui: skipped unknown component 'fui-{name}' in @source inline.");
        }
    }
    if files.is_empty()
        && explicit.is_empty()
        && !opts.watch
        && report.as_ref().is_none_or(|r| r.is_empty())
    {
        return Err(
            "No templates matched. Check the -i path or @source rules in your stylesheet.".into(),
        );
    }
    if let Some(watch) = &mut changes {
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
    let count = files.len();
    let mut once = BTreeMap::new();
    let templates = match changes {
        Some(watch) => &mut watch.cached,
        None => &mut once,
    };
    files.retain(|file| !templates.contains_key(file));
    let parts = &library["parts"];
    let scanned = parallel(&files, |file| {
        let text = sources::text(file)?;
        let text = scan::active(&text, file);
        let template = scan::Template::parse(&text, parts);
        let unnamed: &[usize] = if explicit.is_empty() {
            &template.unnamed
        } else {
            &[]
        };
        let issues = match &report {
            Some(report) => report.check(file, &text, unnamed),
            None => Vec::new(),
        };
        Ok::<_, std::io::Error>((template, issues))
    });
    let mut unreadable = None;
    for (file, result) in files.into_iter().zip(scanned) {
        match result {
            Ok((template, issues)) => {
                if let Some(report) = &mut report {
                    report.add(issues);
                } else if explicit.is_empty() {
                    for line in &template.unnamed {
                        eprintln!(
                            "{}:{line}: dynamic component name. Keep the possible names with --include.",
                            file.display()
                        );
                    }
                }
                templates.insert(file, template);
            }
            // It was there a moment ago. An editor may be saving it.
            Err(error) if error.kind() == ErrorKind::NotFound => {
                return Err(format!("{}: {error}", file.display()));
            }
            // One private or damaged file must not stop the build of all the others.
            Err(error) => {
                if let Some(report) = &mut report {
                    report.unreadable(&file, &error.to_string());
                } else {
                    eprintln!(
                        "fui: Cannot read {}: {error}. Its components are not in this build.",
                        file.display()
                    );
                }
                unreadable.get_or_insert(format!("{}: {error}", file.display()));
            }
        }
    }
    if let Some(error) = unreadable
        && templates.is_empty()
    {
        return Err(error);
    }
    let mut hints = scan::Hints::default();
    for scanned in templates.values() {
        names.extend(scanned.styles.iter().cloned());
        behaviors.extend(scanned.behaviors.iter().cloned());
        hints.merge(&scanned.hints);
    }
    hints.apply(&mut behaviors, &explicit);
    let names = styles::expand(library, names);
    let css = styles::generate(library, &names);
    let js = javascript::bundle(&library["scripts"], &behaviors)?;
    if let Some(report) = report {
        return Ok(report.finish(count, &names, &behaviors, &css, &js));
    }
    let Mode::Build(output) = &opts.mode else {
        unreachable!()
    };
    if !names.iter().any(known) {
        eprintln!(
            "fui: No components found. Check the -i path or @source rules in your stylesheet."
        );
    } else if count == 0 && templated {
        eprintln!("fui: No templates matched. This build only has the components that you named.");
    }
    let [css_bytes, js_bytes] = output::publish(output, &css, &js)?;
    let files_label = if count == 1 { "file" } else { "files" };
    let static_note = if js.is_empty() {
        " No JavaScript required."
    } else {
        ""
    };
    println!(
        "Built {} in {} ms from {count} {files_label}. CSS {css_bytes} bytes, JS {js_bytes} bytes.{static_note}",
        output.display(),
        started.elapsed().as_millis()
    );
    Ok(ExitCode::SUCCESS)
}

fn run(command: &str, args: &[OsString]) -> Result<ExitCode, String> {
    match command {
        "--json" if args.len() == 1 && (args[0] == "--help" || args[0] == "-h") => {
            println!("{}", help_text(HELP, true));
            return Ok(ExitCode::SUCCESS);
        }
        "-v" | "--version" => {
            println!("fui {}", env!("CARGO_PKG_VERSION"));
            return Ok(ExitCode::SUCCESS);
        }
        "-h" | "--help" | "help" => {
            println!(
                "{}",
                help_text(HELP, args.iter().any(|arg| arg == "--json"))
            );
            return Ok(ExitCode::SUCCESS);
        }
        "search" | "docs" | "info" | "skill" => {
            let args = args
                .iter()
                .map(|arg| arg.to_string_lossy().into_owned())
                .collect::<Vec<_>>();
            if command == "skill" {
                skill::run(&args)?;
            } else {
                catalog::run(command, &args)?;
            }
            return Ok(ExitCode::SUCCESS);
        }
        "build" | "check" => (),
        _ => return Err("Unknown command. Run fui --help.".into()),
    }
    let Some(opts) = Options::parse(args, command == "check")? else {
        return Ok(ExitCode::SUCCESS);
    };
    let library: Value = serde_json::from_slice(include_bytes!("../generated/library.json"))
        .map_err(|e| format!("Invalid embedded library: {e}"))?;
    if !opts.watch {
        return compile(&opts, &library, None);
    }
    let mut watcher = watch::Changes::new()?;
    match compile(&opts, &library, Some(&mut watcher)) {
        Err(error) if watcher.waiting_for_source() => eprintln!("fui: {error}"),
        Err(error) => return Err(error),
        Ok(code) if code != ExitCode::SUCCESS => return Ok(code),
        Ok(_) => {}
    }
    println!("Watching for changes. Press Ctrl+C to stop.");
    loop {
        watcher.wait()?;
        if let Err(error) = compile(&opts, &library, Some(&mut watcher)) {
            eprintln!("fui: {error}");
        }
    }
}

fn main() -> ExitCode {
    let mut args = env::args_os().skip(1);
    let first = args.next().unwrap_or_else(|| "--help".into());
    let command = first.to_str().unwrap_or_default();
    let args = args.collect::<Vec<_>>();
    match run(command, &args) {
        Ok(code) => code,
        Err(error) => {
            if args.iter().any(|arg| arg == "--json") {
                println!("{}", json!({"schemaVersion":1,"ok":false,"error":error}));
            } else {
                eprintln!("fui: {error}");
            }
            if command == "build" {
                ExitCode::FAILURE
            } else {
                ExitCode::from(2)
            }
        }
    }
}
