mod branches;
mod catalog;
mod check;
mod ignore;
mod javascript;
mod mcp;
mod modules;
mod output;
mod scan;
mod skill;
mod sources;
mod styles;
mod watch;
mod why;

use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use std::env;
use std::ffi::OsString;
use std::fmt::Display;
use std::io::{self, ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

const HELP: &str = r#"Forma UI
  fui build -i <source> -o <directory> [--watch] [--include dialog,toast]
  fui check -i <source> [--include dialog,toast] [--why component] [--json]
  fui search <query> [--json]
  fui docs <component|pattern|guide> [--format html|tailwind|react] [--example name] [--code | --json]
  fui info [--json]
  fui mcp                     Serve the offline catalog over standard input and output.
  fui skill [install [--claude]] [--json]

  -i, --input     Tailwind CSS entry, template, directory or quoted glob. Repeat to combine.
  -o, --output    Write forma.min.css, forma.min.js and referenced assets here.
  -w, --watch     Rebuild on changes, additions and deletions.
      --include   Keep components whose names come from a CMS or runtime expression.
      --why       Trace a component to its source lines. Without -i, check this directory.
      --json      Machine-readable results for check, search, docs, info, skill and help.
  -v, --version   Show this build's version.
  -h, --help      Show this help.

  fui build -i ./sources/styles.css -o ./public/
  fui build -i "./templates/**/*.html" -o ./dist/ --watch
  fui search "confirm delete"
  fui docs alert-dialog --format html --code
  fui check -i ./sources/styles.css --json
  fui check --why dialog

Check reads the build inputs without writing files. Exit 0 means no errors, 1 means
invalid markup and 2 means invalid arguments or unreadable inputs. Warnings are advisory.
An id that a file has twice only counts when no condition, loop or function is in between.
Use fui skill to read the optional agent instructions or install them for this project.
Tailwind inputs tell Forma where to look. Keep your normal Tailwind build for utilities."#;

/// Writes for a reader that can stop early, as `head` does. That is the end and no fault,
/// and gives false.
fn print(text: impl Display) -> Result<bool, String> {
    let mut out = io::stdout().lock();
    match write!(out, "{text}").and_then(|()| out.flush()) {
        Ok(()) => Ok(true),
        Err(error) if error.kind() == ErrorKind::BrokenPipe => Ok(false),
        Err(error) => Err(error.to_string()),
    }
}

fn warn(text: impl Display) {
    let _ = writeln!(io::stderr(), "{text}");
}

fn unreadable_note(path: &Path, error: impl Display) -> String {
    let path = path.display();
    format!("fui: Cannot read {path}: {error}. Its components are not in this build.")
}

fn help_text(message: &str, structured: bool) -> String {
    if structured {
        json!({"schemaVersion": 1, "help": message}).to_string() + "\n"
    } else {
        message.to_string() + "\n"
    }
}

enum Mode {
    Build(PathBuf),
    Check { json: bool, why: Option<String> },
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
            print(help_text(HELP, args.iter().any(|arg| arg == "--json")))?;
            return Ok(None);
        }
        let mut args = args.iter();
        let mut inputs = Vec::new();
        let mut output = None;
        let mut include = BTreeSet::new();
        let mut watch = false;
        let mut json = false;
        let mut why = None;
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
                "--why" if check => {
                    if why.is_some() {
                        return Err("Use --why for one component at a time.".into());
                    }
                    why = Some(value()?.to_string_lossy().into_owned());
                }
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
        if inputs.is_empty() && why.is_some() {
            inputs.push(PathBuf::from("."));
        }
        if inputs.is_empty() {
            return Err("Specify a stylesheet or templates with -i.".into());
        }
        // Without this, "-o public/site.css" makes a folder with that name.
        if let Some(path) = &output
            && !path.is_dir()
            && path.extension().is_some_and(|ext| {
                ext.eq_ignore_ascii_case("css") || ext.eq_ignore_ascii_case("js")
            })
        {
            let folder = path
                .parent()
                .filter(|dir| *dir != Path::new(""))
                .unwrap_or(Path::new("."));
            return Err(format!(
                "-o takes a directory, such as {}. The files in it are always {} and {}.",
                folder.display(),
                output::CSS,
                output::JS
            ));
        }
        let mode = if check {
            Mode::Check { json, why }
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

fn known(library: &Value, name: &str) -> bool {
    library["components"]
        .as_array()
        .unwrap()
        .iter()
        .any(|entry| entry == name)
}

struct Inputs {
    files: Vec<PathBuf>,
    explicit: BTreeSet<String>,
    templated: bool,
}

fn discover(
    opts: &Options,
    library: &Value,
    mut changes: Option<&mut watch::Changes>,
    report: &mut Option<check::Report<'_>>,
    why: Option<&mut why::Why>,
) -> Result<Inputs, String> {
    let mut plan = sources::WatchPlan::default();
    if why.is_some() {
        plan.origins = Some(BTreeSet::new());
    }
    if let Some(watch) = &mut changes {
        watch.read_entries();
    }
    let discovered = sources::discover(&opts.inputs, &mut plan);
    if let Some(why) = why {
        for name in &opts.include {
            why.note(Path::new(""), 0, name, why::Source::Include);
        }
        for (file, line, name) in plan.origins.take().unwrap() {
            why.note(&file, line, &name, why::Source::Inline);
        }
    }
    let templated = plan.has_sources();
    let absent = std::mem::take(&mut plan.absent);
    let closed = std::mem::take(&mut plan.unreadable);
    if let Some(report) = report {
        report.drawn = std::mem::take(&mut plan.icons).into();
    }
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
    for name in &opts.include {
        if !known(library, name) {
            return Err(format!(
                "Unknown component '{name}' in --include. Use its data-fui name."
            ));
        }
    }
    let mut explicit = opts.include.clone();
    let mut unknown_inline = false;
    for (name, (file, line)) in includes {
        if known(library, &name) {
            explicit.insert(name);
        } else if let Some(report) = report {
            report.unknown_inline(&file, line, &name);
        } else {
            unknown_inline = true;
            warn(format!(
                "fui: skipped unknown component 'fui-{name}' in @source inline."
            ));
        }
    }
    // A watcher can start before the first template, but a site that has styles keeps them.
    let first = match &opts.mode {
        Mode::Build(output) => opts.watch && !output.join(output::CSS).exists(),
        Mode::Check { .. } => false,
    };
    if files.is_empty()
        && explicit.is_empty()
        && !first
        && changes.as_ref().is_none_or(|watch| !watch.emptied())
        && report.as_ref().is_none_or(|r| r.is_empty())
    {
        if let Some(watch) = changes {
            watch.idle = true;
        }
        return Err(
            "No templates matched. Check the -i path or @source rules in your stylesheet.".into(),
        );
    }
    for (path, error) in &closed {
        if let Some(report) = report {
            report.unreadable(path, error);
        } else if !changes
            .as_ref()
            .is_some_and(|watch| watch.closed.contains_key(path))
        {
            warn(unreadable_note(path, error));
        }
    }
    let told = changes.as_ref().is_some_and(|watch| watch.absent == absent);
    for path in &absent {
        if let Some(report) = report {
            report.absent(path);
        } else if !told {
            warn(format!(
                "fui: Not found: {}. Its components are not in this build.",
                path.display()
            ));
        }
    }
    if let Some(watch) = &mut changes {
        watch
            .cached
            .retain(|file, _| files.binary_search(file).is_ok());
        watch.absent = absent;
        watch.closed = closed;
        watch.unknown_inline = unknown_inline;
        if !files.is_empty() {
            watch.matched = files.clone();
        }
    }
    Ok(Inputs {
        files,
        explicit,
        templated,
    })
}

fn compile(
    opts: &Options,
    library: &Value,
    mut changes: Option<&mut watch::Changes>,
) -> Result<ExitCode, String> {
    let started = Instant::now();
    let (mut report, mut why) = match &opts.mode {
        Mode::Check { json, why } => (
            Some(check::Report::new(library, *json)),
            why.as_deref()
                .map(|name| why::Why::new(name, library))
                .transpose()?,
        ),
        Mode::Build(_) => (None, None),
    };
    // Take the index out until the build succeeds. A failed read or publication must
    // cause a fresh walk next time, even when the next event is just one file edit.
    let mut index = changes.as_mut().and_then(|watch| watch.take_index());
    let (mut files, explicit, templated, count) = if let Some(previous) = &mut index {
        let edits = std::mem::take(&mut previous.edits).into_iter().collect();
        (
            edits,
            previous.explicit.clone(),
            true,
            changes.as_ref().unwrap().matched.len(),
        )
    } else {
        let Inputs {
            files,
            explicit,
            templated,
        } = discover(
            opts,
            library,
            changes.as_deref_mut(),
            &mut report,
            why.as_mut(),
        )?;
        let count = files.len();
        (files, explicit, templated, count)
    };
    let mut names = explicit.clone();
    if explicit.contains("tips") || explicit.contains("copy") {
        names.insert("tooltip".into());
    }
    if explicit.contains("copy") {
        names.insert("button".into());
    }
    let mut behaviors = explicit.clone();
    let mut once = BTreeMap::new();
    let templates = match &mut changes {
        Some(watch) => {
            files.retain(|file| !watch.cached.contains_key(file));
            watch.read(&files);
            &mut watch.cached
        }
        None => &mut once,
    };
    let parts = &library["parts"];
    let scanned = parallel(&files, |file| {
        let text = sources::text(file)?;
        let text = scan::active(&text, file);
        let mut recorder = why.as_ref().map(why::Why::recorder);
        let template = if let Some(trace) = &mut recorder {
            scan::Template::record(&text, file, parts, trace)
        } else {
            scan::Template::parse(&text, file, parts)
        };
        let unnamed: &[usize] = if explicit.is_empty() {
            &template.unnamed
        } else {
            &[]
        };
        let issues = report
            .as_ref()
            .map(|report| report.check(file, &text, unnamed));
        Ok::<_, std::io::Error>((template, issues, recorder.map(why::Recorder::finish)))
    });
    let mut unreadable = None;
    for (file, result) in files.into_iter().zip(scanned) {
        match result {
            Ok((template, issues, sites)) => {
                if let (Some(why), Some(sites)) = (&mut why, sites) {
                    why.add(&file, sites);
                }
                if let (Some(report), Some(issues)) = (&mut report, issues) {
                    report.add(&file, issues);
                } else if explicit.is_empty() {
                    for line in &template.unnamed {
                        warn(format!(
                            "{}:{line}: dynamic component name. Keep the possible names with --include.",
                            file.display()
                        ));
                    }
                }
                if let Some(index) = &mut index {
                    index.update(&template, true);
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
                    warn(unreadable_note(&file, &error));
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
    if let Some(index) = &index {
        index.collect(&mut names, &mut behaviors, &mut hints);
    } else {
        for scanned in templates.values() {
            names.extend(scanned.styles.iter().cloned());
            behaviors.extend(scanned.behaviors.iter().cloned());
            hints.merge(&scanned.hints);
        }
    }
    hints.apply(&mut behaviors, &explicit);
    scan::react_styles(templates, &mut names, why.as_mut());
    let names = styles::expand(library, names);
    // A React-only edit can change the CSS alone. An image in an avatar can
    // change just the script. Still publish both so a deleted file is restored.
    let mut old = changes.as_mut().and_then(|watch| watch.output.take());
    let css = match &mut old {
        Some(output) if output.names == names => std::mem::take(&mut output.css),
        _ => styles::generate(library, &names),
    };
    let scripts = &library["scripts"];
    let entries = |names| javascript::entries(scripts, names);
    let js = match old {
        Some(output)
            if output.behaviors == behaviors
                || entries(&output.behaviors) == entries(&behaviors) =>
        {
            output.js
        }
        _ => javascript::bundle(scripts, &behaviors)?,
    };
    if let Some(report) = report {
        return report.finish(count, &names, &behaviors, &css, &js, why.as_ref());
    }
    let Mode::Build(output) = &opts.mode else {
        unreachable!()
    };
    if !names.iter().any(|name| known(library, name)) {
        warn("fui: No components found. Check the -i path or @source rules in your stylesheet.");
    } else if count == 0 && templated {
        warn("fui: No templates matched. This build only has the components that you named.");
    }
    let published = output::publish(output, &opts.inputs, &css, &js)?;
    let static_bundle = js.is_empty();
    if let Some(watch) = changes
        && count > 0
        && watch.cached.len() == count
        && watch.absent.is_empty()
        && watch.closed.is_empty()
        && !watch.unknown_inline
    {
        watch.index =
            Some(index.unwrap_or_else(|| watch::Index::new(explicit, watch.cached.values())));
        watch.output = Some(watch::Output {
            names,
            behaviors,
            css,
            js,
        });
    }
    let [css_bytes, js_bytes] = published.sizes;
    if published.shared {
        warn(format!(
            "fui: {} also had a build from other -i paths. Give each build a directory of its own, because they replace each other.",
            output.display()
        ));
    }
    let files_label = if count == 1 { "file" } else { "files" };
    let static_note = if static_bundle {
        " No JavaScript required."
    } else {
        ""
    };
    let read = print(format!(
        "Built {} in {} ms from {count} {files_label}. CSS {css_bytes} bytes, JS {js_bytes} bytes.{static_note}\n",
        output.display(),
        started.elapsed().as_millis()
    ))?;
    if !read && opts.watch {
        // The program that started this one is gone.
        std::process::exit(0);
    }
    Ok(ExitCode::SUCCESS)
}

fn run(command: &str, args: &[OsString]) -> Result<ExitCode, String> {
    // "fui info" has this in its answer.
    if ["build", "check", "docs", "search", "skill"].contains(&command)
        && !args
            .iter()
            .any(|arg| ["--json", "--help", "-h"].iter().any(|name| arg == name))
        && let Ok(folder) = env::current_dir()
        && let Some(note) = catalog::other_version(&folder)
    {
        warn(note);
    }
    match command {
        "--json" if args.len() == 1 && (args[0] == "--help" || args[0] == "-h") => {
            print(help_text(HELP, true))?;
            return Ok(ExitCode::SUCCESS);
        }
        "-v" | "--version" => {
            print(concat!("fui ", env!("CARGO_PKG_VERSION"), "\n"))?;
            return Ok(ExitCode::SUCCESS);
        }
        "-h" | "--help" | "help" => {
            print(help_text(HELP, args.iter().any(|arg| arg == "--json")))?;
            return Ok(ExitCode::SUCCESS);
        }
        "mcp" => {
            if args.iter().any(|a| a == "-h" || a == "--help") {
                print(help_text(mcp::HELP, args.iter().any(|a| a == "--json")))?;
            } else if args.is_empty() {
                mcp::serve()?;
            } else {
                return Err("Invalid arguments. Run fui mcp --help.".into());
            }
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
    // A shell turns Ctrl+C off for what it starts with "&", as in "fui build … --watch & vite".
    #[cfg(unix)]
    unsafe {
        libc::signal(libc::SIGINT, libc::SIG_DFL);
    }
    let mut watcher = watch::Changes::new()?;
    match compile(&opts, &library, Some(&mut watcher)) {
        Err(error) if watcher.waiting_for_source() => warn(format!("fui: {error}")),
        Err(error) => return Err(error),
        Ok(code) if code != ExitCode::SUCCESS => return Ok(code),
        Ok(_) => {}
    }
    watcher.note();
    print("Watching for changes. Press Ctrl+C to stop.\n")?;
    loop {
        watcher.wait()?;
        if let Err(error) = compile(&opts, &library, Some(&mut watcher)) {
            warn(format!("fui: {error}"));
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
                let answer = json!({"schemaVersion":1,"ok":false,"error":error});
                let _ = print(format!("{answer}\n"));
            } else {
                warn(format!("fui: {error}"));
            }
            if command == "build" {
                ExitCode::FAILURE
            } else {
                ExitCode::from(2)
            }
        }
    }
}
