//! Offline lookups. The compiler never opens the documentation archive.
use flate2::read::GzDecoder;
use serde_json::{Value, json};
use std::io::Read;
use std::path::Path;

const SEARCH: &str = r#"fui search <query> [--json]
  Find components, patterns, guide references and named examples by task or React export,
  and by the name of an attribute, event, style variable or React prop.
  fui search "confirm delete"
  fui search data-format
  fui search --fui-gallery-gap"#;
const DOCS: &str = r#"fui docs <component|pattern|guide> [--format html|tailwind|react] [--example name] [--json | --code]
  Show one example and its reference. Defaults to the first HTML example. Patterns such as
  sign-in are whole parts of a page, and only written in React. Guides such as installation
  and uploads are pages of the site as text. fui docs guides lists them all.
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

/// The guide with the part of it that has all the words of a question, if there is one.
fn guide_about(item: &Value, terms: &[&str], loose: bool) -> Option<Value> {
    let about = |place: &Value| {
        strings(&place["words"])
            .chain([text(&place["id"]), text(&place["name"])])
            .collect::<Vec<_>>()
            .join(" ")
            .to_ascii_lowercase()
    };
    let page = about(item);
    let missing = terms
        .iter()
        .filter(|word| !matches_word(word, &page, loose))
        .collect::<Vec<_>>();
    let mut result = summary(item);
    result["examples"] = json!([]);
    if !missing.is_empty() {
        let part = rows(&item["sections"]).iter().find(|part| {
            let part = about(part);
            missing.iter().all(|word| matches_word(word, &part, loose))
        })?;
        result["url"] = json!(format!("{}#{}", text(&item["url"]), text(&part["id"])));
        result["section"] = part["name"].clone();
    }
    Some(result)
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

/// The one name that a query is, also when it was copied with its value or its brackets:
/// data-format="iso", [data-format], var(--fui-radius).
fn single(query: &str) -> Option<&str> {
    let query = query.trim();
    let query = query
        .strip_prefix("var(")
        .unwrap_or(query)
        .trim_start_matches(['[', '<', '@', ':', '"', '\'', '`']);
    let part = |c: char| c.is_ascii_alphanumeric() || "-_:.[]".contains(c);
    let (name, rest) = query.split_at(query.find(|c| !part(c)).unwrap_or(query.len()));
    let name = if name.contains('[') {
        name
    } else {
        name.trim_end_matches(']')
    };
    (!name.is_empty() && !rest.starts_with(char::is_whitespace)).then_some(name)
}

/// Whether nobody would write a name like this for a task.
fn technical(name: &str) -> bool {
    ["data-", "fui:", "--fui-"]
        .iter()
        .any(|start| name.starts_with(start))
        || name.contains("[]")
        || (name.starts_with(|c: char| c.is_ascii_lowercase())
            && name.contains(|c: char| c.is_ascii_uppercase()))
}

/// The attributes, events, props and style variables that the reference of an entry has.
fn names(item: &Value) -> impl Iterator<Item = &str> {
    strings(&item["names"]).chain(
        rows(&item["tokens"])
            .iter()
            .map(|token| text(&token["name"])),
    )
}

/// Whether code has this name, and not just one that begins or ends with it.
fn spells(code: &str, name: &str) -> bool {
    let inside = |c: char| c.is_ascii_alphanumeric() || c == '-' || c == '_';
    code.match_indices(name).any(|(at, _)| {
        !code[..at].ends_with(inside) && !code[at + name.len()..].starts_with(inside)
    })
}

/// The entries that document a name, first those with an example that shows it. `typing` also
/// takes the beginning of a name, the shortest one first.
fn documenting(data: &Value, asked: &str, typing: bool) -> Vec<Value> {
    let start = asked.to_ascii_lowercase();
    let field = asked.rsplit('.').next().unwrap_or(asked);
    let shows = |example: &&Value| {
        if let Some(fields) = example["fields"].as_str() {
            return spells(fields, field);
        }
        ["html", "react"]
            .iter()
            .any(|format| spells(text(&example[*format]), field))
    };
    let mut found = Vec::new();
    for item in references(data) {
        let guide = item["category"] == "Guide";
        let away = names(item)
            .filter_map(|name| {
                let name = name.to_ascii_lowercase();
                match name.strip_prefix(&start) {
                    Some("") => Some(0),
                    // `closable` is what `items[].closable` ends with.
                    _ if name.rsplit('.').next() == Some(&start) => Some(1),
                    rest => rest.filter(|_| typing).map(|rest| 1 + rest.len()),
                }
            })
            .min()
            // A guide has no reference. It says in words what data-look and data-density do.
            .or_else(|| {
                let word = start.strip_prefix("data-").filter(|_| guide)?;
                words(&text(&item["description"]).to_ascii_lowercase())
                    .any(|other| other == word)
                    .then_some(1)
            });
        if let Some(away) = away {
            // --fui-field-gap is of the field, before it is of all that have a field inside. And
            // data-theme is of the guide that explains it, before it is of all that have it.
            let own = guide && away == 0
                || ["--fui-", "data-", "fui:"]
                    .iter()
                    .find_map(|kind| start.strip_prefix(kind))
                    .and_then(|name| name.strip_prefix(text(&item["id"])))
                    .is_some_and(|rest| rest.is_empty() || rest.starts_with('-'));
            let examples = rows(&item["examples"]);
            let shown = examples.iter().find(shows);
            let mut result = summary(item);
            if let Some(example) = shown.or(examples.first()) {
                result["examples"] = json!([example_ref(example)]);
                if guide {
                    result["url"] = example["url"].clone();
                }
            }
            found.push(((away, !own, shown.is_none()), result));
        }
    }
    let known = found.iter().any(|((away, ..), _)| *away < 2);
    found.retain(|((away, ..), _)| !known || *away < 2);
    found.sort_by_key(|(score, _)| *score);
    found.into_iter().map(|(_, result)| result).collect()
}

pub(super) fn search(data: &Value, query: &str, json: bool) -> Result<String, String> {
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
    let name = single(query);
    let mut results = name
        .filter(|name| technical(name))
        .map(|name| documenting(data, name, true))
        .unwrap_or_default();
    if results.is_empty() {
        results = matching(data, &key, terms, false);
        // "summary" is a word before it is a prop.
        for item in name.map_or_else(Vec::new, |name| documenting(data, name, false)) {
            if results.iter().all(|other| other["id"] != item["id"]) {
                results.push(item);
            }
        }
    }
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
        if let Some(section) = item["section"].as_str() {
            out.push_str(&format!("  under {section}\n"));
        }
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
    let mut guides = Vec::new();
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
        let alias = aliases.iter().position(|v| compact(v) == key);
        // A guide doesn't compete with task searches. It comes after what does the task.
        if item["category"] == "Guide" && exact == 0 && alias.is_none() {
            // "react" says nothing of a task, and here it is all that was asked.
            let asked = if terms.is_empty() { &[key][..] } else { terms };
            guides.extend(guide_about(item, asked, loose));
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
        .chain(guides)
        .collect::<Vec<_>>();
    if results.is_empty() {
        by_name.sort_by_key(|(words, _)| std::cmp::Reverse(*words));
        results.extend(by_name.into_iter().map(|(_, result)| result));
    }
    results
}

/// What someone means with another name for a component ("modal") or a slip ("dilog").
fn suggestion<'a>(data: &'a Value, key: &str) -> Option<&'a str> {
    let alias = |item: &Value| {
        let parts = rows(&item["sections"]).iter();
        let at = strings(&item["aliases"])
            .chain(strings(&item["words"]))
            .chain(parts.flat_map(|part| strings(&part["words"])))
            .position(|name| compact(name) == key)?;
        Some((item["category"] == "Guide", at))
    };
    references(data)
        .filter_map(|item| Some((alias(item)?, text(&item["id"]))))
        .min_by_key(|(at, _)| *at)
        .map(|(_, id)| id)
        .or_else(|| {
            let ids = references(data).map(|item| text(&item["id"])).collect();
            crate::check::closest(key, &ids)
        })
}

/// A page of the site that explains something, as Markdown.
fn guide(data: &Value, item: &Value, page: &str, json: bool) -> String {
    let examples = rows(&item["examples"]);
    if json {
        let mut result = summary(item);
        result["exports"] = item["exports"].clone();
        result["format"] = json!("markdown");
        result["text"] = json!(page);
        result["examples"] = examples.iter().map(example_ref).collect();
        return response(data, result);
    }
    let mut lines = vec![
        text(&item["name"]).to_owned(),
        text(&item["description"]).to_owned(),
        format!("\n{}\n", page.trim_end()),
    ];
    lines.extend(example_ids(examples));
    lines.push(address(item));
    lines.join("\n") + "\n"
}

fn example_ids(examples: &[Value]) -> Option<String> {
    let ids = examples.iter().map(|ex| text(&ex["id"]));
    (examples.len() > 1).then(|| {
        format!(
            "\nExamples (--example)  {}",
            ids.collect::<Vec<_>>().join(", ")
        )
    })
}

fn address(item: &Value) -> String {
    env!("CARGO_PKG_HOMEPAGE").to_owned() + text(&item["url"])
}

pub(super) fn docs(data: &Value, args: &[&str], json: bool) -> Result<String, String> {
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
    let (rank, item) = references(data)
        .map(|item| (identity(item, &key), item))
        .filter(|(rank, _)| *rank > 0 && !key.is_empty())
        .max_by_key(|(rank, _)| *rank)
        .ok_or_else(|| match suggestion(data, &key) {
            _ if technical(id) && !documenting(data, id, false).is_empty() => {
                format!("'{id}' is a name in the reference. Run fui search {id} to find where.")
            }
            Some(near) => format!("Unknown component '{id}'. Did you mean fui docs {near}?"),
            None => format!("Unknown component '{id}'. Run fui search to find a component."),
        })?;
    let examples = rows(&item["examples"]);
    // `stack` is the guide, and Theme one export with its example.
    if let Some(page) = item["text"].as_str() {
        let whole = format.is_none() && example_id.is_none() && !raw;
        if whole && (rank == 3 || examples.is_empty()) {
            return Ok(guide(data, item, page, json));
        }
        if examples.is_empty() {
            return Err(format!(
                "The guide {} has no examples of its own. Run fui docs {} for all of it.",
                text(&item["name"]),
                text(&item["id"])
            ));
        }
    }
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
    lines.extend(example_ids(examples));
    lines.push(address(example));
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
    lines.push(format!(
        "{} catalog entries, {} examples, schema {}",
        data["componentCount"], data["exampleCount"], data["schemaVersion"]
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
                "componentCount": data["componentCount"], "exampleCount": data["exampleCount"],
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

pub(super) fn catalog(command: &str) -> Result<Value, String> {
    let mut bytes = Vec::new();
    let raw: &[u8] = if command == "info" {
        include_bytes!("../generated/info.json")
    } else {
        let archive: &[u8] = if command == "search" {
            include_bytes!("../generated/search.json.gz")
        } else {
            include_bytes!("../generated/catalog.json.gz")
        };
        GzDecoder::new(archive)
            .read_to_end(&mut bytes)
            .map_err(|e| format!("Cannot unpack the Forma catalog: {e}"))?;
        &bytes
    };
    let data: Value =
        serde_json::from_slice(raw).map_err(|e| format!("Invalid Forma catalog: {e}"))?;
    if data["schemaVersion"] != 1 || data["version"] != env!("CARGO_PKG_VERSION") {
        return Err("The catalog version does not match this CLI.".into());
    }
    Ok(data)
}

fn query(data: &Value, args: &[&str], json: bool) -> Result<String, String> {
    if args
        .iter()
        .any(|arg| arg.starts_with('-') && !arg.starts_with("--fui-") && *arg != "--")
    {
        return Err("Invalid arguments. Run fui search --help.".into());
    }
    // `--` says that what follows is no option, as in other programs.
    let words = args
        .iter()
        .copied()
        .filter(|arg| *arg != "--")
        .collect::<Vec<_>>();
    search(data, &words.join(" "), json)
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
        let data = catalog(command)?;
        match command {
            "docs" => docs(&data, &args, json)?,
            "info" if args.is_empty() => info(
                &data,
                &std::env::current_dir().map_err(|e| e.to_string())?,
                json,
            )?,
            "search" => query(&data, &args, json)?,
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
    fn search_index_keeps_ranked_results_and_example_links() {
        let docs = catalog("docs").unwrap();
        let index = catalog("search").unwrap();
        for term in [
            "data-form",
            "[data-format]",
            "fui:kanban-move",
            "var(--fui-button-gap)",
            "items[].closable",
            "closable",
            "onValueChange",
            "Cluster",
            "sign in",
            "confirm delete",
            "installation with tailwind",
        ] {
            assert_eq!(
                search(&index, term, true),
                search(&docs, term, true),
                "{term}"
            );
        }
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
    fn documented_names_find_their_components() {
        let mut data = fixture();
        data["components"][1]["names"] = json!(["data-format", "dateFormat", "items[].icon"]);
        data["components"][1]["examples"][1]["react"] = json!("<Input dateFormat=\"iso\" />");
        data["components"][1]["tokens"] =
            json!([{"name":"--fui-input-gap"}, {"name":"--fui-dialog-bg"}]);
        data["components"][2]["names"] = json!(["data-format-label", "fui:sort", "dateFormat"]);
        data["components"][2]["tokens"] = json!([{"name":"--fui-dialog-bg"}]);
        data["guides"] = json!([{"id":"theming","name":"Theming","category":"Guide",
            "description":"Theme scopes a look.","names":["--fui-accent"],
            "examples":[{"id":"default","name":"Theme","url":"/guides/theming/#looks"}]}]);
        let ids = |query| {
            let hits = parse(search(&data, query, true))["results"].clone();
            rows(&hits)
                .iter()
                .map(|hit| text(&hit["id"]).to_owned())
                .collect::<Vec<_>>()
        };
        for (query, wanted) in [
            ("data-format", &["input"][..]),
            ("data-format=\"iso\"", &["input"]),
            ("[data-format]", &["input"]),
            // Still being typed, and the beginning of two.
            ("data-form", &["input", "dialog"]),
            ("fui:sort", &["dialog"]),
            ("--fui-dialog-bg", &["dialog", "input"]),
            ("var(--fui-input-gap)", &["input"]),
            ("--fui-accent", &["theming"]),
            ("data-look", &["theming"]),
            ("items[].icon", &["input"]),
            ("icon", &["input"]),
            // The one with an example that shows it comes first.
            ("dateFormat", &["input", "dialog"]),
            ("dateformat", &["input", "dialog"]),
            ("data-fui=\"dialog\"", &["dialog"]),
            ("--fui-nothing", &[]),
        ] {
            assert_eq!(ids(query), wanted, "{query}");
        }
        let hit = parse(search(&data, "dateFormat", true))["results"][0].clone();
        assert_eq!(hit["examples"][0]["id"], "checked-address");
        assert!(run("search", &["--fui-accent".into()]).is_ok());
        assert!(run("search", &["--other".into()]).is_err());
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
    fn guides_are_found_and_shown_as_text() {
        let mut data = fixture();
        data["guides"] = json!([
            {"id":"uploads","name":"Uploads","category":"Guide","url":"/guides/uploads/",
             "description":"Files in parts.","text":"## In PHP\n\nText.\n","examples":[],
             "words":["dialog"],
             "sections":[{"id":"php","name":"A server in PHP","words":["cookies"]}]},
            {"id":"stack","name":"Stack and cluster","category":"Guide","url":"/guides/stack/",
             "description":"Even space.","text":"## Stack\n","exports":["Stack","Cluster"],
             "examples":[{"id":"default","name":"Stack","html":"<div></div>\n","url":"/guides/stack/#stack"},
                {"id":"cluster","name":"Cluster","html":"<p></p>\n","url":"/guides/stack/#cluster"}]}]);
        let hits = |query| parse(search(&data, query, true))["results"].clone();
        assert_eq!(hits("uploads")[0]["url"], "/guides/uploads/");
        for query in ["cookies", "server in php", "uploads with cookies"] {
            let first = &hits(query)[0];
            assert_eq!(first["url"], "/guides/uploads/#php", "{query}");
            assert_eq!(first["section"], "A server in PHP");
        }
        // What does a task comes before what a guide says of it.
        assert_eq!(hits("dialog")[0]["id"], "dialog");
        assert_eq!(rows(&hits("dialog")).last().unwrap()["id"], "uploads");

        let shown = docs(&data, &["uploads"], false).unwrap();
        assert!(shown.starts_with("Uploads\nFiles in parts.\n\n## In PHP\n\nText.\n"));
        assert!(shown.ends_with("/guides/uploads/\n"));
        let page = parse(docs(&data, &["Uploads"], true));
        assert_eq!(page["text"], "## In PHP\n\nText.\n");
        assert_eq!(page["format"], "markdown");
        for option in [&["--code"][..], &["--format", "react"], &["--example", "a"]] {
            let error = docs(&data, &[&["uploads"], option].concat(), false).unwrap_err();
            assert!(error.contains("fui docs uploads"), "{error}");
        }
        assert!(
            docs(&data, &["cookies"], false)
                .unwrap_err()
                .contains("fui docs uploads?")
        );
        // The name of a guide is the whole page, the name of an export its example.
        assert_eq!(parse(docs(&data, &["stack"], true))["text"], "## Stack\n");
        assert_eq!(
            docs(&data, &["stack", "--code"], false).unwrap(),
            "<div></div>\n"
        );
        assert_eq!(parse(docs(&data, &["Cluster"], true))["code"], "<p></p>\n");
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
