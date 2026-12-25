//! Evaluate the pre-parsed selector groups embedded by scripts/fui-css.mjs.
//! Nothing here parses, executes or rewrites user CSS.
use serde_json::Value;
use std::collections::BTreeSet;

type Names = BTreeSet<String>;

pub fn expand(data: &Value, mut names: Names) -> Names {
    let mut pending = names.iter().cloned().collect::<Vec<_>>();
    while let Some(name) = pending.pop() {
        if let Some(children) = data["dependencies"][&name].as_array() {
            for child in children.iter().filter_map(Value::as_str) {
                if names.insert(child.into()) {
                    pending.push(child.into());
                }
            }
        }
    }
    names
}

fn group(raw: &Value, names: &Names, output: &mut String) -> bool {
    let list = raw.as_array().unwrap();
    let start = output.len();
    let mut any = false;
    'branches: for branch in &list[1..] {
        let checkpoint = output.len();
        if any {
            output.push(',');
        }
        for item in branch.as_array().unwrap() {
            if let Some(text) = item.as_str() {
                output.push_str(text);
                continue;
            }
            let key = item[0].as_str().unwrap();
            let possible = if key.starts_with(':') {
                output.push_str(key);
                output.push('(');
                let found = group(&item[1], names, output);
                output.push(')');
                found
            } else {
                output.push_str(item[1].as_str().unwrap());
                names.contains(key)
            };
            if !possible {
                output.truncate(checkpoint);
                continue 'branches;
            }
        }
        // :is, :has and nested rules take the specificity of the strongest
        // alternative. Keep the original list if any one alternative survives.
        if let Some(full) = list[0].as_str() {
            output.truncate(start);
            output.push_str(full);
            return true;
        }
        any = true;
    }
    any
}

// Only drop keyframes once we know the declarations that survived. Preserve
// the original position, including any surrounding media and layer conditions.
fn render<'a>(
    rules: &'a Value,
    names: &Names,
    result: &mut String,
    animations: &mut Vec<(&'a str, std::ops::Range<usize>)>,
) {
    for rule in rules.as_array().unwrap() {
        if let Some(raw) = rule.as_str() {
            result.push_str(raw);
            continue;
        }
        let start = result.len();
        if let Some(head) = rule[0].as_str() {
            result.push_str(head);
        } else if !group(&rule[0], names, result) {
            continue;
        }
        result.push('{');
        let body = result.len();
        if let Some(declarations) = rule[1].as_str() {
            result.push_str(declarations);
        } else {
            render(&rule[1], names, result, animations);
        }
        if result.len() == body {
            result.truncate(start);
        } else {
            result.push('}');
            if let Some(name) = rule[0].as_str().and_then(|s| s.strip_prefix("@keyframes ")) {
                animations.push((name, start..result.len()));
            }
        }
    }
}

pub fn generate(data: &Value, names: &Names) -> String {
    if names.is_empty() {
        return String::new();
    }
    let mut keys = names.clone();
    for (group, owners) in data["groups"].as_object().unwrap() {
        if owners
            .as_array()
            .unwrap()
            .iter()
            .filter_map(Value::as_str)
            .any(|n| names.contains(n))
        {
            keys.insert(group.clone());
        }
    }
    let mut result =
        String::from("@layer theme,base,fui.tokens,fui.looks,fui.components,components,utilities;");
    let mut animations = Vec::new();
    render(&data["rules"], &keys, &mut result, &mut animations);
    for (name, range) in animations.into_iter().rev() {
        if !result[..range.start].contains(name) && !result[range.end..].contains(name) {
            result.replace_range(range, "");
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn filter_branches_without_weakening_specificity() {
        let names = Names::from(["button".into()]);
        let mut out = String::new();
        let alternatives = json!([
            null,
            [["chart", "[data-fui=chart]"]],
            [["button", "[data-fui=button]"]]
        ]);
        assert!(group(&alternatives, &names, &mut out));
        assert_eq!(out, "[data-fui=button]");
        let nested = json!([null, [[":where", alternatives], ":hover"]]);
        out.clear();
        assert!(group(&nested, &names, &mut out));
        assert_eq!(out, ":where([data-fui=button]):hover");
        let retained = json!([
            "#heavy,.button",
            [["chart", "#heavy"]],
            [["button", ".button"]]
        ]);
        out.clear();
        assert!(group(&retained, &names, &mut out));
        assert_eq!(out, "#heavy,.button");
    }
}
