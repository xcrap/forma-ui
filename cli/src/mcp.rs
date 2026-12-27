//! An offline, read-only MCP server. Tool arguments are catalog keys, never
//! filenames, executable commands or URLs.
use crate::catalog;
use serde_json::{Value, json};
use std::io::{self, BufRead, Read};

pub const HELP: &str =
    "fui mcp\nServe Forma's bundled search, docs and version tools over MCP stdio.";
const MODERN: &str = "2026-07-28";
const LEGACY: [&str; 4] = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

fn tools() -> Value {
    let mut list = json!([
      {"name":"forma_search","description":"Find Forma components, guides and patterns by task, name, attribute or token. Use an id from the results with forma_docs.",
       "inputSchema":{"type":"object","properties":{"query":{"type":"string","minLength":1,"maxLength":512}},"required":["query"],"additionalProperties":false}},
      {"name":"forma_docs","description":"Read versioned Forma documentation and exact example code. Supply an example slug to request a specific variant.",
       "inputSchema":{"type":"object","properties":{"id":{"type":"string","minLength":1,"maxLength":512},"format":{"type":"string","enum":["html","react","tailwind"]},"example":{"type":"string","minLength":1,"maxLength":512}},"required":["id"],"additionalProperties":false}},
      {"name":"forma_info","description":"Get the version, build ID and number of components and examples in this offline catalog.",
       "inputSchema":{"type":"object","properties":{},"additionalProperties":false}}
    ]);
    for tool in list.as_array_mut().unwrap() {
        tool["annotations"] = json!({"readOnlyHint":true,"openWorldHint":false});
    }
    list
}

fn invoke(data: &Value, params: &Value) -> Result<Value, &'static str> {
    let name = params["name"].as_str().ok_or("Missing tool name")?;
    let fields: &[&str] = match name {
        "forma_search" => &["query"],
        "forma_docs" => &["id", "format", "example"],
        "forma_info" => &[],
        _ => return Err("Unknown tool"),
    };
    let args = &params["arguments"];
    if let Some(args) = params.get("arguments") {
        for (key, value) in args.as_object().ok_or("Expected an arguments object")? {
            if !fields.contains(&key.as_str())
                || !value
                    .as_str()
                    .is_some_and(|s| !s.trim().is_empty() && s.chars().count() <= 512)
            {
                return Err("Invalid tool arguments");
            }
        }
    }
    let output = match name {
        "forma_search" => {
            catalog::search(data, args["query"].as_str().ok_or("Missing query")?, true)
        }
        "forma_docs" => {
            let id = args["id"].as_str().ok_or("Missing id")?;
            if id.starts_with('-') {
                return Err("Invalid id");
            }
            let mut query = vec![id];
            if let Some(fmt) = args["format"].as_str() {
                if !matches!(fmt, "html" | "react" | "tailwind") {
                    return Err("Invalid format");
                }
                query.extend(["--format", fmt]);
            }
            if let Some(example) = args["example"].as_str() {
                query.extend(["--example", example]);
            }
            catalog::docs(data, &query, true)
        }
        _ => catalog::catalog("info").map(|v| v.to_string()),
    };
    let failed = output.is_err();
    let text = output.unwrap_or_else(|e| e);
    Ok(json!({"isError":failed,"content":[{"type":"text","text":text.trim_end()}]}))
}

fn error(id: &Value, code: i32, message: &str) -> Value {
    json!({"jsonrpc":"2.0","id":id,"error":{"code":code,"message":message}})
}

fn reply(data: &Value, msg: &Value) -> Option<Value> {
    let id = &msg["id"];
    if msg["jsonrpc"] != "2.0"
        || !msg["method"].is_string()
        || (msg.get("id").is_some() && !(id.is_string() || id.is_i64() || id.is_u64()))
    {
        return Some(error(&Value::Null, -32600, "Invalid request"));
    }
    msg.get("id")?; // Notifications have no reply.
    let params = &msg["params"];
    if msg.get("params").is_some() && !params.is_object() {
        return Some(error(id, -32602, "Invalid params"));
    }
    let version = &params["_meta"]["io.modelcontextprotocol/protocolVersion"];
    let server = json!({"name":"formafui","version":env!("CARGO_PKG_VERSION")});
    let modern = !version.is_null() || msg["method"] == "server/discover";
    if !version.is_null() && version != MODERN {
        let mut response = error(id, -32022, "Unsupported protocol version");
        response["error"]["data"] = json!({"supported":[MODERN],"requested":version});
        return Some(response);
    }
    let mut result = match msg["method"].as_str()? {
        "initialize" => {
            let Some(requested) = params["protocolVersion"].as_str() else {
                return Some(error(id, -32602, "Missing protocolVersion"));
            };
            let version = if LEGACY.contains(&requested) {
                requested
            } else {
                LEGACY[0]
            };
            json!({"protocolVersion":version,"capabilities":{"tools":{}},"serverInfo":server})
        }
        "server/discover" => json!({"supportedVersions":[MODERN],"capabilities":{"tools":{}}}),
        "ping" => json!({}),
        "tools/list" => json!({"tools":tools()}),
        "tools/call" => match invoke(data, params) {
            Ok(answer) => answer,
            Err(reason) => return Some(error(id, -32602, reason)),
        },
        _ => return Some(error(id, -32601, "Method not found")),
    };
    if modern {
        result["resultType"] = json!("complete");
        result["_meta"] = json!({"io.modelcontextprotocol/serverInfo":server});
    }
    Some(json!({"jsonrpc":"2.0","id":id,"result":result}))
}

pub fn serve() -> Result<(), String> {
    let data = catalog::catalog("docs")?;
    let mut input = io::stdin().lock();
    let mut line = Vec::new();
    const LIMIT: u64 = 1024 * 1024;
    loop {
        line.clear();
        let size = input
            .by_ref()
            .take(LIMIT)
            .read_until(b'\n', &mut line)
            .map_err(|e| e.to_string())?;
        if size == 0 {
            break;
        }
        let response = if size == LIMIT as usize && !line.ends_with(b"\n") {
            input.skip_until(b'\n').map_err(|e| e.to_string())?;
            Some(error(&Value::Null, -32600, "Request too large"))
        } else {
            match serde_json::from_slice(&line) {
                Ok(msg) => reply(&data, &msg),
                Err(_) => Some(error(&Value::Null, -32700, "Parse error")),
            }
        };
        if let Some(response) = response
            && !crate::print(format!("{response}\n"))?
        {
            break;
        }
    }
    Ok(())
}
