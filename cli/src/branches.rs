//! Which tags of a template always stand on the page together. No template is run, and no
//! language is read in full: whatever is not clear counts as a branch of its own.
use crate::scan::Finder;
use regex::Regex;
use std::collections::BTreeSet;
use std::sync::LazyLock;

/// The same number for two places in a file means that no condition, loop or function
/// stands between them.
pub struct Branches {
    marks: Vec<(usize, Option<usize>)>,
    open: Vec<usize>,
    count: usize,
}

impl Branches {
    pub fn read(text: &str, code: bool) -> Self {
        let mut branches = Self {
            marks: Vec::new(),
            open: vec![0],
            count: 0,
        };
        // Vue and Angular put a condition on the element, and nothing here knows where that ends.
        static ELEMENT: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(r"\s(?:v-(?:if|else|else-if|for)|\*ng(?:If|For))\b").unwrap()
        });
        // Razor and Angular write "@if (…) { … }", Blade "@if (…) … @endif".
        static BRACES: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(r"@(?:if|for|foreach|while|switch)\b\s*\([^\n]*\{").unwrap()
        });
        if ELEMENT.is_match(text) || BRACES.is_match(text) {
            branches.marks.push((0, None));
        } else if code {
            branches.script(text);
        } else {
            branches.template(text);
        }
        branches
    }

    pub fn at(&self, place: usize) -> Option<usize> {
        let after = self.marks.partition_point(|&(start, _)| start <= place);
        after.checked_sub(1).map_or(Some(0), |at| self.marks[at].1)
    }

    fn mark(&mut self, at: usize) {
        self.marks.push((at, self.open.last().copied()));
    }

    fn enter(&mut self) {
        self.count += 1;
        self.open.push(self.count);
    }

    /// The next branch of the same condition.
    fn turn(&mut self) {
        self.open.pop();
        self.enter();
    }

    fn leave(&mut self) {
        self.open.pop();
        // This closes what was opened in a place that we did not understand.
        if self.open.is_empty() {
            self.enter();
        }
    }

    /// JavaScript and JSX. Two elements that are not in one expression are divided by the end
    /// of a bracket, or by what follows an element there: "<A /> : <B />" or "<A />;".
    fn script(&mut self, text: &str) {
        static TOKEN: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r#"=\s*["']|/\*|[{}()>]"#).unwrap());
        static NEXT: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(r#"^[\s"'`]*(?:[:;,]|\|\||&&|\?\?|(?:const|let|var|export|function|class|return)\b)"#)
                .unwrap()
        });
        static END: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\*/").unwrap());
        let mut comments = Finder::new(text, &END);
        let mut at = 0;
        while let Some(token) = TOKEN.find_at(text, at) {
            at = token.end();
            match token.as_str() {
                "{" | "(" => self.enter(),
                "}" => self.leave(),
                ")" => self.leave(),
                ">" => {}
                "/*" => {
                    at = comments.next(at).map_or(at, |end| end.end());
                    continue;
                }
                string => {
                    let quote = &string[string.len() - 1..];
                    at = text[at..].find(quote).map_or(at, |length| at + length + 1);
                    continue;
                }
            }
            if matches!(token.as_str(), ")" | ">") && NEXT.is_match(&text[token.end()..]) {
                self.turn();
            }
            self.mark(token.end());
        }
    }

    fn template(&mut self, text: &str) {
        static TOKEN: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(
                r"(?xs)
                    <\?(?:php\b|=)?(?P<php>.*?)(?:\?>|\z)
                  | (?P<ruby><%)
                  | \{%[-~+]?\s*(?P<twig>\w+)
                  | \{\{[~-]?\s*(?P<bars>[\#/^]|(?:if|with|range|else|end)\b)
                  | \{(?P<svelte>[\#/:])[a-z]
                  | @(?P<blade>[a-z]\w*)(?P<call>\s*\()?
                  | <(?P<end>/)?template\b",
            )
            .unwrap()
        });
        static RUBY: LazyLock<Regex> = LazyLock::new(|| Regex::new("%>").unwrap());
        static TWIG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"%\}").unwrap());
        static CLOSED: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"end").unwrap());
        // What this file ends: "if" for "endif". No word is longer than this.
        let closed = CLOSED.find_iter(text).map(|found| {
            let rest = &text[found.end()..];
            let end = rest.char_indices().take(40);
            let end = end.take_while(|(_, c)| c.is_alphanumeric() || *c == '_');
            &rest[..end.last().map_or(0, |(at, c)| at + c.len_utf8())]
        });
        let closed = closed.collect::<BTreeSet<_>>();
        let ends = |word: &str| {
            let next = closed.range(word..).next();
            next.is_some_and(|next| next.starts_with(word))
        };
        let (mut ruby, mut twig) = (Finder::new(text, &RUBY), Finder::new(text, &TWIG));
        let mut at = 0;
        while let Some(token) = TOKEN.captures_at(text, at) {
            let all = token.get(0).unwrap();
            let word = |name| token.name(name).map(|part| part.as_str());
            at = all.end();
            for (name, end) in [("ruby", &mut ruby), ("twig", &mut twig)] {
                if token.name(name).is_some() {
                    // One that never ends is text.
                    at = end.next(at).map_or(0, |end| end.end());
                }
            }
            if at == 0 {
                at = all.start() + 1;
                continue;
            }
            let ruby = word("ruby").map(|_| &text[all.end()..at - 2]);
            if let Some(code) = word("php").or(ruby) {
                // Markup in a string of the program, and nobody knows when that runs.
                self.marks.push((all.start(), None));
                self.program(code);
            } else if let Some(word) = word("twig").or(word("blade")) {
                match word {
                    "else" | "elseif" | "elsif" | "elif" | "when" | "case" | "default" => {
                        self.turn()
                    }
                    // Of a loop. "@empty($list)" is a condition.
                    "empty" if token.name("call").is_none() => self.turn(),
                    _ if word.starts_with("else") => self.turn(),
                    _ if word.starts_with("end") => self.leave(),
                    _ if ends(word) => self.enter(),
                    _ => continue,
                }
            } else if let Some(word) = word("bars") {
                match word {
                    "/" | "end" => self.leave(),
                    "else" => self.turn(),
                    "^" if text[all.end()..].starts_with('}') => self.turn(),
                    _ => self.enter(),
                }
            } else if let Some(sign) = word("svelte") {
                match sign {
                    "#" => self.enter(),
                    "/" => self.leave(),
                    _ => self.turn(),
                }
            } else if token.name("end").is_some() {
                self.leave();
            } else {
                self.enter();
            }
            self.mark(at);
        }
    }

    /// The code between "<?php" and "?>", or in "<% %>".
    fn program(&mut self, code: &str) {
        static TOKEN: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(
                r"(?x)
                    \}\s*(?P<turn>(?:else|elseif|catch|finally)\b)[^{}]*\{
                  | (?P<enter>\{)
                  | (?P<leave>\})
                  | \b(?P<case>else|elseif|elsif|when|case|default)\b
                  | \b(?P<close>end(?:if|for|foreach|while|switch)?)\b",
            )
            .unwrap()
        });
        // "if (…):" at the end of the program.
        static COLON: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"\b(?:if|for|foreach|while|switch)\b").unwrap());
        let colon = code.trim_end().ends_with(':').then(|| {
            let last = code.rfind(['{', '}', ';']).map_or(0, |at| at + 1);
            COLON.find_at(code, last)
        });
        let colon = colon.flatten().map(|word| word.start());
        // Ruby has no brackets for these: "<% if … %>" and "<% list.each do |item| %>".
        static WORD: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(
                r"^-?\s*(?:if|unless|case|while|until|for|begin)\b|\bdo\b\s*(?:\|[^|]*\|)?\s*-?$",
            )
            .unwrap()
        });
        let mut found = false;
        for token in TOKEN.captures_iter(code) {
            if colon.is_some_and(|at| token.get(0).unwrap().start() >= at) {
                break;
            }
            found = true;
            let has = |name| token.name(name).is_some();
            if has("enter") {
                self.enter();
            } else if has("leave") || has("close") {
                self.leave();
            } else {
                self.turn();
            }
        }
        if colon.is_some() || !found && WORD.is_match(code.trim_end()) {
            self.enter();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn together(text: &str, code: bool) -> bool {
        let branches = Branches::read(text, code);
        let places = text.match_indices("<b>").collect::<Vec<_>>();
        let [(first, _), (second, _)] = places[..] else {
            panic!("{text}")
        };
        let first = branches.at(first);
        first.is_some() && first == branches.at(second)
    }

    #[test]
    fn a_condition_divides_two_tags_in_every_language() {
        for text in [
            "<?php if ($a) { ?><b><?php } else { ?><b><?php } ?>",
            "<?php if ($a) { ?><b><?php } elseif ($b) { ?><b><?php } ?>",
            "<?php if ($a): ?><b><?php else: ?><b><?php endif; ?>",
            "<?php if ($a): ?><b><?php endif; if (!$a): ?><b><?php endif; ?>",
            "<?php if ($a) { ?><b><?php return; } ?><b>",
            "<b><?php if ($a) { ?><b><?php } ?>",
            "<?php switch ($a) { case 1: ?><b><?php break; default: ?><b><?php } ?>",
            "<?php switch ($a): case 1: ?><b><?php break; case 2: ?><b><?php endswitch ?>",
            "<?= match ($a) { 1 => '<b>', default => '<b>' } ?>",
            "<?php function a() { return '<b>'; } function b() { return '<b>'; }",
            "<b><?php foreach ($list as $item) { ?><b><?php } ?>",
            "@if ($a) <b> @else <b> @endif",
            "@if ($a) <b> @endif @unless ($a) <b> @endunless",
            "@forelse ($list as $item) <b> @empty <b> @endforelse",
            "@switch($a) @case(1) <b> @break @default <b> @endswitch",
            "@if (a) { <b> } @else { <b> }",
            "{% if a %}<b>{% elseif b %}<b>{% endif %}",
            "{%- if a -%}<b>{%- endif -%}<b>",
            "{% case a %}{% when 1 %}<b>{% when 2 %}<b>{% endcase %}",
            "<% if a %><b><% else %><b><% end %>",
            "<% if (a) { %><b><% } else { %><b><% } %>",
            "<% list.each do |item| %><b><% end %><b>",
            "{{#if a}}<b>{{else}}<b>{{/if}}",
            "{{#a}}<b>{{/a}}{{^a}}<b>{{/a}}",
            "{{if .A}}<b>{{else}}<b>{{end}}",
            "{#if a}<b>{:else}<b>{/if}",
            "<p v-if=\"a\"><b></p><p v-else><b></p>",
            "<template><b></template><template><b></template>",
        ] {
            assert!(!together(text, false), "{text}");
        }
        for text in [
            "a ? <b> : <b>",
            "a ? (<b>) : (<b>)",
            "a ? `<b>` : `<b>`",
            "{a && <b>}{!a && <b>}",
            "if (a) return <b>; return <b>;",
            "const A = () => <b>\nconst B = () => <b>",
            "function A() { return <b> } function B() { return <b> }",
        ] {
            assert!(!together(text, true), "{text}");
        }
    }

    #[test]
    fn the_same_branch_stays_one_after_what_is_closed_in_it() {
        for text in [
            "<b> else <b>",
            "<b><?= $name ?>{{ $name }}<% name %><b>",
            "<b><?php if ($a) { ?>x<?php } else { ?>y<?php } ?><b>",
            "<b><?php if ($a): ?>x<?php elseif ($b): ?>y<?php endif; ?><b>",
            "<?php if ($a) { ?><b><?php foreach ($b as $c): ?>x<?php endforeach ?><b><?php } ?>",
            "@section('body') <b> @if ($a) x @else y @endif <b> @endsection",
            "@media print {} me@example.com <b> @csrf <b>",
            "{% block a %}<b>{% for b in c %}x{% else %}y{% endfor %}{% set d = 1 %}<b>{% endblock %}",
            "<b><% if a %>x<% else %>y<% end %><b>",
            "<b><% list.each do |item| %><%= item %><% end %><b>",
            "<b>{{#if a}}x{{else}}y{{/if}}<b>",
            "<b>{#each a as b}{b}{/each}<b>",
        ] {
            assert!(together(text, false), "{text}");
        }
        for text in [
            "<p><b>{name}<i style={{ color: a }} onClick={() => run(a)} title=\"a) :\" /><b></p>",
            "<p><b>{a ? <i /> : <u />} Really: yes, both<b></p>",
        ] {
            assert!(together(text, true), "{text}");
        }
    }
}
