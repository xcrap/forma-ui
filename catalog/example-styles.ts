import previewStyles from './styles/preview.css?raw';

/*
  Some examples lay out their own text or pictures with a few rules from preview.css. Those rules
  are not in the library, so the page prints the ones that a sample matches next to its code, and
  they are copied with it.
*/
const sheet = new CSSStyleSheet();
sheet.replaceSync(previewStyles);

/** Rules about the stage around a sample, which a copied sample does not need. */
const stage = /\[data-preview-content\]|\[data-example|\.detail-stage|\[data-doc-example/;
/** What a parsed document can never match: states, directions and generated boxes. */
const unmatched =
  /::[\w-]+(\([^)]*\))?|:(hover|active|focus-visible|focus-within|focus|checked|open|popover-open|dir\([^)]*\))/g;

/** Without those parts. What is left empty, like `:has()`, would not parse. */
const plain = (selector: string) =>
  selector.replaceAll(unmatched, '').replaceAll(/:(has|is|where|not)\(\s*\)/g, '');

const indent = (text: string) => text.replace(/^(?=.)/gm, '  ');

function declarations({ cssText }: CSSStyleDeclaration) {
  return cssText
    .split(/;\s*/)
    .filter(Boolean)
    .map((line) => line + ';\n')
    .join('');
}

function print(rules: CSSRuleList, sample: Document, nested = false): string {
  return Array.from(rules, (rule) => {
    if (rule instanceof CSSStyleRule) {
      const inner = print(rule.cssRules, sample, true);
      if (!nested) {
        if (stage.test(rule.selectorText)) return '';
        if (!sample.querySelector(plain(rule.selectorText) || '*')) return '';
      }
      const body = declarations(rule.style) + inner;
      return body && rule.selectorText + ' {\n' + indent(body) + '}\n';
    }
    if (rule instanceof CSSGroupingRule) {
      const body = print(rule.cssRules, sample, nested);
      return (
        body && rule.cssText.slice(0, rule.cssText.indexOf('{')) + '{\n' + indent(body) + '}\n'
      );
    }
    // Declarations that follow a nested rule.
    return 'style' in rule ? declarations(rule.style as CSSStyleDeclaration) : '';
  }).join('');
}

export function stylesFor(html: string) {
  return print(sheet.cssRules, new DOMParser().parseFromString(html, 'text/html')).trim();
}

/** The example as it works in a page of its own: its rules, if it has any, then its markup. */
export const withStyles = (html: string, styles: string) =>
  (styles && `<style>\n${indent(styles)}\n</style>\n\n`) + html;

/** Find the column the sample occupies without adding it to the live page or running scripts. */
export function exampleWidth(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const frame = template.content.ownerDocument.createElement('main');
  frame.setAttribute('data-preview-content', '');
  frame.append(template.content);
  // The phone navbar and single stat size the component itself. Only let a sole child
  // set the column width, so a narrow item cannot also constrain its siblings.
  const child = frame.childElementCount === 1 ? frame.firstElementChild : null;
  let width = 'fit-content';
  let max = '100%';
  for (const rule of sheet.cssRules) {
    if (!(rule instanceof CSSStyleRule) || !rule.selectorText.startsWith('[data-preview-content]'))
      continue;
    if (frame.matches(rule.selectorText) || child?.matches(rule.selectorText)) {
      width = rule.style.inlineSize || width;
      max = rule.style.maxInlineSize || max;
    }
  }
  return { width, max };
}
