//! Offline lookups. The compiler never opens the documentation archive.
use flate2::read::GzDecoder;
use serde_json::{Value, json};
use std::io::Read;
use std::path::Path;

const SEARCH: &str = r#"fui search <query> [--json]
  Find components, patterns, guide references and named examples by task, HTML name or
  React export.
  fui search "confirm delete""#;
const DOCS: &str = r#"fui docs <component|pattern|guide> [--format html|tailwind|react] [--example name] [--json | --code]
  Show one example and its reference. Defaults to the first HTML example. Patterns such as
  sign-in are whole parts of a page, and only written in React.
  --json includes metadata and any separate layout CSS.
  --code prints just the selected source for copying into a template or TSX file.
  fui docs dialog --example closes-after-saving --format react"#;
const INFO: &str = r#"fui info [--json]
  Show the embedded release and installed Forma package versions.
  Reads local node_modules directories, including those of a workspace parent."#;

fn rows(value: &Value) -> &[Value] {
    value.as_array().map(Vec::as_slice).unwrap_or_default()
}

fn references(data: &Value) -> impl Iterator<Item = &Value> {
    rows(&data["components"])
        .iter()
        .chain(rows(&data["guides"]))
        .chain(rows(&data["patterns"]))
}

fn text(value: &Value) -> &str {
    value.as_str().unwrap_or_default()
}

fn strings(value: &Value) -> impl Iterator<Item = &str> {
    rows(value).iter().filter_map(Value::as_str)
}

fn words(value: &str) -> impl Iterator<Item = &str> {
    value
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|s| !s.is_empty())
}

// DatePicker, date-picker and "date picker" are the same request.
fn compact(value: &str) -> String {
    words(value).collect::<String>().to_ascii_lowercase()
}

fn identity(item: &Value, key: &str) -> usize {
    if compact(text(&item["id"])) == key || compact(text(&item["name"])) == key {
        3
    } else if strings(&item["exports"]).any(|name| compact(name) == key) {
        2
    } else if compact(text(&item["attribute"])) == key {
        1
    } else {
        0
    }
}

fn example_ref(example: &Value) -> Value {
    json!({"id": example["id"], "name": example["name"]})
}

// A guide can cover several exports. "Cluster" names both its guide and the
// second example on that page, so match the example before taking the default.
fn guide_example<'a>(item: &'a Value, key: &str) -> Option<&'a Value> {
    if item["category"] != "Guide" {
        return None;
    }
    let examples = rows(&item["examples"]);
    examples
        .iter()
        .find(|ex| {
            compact(text(&ex["name"])) == key || strings(&ex["keywords"]).any(|word| word == key)
        })
        .or_else(|| examples.first())
}

/// "form" is not "formatting" and "stat" is not "status", but "tab" is "tabs". `loose` also
/// takes the beginning of a word, such as "nav", for a query that finds nothing without it.
fn begins(word: &str, whole: &str, loose: bool) -> bool {
    whole.strip_prefix(word).is_some_and(|rest| {
        loose
            || word.len() > 4
            || matches!(rest, "" | "s" | "es" | "d" | "ed" | "er" | "ing" | "able")
    })
}

fn matches_word(word: &str, haystack: &str, loose: bool) -> bool {
    words(haystack).any(|s| {
        begins(word, s, loose)
            || (word.len() > 3 && word.strip_suffix('s') == Some(s))
            // Match "save" to "saving" and "deleting" to "delete".
            || word.strip_suffix('e').is_some_and(|stem| s.strip_suffix("ing") == Some(stem))
            || word.strip_suffix("ing").is_some_and(|stem| s.strip_suffix('e') == Some(stem))
    })
}

fn summary(item: &Value) -> Value {
    json!({
        "id": item["id"], "name": item["name"], "description": item["description"],
        "category": item["category"], "url": item["url"], "pattern": item["pattern"],
    })
}

fn search(data: &Value, query: &str, json: bool) -> Result<String, String> {
    let key = compact(query);
    if key.is_empty() {
        return Err(
            "Supply a component name or a task, such as fui search \"confirm delete\".".into(),
        );
    }
    let lower = query.to_ascii_lowercase();
    let terms = words(&lower)
        .filter(|word| {
            !matches!(
                *word,
                "a" | "an" | "the" | "with" | "for" | "and" | "to" | "react" | "html" | "tailwind"
            )
        })
        .collect::<Vec<_>>();
    // Let a request start with an action, as in "add a delete confirmation".
    let terms = match terms.as_slice() {
        ["show", "me", rest @ ..] | ["show" | "add" | "create" | "find" | "use", rest @ ..]
            if !rest.is_empty() =>
        {
            rest
        }
        terms => terms,
    };
    let mut results = matching(data, &key, terms, false);
    if results.is_empty() {
        results = matching(data, &key, terms, true);
    }
    if json {
        return Ok(response(data, json!({"query": query, "results": results})));
    }
    if results.is_empty() {
        return Ok(format!(
            "No matches for {query}. Try a shorter component name or task.\n"
        ));
    }
    let mut out = String::new();
    if results[0]["nameOnly"] == true {
        out.push_str("No matching example. Related components by name:\n");
    }
    for item in &results {
        out.push_str(&format!(
            "{}  {}\n",
            text(&item["id"]),
            text(&item["description"])
        ));
        for ex in rows(&item["examples"])
            .iter()
            .filter(|ex| ex["id"] != "default")
        {
            out.push_str(&format!("  --example {}\n", text(&ex["id"])));
        }
    }
    let first = &results[0];
    out.push_str(&format!("\nTry fui docs {}", text(&first["id"])));
    if let Some(example) = rows(&first["examples"])
        .first()
        .filter(|ex| ex["id"] != "default")
    {
        out.push_str(&format!(" --example {}", text(&example["id"])));
    }
    out.push('\n');
    Ok(out)
}

fn matching(data: &Value, key: &str, terms: &[&str], loose: bool) -> Vec<Value> {
    let matches_word = |word: &str, haystack: &str| matches_word(word, haystack, loose);
    // "Disabled range" is no answer to "range slider".
    let off = |title: &str| words(title).any(|word| word == "disabled");
    let mut found = Vec::new();
    let mut by_name = Vec::new();
    for item in references(data) {
        let name = format!("{} {}", text(&item["id"]), text(&item["name"])).to_ascii_lowercase();
        let other = format!(
            "{} {} {}",
            text(&item["category"]),
            text(&item["description"]),
            strings(&item["exports"]).collect::<Vec<_>>().join(" ")
        )
        .to_ascii_lowercase();
        let aliases = strings(&item["aliases"]).collect::<Vec<_>>();
        let exact = identity(item, key);
        // Guide helpers have their own examples, but don't compete with task searches.
        let alias = aliases.iter().position(|v| compact(v) == key);
        if item["category"] == "Guide" && exact == 0 && alias.is_none() {
            continue;
        }
        let primary =
            |word: &str| matches_word(word, &name) || aliases.iter().any(|a| matches_word(word, a));
        let extra = terms
            .iter()
            .filter(|w| !matches_word(w, &name))
            .collect::<Vec<_>>();
        let missing = extra
            .iter()
            .filter(|w| !primary(w) && !matches_word(w, &other))
            .collect::<Vec<_>>();
        let mut examples = Vec::new();
        // All words must be covered by the component and a single example.
        // Combining two independent examples can promise a feature that isn't there.
        for example in rows(&item["examples"]) {
            let title = text(&example["name"]).to_ascii_lowercase();
            let keywords = strings(&example["keywords"]).collect::<Vec<_>>().join(" ");
            if !missing
                .iter()
                .all(|w| matches_word(w, &title) || matches_word(w, &keywords))
                || (missing.is_empty() && off(&title) && !terms.iter().any(|w| off(w)))
            {
                continue;
            }
            // "Searchable select" should suggest "Searchable list", not "Compact select".
            let count = extra.iter().filter(|w| matches_word(w, &title)).count();
            let features = extra.iter().filter(|w| matches_word(w, &keywords)).count();
            if count + features > 0 {
                examples.push(((count, features), example));
            }
        }
        if exact == 0
            && alias.is_none()
            && (terms.is_empty() || (!missing.is_empty() && examples.is_empty()))
        {
            // A project-specific noun ("article card") may not occur in the
            // catalog. Offer the named component, without claiming a variant.
            let id = words(text(&item["id"])).collect::<Vec<_>>();
            let named = !id.is_empty() && terms.windows(id.len()).any(|part| part == id);
            let intent = terms.iter().filter(|w| primary(w)).count();
            if named || intent >= 2 {
                let mut result = summary(item);
                result["examples"] = json!([]);
                result["nameOnly"] = true.into();
                by_name.push(((intent, named, id.len()), result));
            }
            continue;
        }
        examples.sort_by_key(|(count, _)| std::cmp::Reverse(*count));
        let score = (
            exact,
            alias.map(std::cmp::Reverse),
            terms.len() - extra.len(),
            terms.iter().filter(|w| primary(w)).count(),
            examples.first().map_or((0, 0), |(count, _)| *count),
        );
        if examples.is_empty()
            && let Some(default) = rows(&item["examples"]).first()
        {
            examples.push(((0, 0), default));
        }
        let mut result = summary(item);
        if let Some(example) = guide_example(item, key) {
            result["url"] = example["url"].clone();
            result["examples"] = json!([example_ref(example)]);
        } else {
            result["examples"] = examples
                .iter()
                .take(3)
                .map(|(_, ex)| example_ref(ex))
                .collect();
        }
        found.push((score, result));
    }
    found.sort_by_key(|(score, _)| std::cmp::Reverse(*score));
    let mut results = found
        .into_iter()
        .map(|(_, result)| result)
        .collect::<Vec<_>>();
    if results.is_empty() {
        by_name.sort_by_key(|(words, _)| std::cmp::Reverse(*words));
        results.extend(by_name.into_iter().map(|(_, result)| result));
    }
    results
}

/// What someone means with another name for a component ("modal") or a slip ("dilog").
fn suggestion<'a>(data: &'a Value, key: &str) -> Option<&'a str> {
    let alias = |item: &Value| strings(&item["aliases"]).position(|name| compact(name) == key);
    references(data)
        .filter_map(|item| Some((alias(item)?, text(&item["id"]))))
        .min_by_key(|(at, _)| *at)
        .map(|(_, id)| id)
        .or_else(|| {
            let ids = references(data).map(|item| text(&item["id"])).collect();
            crate::check::closest(key, &ids)
        })
}

fn docs(data: &Value, args: &[&str], json: bool) -> Result<String, String> {
    let mut id = None;
    let mut format = None;
    let mut example_id = None;
    let mut raw = false;
    let mut args = args.iter().copied();
    while let Some(arg) = args.next() {
        match arg {
            "--format" | "--example" => {
                let target = if arg == "--format" {
                    &mut format
                } else {
                    &mut example_id
                };
                if target.is_some() {
                    return Err(format!("Use {arg} only once."));
                }
                *target = Some(
                    args.next()
                        .filter(|s| !s.is_empty() && !s.starts_with('-'))
                        .ok_or_else(|| format!("Missing value for {arg}"))?,
                );
            }
            "--code" => raw = true,
            other if other.starts_with('-') => {
                return Err(format!("Unknown option {other}. Run fui docs --help."));
            }
            other if id.is_none() => id = Some(other),
            _ => {
                return Err("Choose one component. To select a variant use --example name.".into());
            }
        }
    }
    if raw && json {
        return Err("Choose either --code or --json.".into());
    }
    if !matches!(format, None | Some("html" | "tailwind" | "react")) {
        return Err("Choose --format html, tailwind or react.".into());
    }
    let id = id.ok_or("Choose a component, such as fui docs dialog.")?;
    let key = compact(id);
    let item = references(data)
        .map(|item| (identity(item, &key), item))
        .filter(|(rank, _)| *rank > 0 && !key.is_empty())
        .max_by_key(|(rank, _)| *rank)
        .map(|(_, item)| item)
        .ok_or_else(|| match suggestion(data, &key) {
            Some(near) => format!("Unknown component '{id}'. Did you mean fui docs {near}?"),
            None => format!("Unknown component '{id}'. Run fui search to find a component."),
        })?;
    let examples = rows(&item["examples"]);
    let example_id = example_id
        .unwrap_or_else(|| guide_example(item, &key).map_or("default", |ex| text(&ex["id"])));
    let example = examples
        .iter()
        .find(|ex| ex["id"] == example_id)
        .ok_or_else(|| {
            let choices = examples
                .iter()
                .map(|ex| text(&ex["id"]))
                .collect::<Vec<_>>()
                .join(", ");
            format!("Unknown example '{example_id}' for {id}. Choose from {choices}.")
        })?;
    let only_react = example["html"].is_null() && example["react"].is_string();
    let format = format.unwrap_or(if only_react { "react" } else { "html" });
    let code = example[format].as_str().ok_or(if only_react {
        "This one is only written in React. Use --format react."
    } else {
        "Example source missing from the installed catalog."
    })?;
    if raw {
        return Ok(code.into());
    }
    let notes = strings(&example["notes"])
        .chain(strings(&example["guidance"][format]))
        .collect::<Vec<_>>();
    let css = if format == "react" {
        text(&example["css"])
    } else {
        ""
    };
    if json {
        let mut result = summary(item);
        for field in [
            "attribute",
            "aliases",
            "exports",
            "api",
            "keyboard",
            "tokens",
            "parts",
        ] {
            result[field] = item[field].clone();
        }
        result["format"] = json!(format);
        result["code"] = json!(code);
        result["css"] = json!(css);
        result["notes"] = json!(notes);
        result["assets"] = example["assets"].clone();
        result["example"] = example_ref(example);
        result["example"]["url"] = example["url"].clone();
        result["examples"] = examples.iter().map(example_ref).collect();
        return Ok(response(data, result));
    }
    let mut title = text(&item["name"]).to_owned();
    if item["name"] != example["name"] {
        title.push_str(&format!("  {}", text(&example["name"])));
    }
    let mut lines = vec![
        format!("{title}  ({format})"),
        text(&item["description"]).to_string(),
    ];
    lines.extend(notes.into_iter().map(str::to_owned));
    lines.push(format!("\n{}\n", code.trim_end()));
    if !css.is_empty() {
        lines.push(format!("Layout CSS\n{}\n", css.trim_end()));
    }
    if !rows(&item["api"]).is_empty() {
        lines.push("API".into());
    }
    let field = if format == "react" { "react" } else { "html" };
    for row in rows(&item["api"]) {
        let name = text(&row[field]);
        if !name.is_empty() {
            lines.push(format!("  {name}  {}", text(&row["detail"])));
        }
    }
    if !rows(&item["keyboard"]).is_empty() {
        lines.push("\nKeyboard".into());
        lines.extend(strings(&item["keyboard"]).map(|s| format!("  {s}")));
    }
    if examples.len() > 1 {
        let ids = examples
            .iter()
            .map(|ex| text(&ex["id"]))
            .collect::<Vec<_>>()
            .join(", ");
        lines.push(format!("\nExamples (--example)  {ids}"));
    }
    lines.push(env!("CARGO_PKG_HOMEPAGE").to_owned() + text(&example["url"]));
    Ok(lines.join("\n") + "\n")
}

// Look up package metadata without loading any application code. A workspace member
// may have its own installation that takes precedence over a hoisted dependency.
fn installed(cwd: &Path) -> Result<Option<String>, String> {
    let Some(path) = cwd
        .ancestors()
        .map(|dir| dir.join("node_modules/formafui/package.json"))
        .find(|path| path.is_file())
    else {
        return Ok(None);
    };
    let bytes = std::fs::read(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    let package: Value =
        serde_json::from_slice(&bytes).map_err(|e| format!("{}: {e}", path.display()))?;
    package["version"]
        .as_str()
        .map(|version| Some(version.to_owned()))
        .ok_or_else(|| format!("No version in {}", path.display()))
}

/// What to say when the project has another version than this program.
pub fn other_version(cwd: &Path) -> Option<String> {
    let own = env!("CARGO_PKG_VERSION");
    let version = installed(cwd).ok()??;
    (version != own).then(|| {
        format!(
            "fui: This is fui {own}, and the project has formafui {version}. Use bunx fui here, or run bunx formafui install to replace this one."
        )
    })
}

fn info(data: &Value, cwd: &Path, json: bool) -> Result<String, String> {
    let mut packages = json!({});
    let mut mismatches = Vec::new();
    let mut lines = vec![format!(
        "Forma UI {}  Catalog build {}",
        text(&data["version"]),
        text(&data["buildId"])
    )];
    let components = rows(&data["components"]);
    let count = components
        .iter()
        .map(|item| rows(&item["examples"]).len())
        .sum::<usize>();
    lines.push(format!(
        "{} catalog entries, {count} examples, schema {}",
        components.len(),
        data["schemaVersion"]
    ));
    let name = "formafui";
    if let Some(version) = installed(cwd)? {
        packages[name] = json!(version);
        let warning = if version != data["version"] {
            mismatches.push(name);
            "  (version differs from this CLI)"
        } else {
            ""
        };
        lines.push(format!("{name}  {version}{warning}"));
    }
    if json {
        return Ok(response(
            data,
            json!({
                "componentCount": components.len(), "exampleCount": count,
                "packages": packages, "mismatches": mismatches,
            }),
        ));
    }
    if packages.as_object().is_some_and(|map| map.is_empty()) {
        lines.push(
            "The project in this folder has no formafui package. This command works without it."
                .into(),
        );
    }
    Ok(lines.join("\n") + "\n")
}

fn response(data: &Value, mut result: Value) -> String {
    for field in ["schemaVersion", "version", "buildId"] {
        result[field] = data[field].clone();
    }
    result.to_string() + "\n"
}

pub fn run(command: &str, args: &[String]) -> Result<(), String> {
    let json = args.iter().any(|arg| arg == "--json");
    let args = args
        .iter()
        .map(String::as_str)
        .filter(|&arg| arg != "--json")
        .collect::<Vec<_>>();
    let help = match command {
        "search" => SEARCH,
        "docs" => DOCS,
        "info" => INFO,
        _ => return Err(format!("Unknown command {command}")),
    };
    let output = if args.iter().any(|s| matches!(*s, "--help" | "-h")) {
        crate::help_text(help, json)
    } else {
        let mut bytes = Vec::new();
        GzDecoder::new(&include_bytes!("../generated/catalog.json.gz")[..])
            .read_to_end(&mut bytes)
            .map_err(|e| format!("Cannot unpack the Forma catalog: {e}"))?;
        let data: Value =
            serde_json::from_slice(&bytes).map_err(|e| format!("Invalid Forma catalog: {e}"))?;
        if data["schemaVersion"] != 1 || data["version"] != env!("CARGO_PKG_VERSION") {
            return Err("The catalog version does not match this CLI.".into());
        }
        match command {
            "docs" => docs(&data, &args, json)?,
            "info" if args.is_empty() => info(
                &data,
                &std::env::current_dir().map_err(|e| e.to_string())?,
                json,
            )?,
            "search" if !args.iter().any(|arg| arg.starts_with('-')) => {
                search(&data, &args.join(" "), json)?
            }
            _ => return Err(format!("Invalid arguments. Run fui {command} --help.")),
        }
    };
    crate::print(output).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> Value {
        json!({
            "schemaVersion": 1, "version":"0.1.0", "buildId": "test",
            "components":[
                {"id":"alert-dialog","name":"Alert dialog","aliases":["confirm","confirmation","modal","delete"]},
                {"id":"input","name":"Input","examples":[
                    {"id":"default","name":"Input"},
                    {"id":"checked-address","name":"Checked address","keywords":["clear","button"]},
                ]},
                {"id":"dialog","name":"Dialog","aliases":["drawer","modal"],
                 "exports":["Dialog","DialogClose"], "attribute":"data-fui=\"dialog\"",
                 "api":[{"html":"aria-labelledby","react":"title","detail":"Label the dialog."}],
                 "keyboard":["Escape closes the dialog."],
                 "examples":[
                   {"id":"default","name":"Default","html":"<dialog></dialog>\n","tailwind":"tailwind source"},
                   {"id":"closes-after-saving","name":"Closes after saving","react":"TSX source","css":"Layout","assets":["demo.webp"],
                    "notes":["Demo request."],"guidance":{"react":["Import styles."],"html":["HTML only."]}},
                   {"id":"side-sheet","name":"Side sheet"},
                   {"id":"other-dialog","name":"Other dialog"}
                 ]}
            ]
        })
    }

    fn parse(output: Result<String, String>) -> Value {
        serde_json::from_str(&output.unwrap()).unwrap()
    }

    #[test]
    fn ranks_tasks_ids_exports_and_named_examples() {
        let data = fixture();
        let hits = |query| parse(search(&data, query, true))["results"].clone();
        for query in [
            "confirm delete",
            "delete confirmation",
            "add a delete confirmation",
            "AlertDialog",
        ] {
            assert_eq!(hits(query)[0]["id"], "alert-dialog");
        }
        for query in ["dialog", "Modal", "DialogClose", "data-fui=\"dialog\""] {
            assert_eq!(hits(query)[0]["id"], "dialog");
        }
        assert_eq!(
            hits("save dialog")[0]["examples"][0]["id"],
            "closes-after-saving"
        );
        assert_eq!(hits("dialog")[0]["examples"][0]["id"], "default");
        assert_eq!(hits("confirm deleting")[0]["id"], "alert-dialog");
        assert_eq!(
            hits("input with clear button")[0]["examples"][0]["id"],
            "checked-address"
        );
        assert_eq!(hits("saving side sheet"), json!([]));
        assert_eq!(hits("zzxyz"), json!([]));
        assert!(search(&data, "   ", true).is_err());
    }

    #[test]
    fn patterns_are_found_and_shown_in_react() {
        let mut data = fixture();
        assert!(docs(&data, &["sign-in"], false).is_err());
        data["patterns"] = json!([{
            "id":"sign-in", "name":"Sign-in with errors", "category":"Pattern", "pattern":true,
            "description":"Each time it says what to do next.", "aliases":["login"],
            "examples":[{"id":"default","name":"Sign-in with errors","url":"/patterns/#sign-in",
                "react":"TSX source","guidance":{"react":["Use React 19."]}}]
        }]);
        for query in ["sign-in", "sign in", "SignIn", "login"] {
            let hits = parse(search(&data, query, true));
            assert_eq!(hits["results"][0]["id"], "sign-in", "{query}");
        }
        let shown = parse(docs(&data, &["sign-in"], true));
        assert_eq!(shown["format"], "react");
        assert_eq!(shown["code"], "TSX source");
        assert_eq!(shown["notes"], json!(["Use React 19."]));
        assert_eq!(
            docs(&data, &["sign-in", "--code"], false).unwrap(),
            "TSX source"
        );
        let error = docs(&data, &["sign-in", "--format", "html"], true).unwrap_err();
        assert!(error.contains("--format react"), "{error}");
    }

    #[test]
    fn docs_selects_exactly_one_example_and_mode() {
        let data = fixture();
        assert_eq!(
            docs(&data, &["Dialog", "--code"], false).unwrap(),
            "<dialog></dialog>\n"
        );
        assert_eq!(
            docs(&data, &["dialog", "--code", "--format", "tailwind"], false).unwrap(),
            "tailwind source"
        );
        let selection = [
            "dialog",
            "--example",
            "closes-after-saving",
            "--format",
            "react",
        ];
        let result = parse(docs(&data, &selection, true));
        assert_eq!(result["code"], "TSX source");
        assert_eq!(result["css"], "Layout");
        assert_eq!(result["aliases"][0], "drawer");
        assert_eq!(result["assets"][0], "demo.webp");
        assert_eq!(result["notes"], json!(["Demo request.", "Import styles."]));
        assert_eq!(result["buildId"], "test");
        assert!(!result.to_string().contains("tailwind source"));
        let plain = docs(&data, &selection, false).unwrap();
        assert!(plain.contains("Escape closes") && plain.contains("title  Label"));
        assert!(!plain.contains("HTML only"));
        for args in [
            &["dialog", "--format", "vue"][..],
            &["dialog", "--example", "absent"],
            &["dialog", "--code"],
            &["absent"],
            &["dialog", "--format"],
        ] {
            assert!(docs(&data, args, true).is_err());
        }
    }

    #[test]
    fn info_prefers_nearest_installed_packages_and_reports_mismatches() {
        let root = tempfile::tempdir().unwrap();
        let site = root.path().join("site");
        let install = |dir: &Path, version: &str| {
            let dir = dir.join("node_modules/formafui");
            std::fs::create_dir_all(&dir).unwrap();
            std::fs::write(
                dir.join("package.json"),
                json!({"version":version}).to_string(),
            )
            .unwrap();
        };
        install(root.path(), "0.1.0");
        let result = parse(info(&fixture(), &site, true));
        assert_eq!(result["packages"]["formafui"], "0.1.0");
        assert_eq!(result["mismatches"], json!([]));
        install(&site, "0.0.1");
        let result = parse(info(&fixture(), &site, true));
        assert_eq!(result["packages"]["formafui"], "0.0.1");
        assert_eq!(result["mismatches"], json!(["formafui"]));
    }
}
