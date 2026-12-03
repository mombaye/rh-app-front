// Extrait les textes français de l'interface (JSX, attributs, toasts, libellés) → src/i18n/fr-strings.json
const ts = require("typescript"); const fs = require("fs"); const path = require("path");
const files = []; (function walk(d){ for (const e of fs.readdirSync(d,{withFileTypes:true})) { const f=path.join(d,e.name); if (e.isDirectory()) walk(f); else if (/\.tsx?$/.test(e.name) && !/\.d\.ts$|\.test\./.test(e.name)) files.push(f);} })("src");
const set = new Map();
const ENT={"&amp;":"&","&nbsp;":"\u00a0","&apos;":"'","&quot;":'"',"&lt;":"<","&gt;":">","&rsquo;":"’","&laquo;":"«","&raquo;":"»","&hellip;":"…","&middot;":"·","&times;":"×","&ndash;":"–","&mdash;":"—"};
const decode = (t) => t.replace(/&[a-z]+;/g, m => ENT[m] ?? m);
const classLike = (t) => t.split(" ").every(w => /^[\w:\-\/\[\].%#()!,]*[-:\/\[\]%#()\d][\w:\-\/\[\].%#()!,]*$/.test(w) && !/[À-ÿ]/.test(w));
const TW = new Set('truncate flex grid hidden block inline relative absolute fixed sticky underline uppercase lowercase capitalize italic border rounded shadow transition ring blur grow shrink sr-only static inline-flex inline-block overflow-hidden font-bold font-semibold font-medium font-mono'.split(' '));
const twLike = (t) => t.replace(/\{\d+\}/g,' ').trim().split(/\s+/).every(w => !w || TW.has(w) || classLike(w) || /^[\w:.\-\/\[\]%#()!]+$/.test(w) && /[-:\/\d]/.test(w));
const add = (t) => { t = decode(t).replace(/\s+/g," ").trim(); if (!t) return; if (classLike(t) || twLike(t)) return;
  if (!/[A-Za-zÀ-ÿ]{2,}/.test(t)) return;
  if (/^[\w./:#@\-\[\]\\%$()*+?^|{}=<>!&,;'"`~]*$/.test(t) && !/ /.test(t)) { if (!/^[A-ZÀ-Ý][a-zà-ÿ]{3,}$/.test(t)) return; } // identifiants/classes/chemins
  if (/^(bg|text|border|flex|grid|px|py|p|m|w|h|rounded|font|hover|focus|space|gap|items|justify|ring|shadow|transition|absolute|relative|fixed|sticky|overflow|min|max|col|row|z|top|left|right|bottom|inset|opacity|cursor|select|truncate|block|inline|hidden|sr-only|animate|divide|from|to|via|leading|tracking|uppercase|whitespace|underline|line|object|aspect|shrink|grow|order|self|place|content|backdrop|blur|outline|disabled|group|peer|md:|lg:|sm:|xl:)[-:\s]/.test(t)) return;
  if (/^(https?:|\/|\.\/|@\/|[a-z]+\/[a-z])/.test(t)) return;
  if (/^[a-z_]+$/.test(t) || /^[A-Z_]+$/.test(t)) return; // snake_case / CONSTANTES
  if (t.length > 300) return;
  set.set(t, (set.get(t)||0)+1); };
for (const f of files) {
  const src = fs.readFileSync(f,"utf8");
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith("x")?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  (function visit(n){
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isImportTypeNode(n) || ts.isTypeNode(n) && !ts.isLiteralTypeNode(n) ) { if (!ts.isLiteralTypeNode(n)) return; }
    if (ts.isLiteralTypeNode(n)) return;
    if (ts.isJsxText(n)) add(n.getText());
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent;
      if (ts.isJsxAttribute(p)) { const nm = p.name.getText(); if (["placeholder","title","aria-label","alt","label","description","subtitle","helperText"].includes(nm)) add(n.text); }
      else if (ts.isCaseClause(p) || (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(p.operatorToken.kind)) || ts.isElementAccessExpression(p) || ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) {}
      else if (ts.isPropertyAssignment(p) && p.initializer === n) { const nm = p.name.getText(); if (!/^(className|id|key|type|path|to|href|src|name|role|variant|color|size|mode|status|kind|icon|field|value|accessor|queryKey|url|method|format|align|target|rel|cls|bg|fill|stroke|fontFamily|fontWeight|border|background|display|position|width|height|style)$/.test(nm)) add(n.text); }
      else if (ts.isCallExpression(p)) { const callee = p.expression.getText(); if (/(toast|alert|confirm|Error|error|success|warning|info|setError|setMsg|setMessage|setFeedback)/.test(callee)) add(n.text); }
      else if (ts.isConditionalExpression(p) || ts.isBinaryExpression(p) || ts.isArrayLiteralExpression(p) || ts.isVariableDeclaration(p) || ts.isReturnStatement(p) || ts.isParenthesizedExpression(p) || ts.isJsxExpression(p) || ts.isPropertyAssignment(p) || ts.isAsExpression(p)) add(n.text);
    }
    else if (ts.isTemplateExpression(n)) {
      const p = n.parent; if (!ts.isTaggedTemplateExpression(p) && !ts.isImportDeclaration(p)) {
        let i = 0; let t = n.head.text; for (const sp of n.templateSpans) { t += "{" + (i++) + "}" + sp.literal.text; }
        if (/[A-Za-zÀ-ÿ]{3,}/.test(t.replace(/\{\d+\}/g,"")) && / /.test(t.trim())) add(t);
      }
    }
    ts.forEachChild(n, visit);
  })(sf);
}
const arr = [...set.keys()].sort();
fs.mkdirSync("src/i18n",{recursive:true});
fs.writeFileSync("/tmp/claude-0/-home-user/6e6fa90e-4291-5586-93e7-50a24f9a4c4a/scratchpad/strings.json", JSON.stringify(arr,null,0));
console.log(arr.length, arr.join("").length);
