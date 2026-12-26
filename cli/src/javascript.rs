use serde_json::Value;
use std::collections::BTreeSet;

fn visit<'a>(
    chunks: &'a Value,
    id: &'a str,
    selected: &mut BTreeSet<&'a str>,
) -> Result<(), String> {
    if selected.insert(id) {
        let deps = chunks[id]["deps"]
            .as_array()
            .ok_or_else(|| format!("Missing JavaScript chunk {id}"))?;
        for dep in deps {
            let child = dep
                .as_str()
                .ok_or_else(|| format!("Bad dependency in {id}"))?;
            visit(chunks, child, selected)?;
        }
    }
    Ok(())
}

/// Several names can share a single behavior module.
pub fn entries<'a>(data: &'a Value, names: &BTreeSet<String>) -> BTreeSet<&'a str> {
    names
        .iter()
        .filter_map(|name| data["entries"][name].as_str())
        .collect()
}

/// Link the behavior lists chosen by the scanner into one classic browser script.
pub fn bundle(data: &Value, names: &BTreeSet<String>) -> Result<String, String> {
    let entries = entries(data, names);
    if entries.is_empty() {
        return Ok(String::new());
    }
    let start = data["start"].as_str().ok_or("Missing JavaScript entry")?;
    let chunks = &data["chunks"];
    let mut selected = BTreeSet::new();
    for &entry in entries.iter().chain([&start]) {
        visit(chunks, entry, &mut selected)?;
    }

    // Module factories share a cache so dependencies and their state only exist once.
    // Lazy imports still wait for the behavior to need them, with no network request.
    let mut js = String::from(
        r#"(()=>{"use strict";const __fuiBehaviors=[],__fuiExport=(o,g)=>{Object.defineProperty(o,"__esModule",{value:true});for(const k of Object.keys(g))Object.defineProperty(o,k,{enumerable:true,get:g[k]})},c={},r=i=>{if(!c[i]){const m=c[i]={exports:{}};f[i](m,m.exports,r)}return c[i].exports},f={"#,
    );
    for id in selected {
        let range = &chunks[id]["code"];
        let code = range
            .as_str()
            .or_else(|| {
                let from = range[0].as_u64()? as usize;
                let to = range[1].as_u64()? as usize;
                include_str!("../generated/modules.bin").get(from..to)
            })
            .ok_or_else(|| format!("Missing JavaScript code for {id}"))?;
        js.push_str(&serde_json::to_string(id).unwrap());
        js.push_str(":(module,exports,require)=>{");
        js.push_str(code);
        js.push_str("},");
    }
    js.push_str("};");
    for entry in entries.into_iter().chain([start]) {
        js.push_str("r(");
        js.push_str(&serde_json::to_string(entry).unwrap());
        js.push_str(");");
    }
    js.push_str("})();\n");
    Ok(js)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn links_shared_modules_and_aliases_once() {
        let data = json!({
            "entries": {"field":"field.js", "settings-row":"field.js", "tabs":"tabs.js", "editor":"editor.js"},
            "start": "boot.js",
            "chunks": {
                "field.js": {"deps":["common.js"], "code":"field();"},
                "tabs.js": {"deps":["common.js"], "code":"tabs();"},
                "boot.js": {"deps":["common.js"], "code":"mount();"},
                "common.js": {"deps":[], "code":"shared();"},
                "editor.js": {"deps":[], "code":"editor();"}
            }
        });
        let mut names = BTreeSet::from(["button".into()]);
        assert!(bundle(&data, &names).unwrap().is_empty());

        names.extend(["field", "settings-row", "tabs"].map(String::from));
        let js = bundle(&data, &names).unwrap();
        for code in ["field();", "tabs();", "mount();", "shared();"] {
            assert_eq!(js.matches(code).count(), 1);
        }
        assert!(!js.contains("editor.js"));
        assert!(js.ends_with("r(\"boot.js\");})();\n"));
    }
}
