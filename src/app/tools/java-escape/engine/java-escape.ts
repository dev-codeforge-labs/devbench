export interface EscapeOptions { escapeNonAscii?: boolean }
function unicodeEscape(code: number): string { return `\\u${code.toString(16).padStart(4, '0')}`; }
export function toJavaLiteral(text: string, options: EscapeOptions = {}): string {
  let result = '"';
  for (const c of text) { const n=c.codePointAt(0)!; switch (c) {
    case '\\': result += '\\\\'; break; case '"': result += '\\"'; break;
    case '\n': result += '\\n'; break; case '\r': result += '\\r'; break; case '\t': result += '\\t'; break; case '\b': result += '\\b'; break; case '\f': result += '\\f'; break;
    default: if (n < 32 || n === 127 || (options.escapeNonAscii && n > 126)) { if (n < 65536) result += unicodeEscape(n); else { const x=n-65536; result += unicodeEscape(55296+(x>>10))+unicodeEscape(56320+(x&1023)); } } else result += c;
  } } return result + '"';
}
export function fromJavaLiteral(input: string): string {
  if (!input.startsWith('"') || !input.endsWith('"') || input.length < 2) throw new SyntaxError('Expected quoted Java literal');
  const s=input.slice(1,-1); let out='';
  for(let i=0;i<s.length;i++){ const c=s[i]; if(c!=='\\'){ if(c==='"'||c==='\n'||c==='\r') throw new SyntaxError('Invalid Java literal'); out+=c; continue; }
    if(++i>=s.length) throw new SyntaxError('Incomplete escape'); const e=s[i]; const map:Record<string,string>={b:'\b',t:'\t',n:'\n',f:'\f',r:'\r','"':'"',"'":"'",'\\':'\\',s:' '};
    if(e in map){out+=map[e];continue;} if(/[0-7]/.test(e)){let oct=e;const max=/[0-3]/.test(e)?3:2;while(oct.length<max&&/[0-7]/.test(s[i+1]||''))oct+=s[++i];out+=String.fromCharCode(parseInt(oct,8));continue;} throw new SyntaxError('Invalid Java escape');
  } return out;
}
export function toTextBlock(text:string,joinLines=false):string { const lines=text.replace(/\r\n?/g,'\n').split('\n'); if(lines.at(-1)==='') lines.pop(); const body=lines.map(line=>{const clean=line.replace(/ +$/g,'');return clean.replace(/"""/g,'\\"""')+'\\s'.repeat(line.length-clean.length);}).join(joinLines?'\\\n':'\n'); return `"""\n${body}\n"""`; }
export function fromTextBlock(block:string):string { if(!block.startsWith('"""')||!block.endsWith('"""'))throw new SyntaxError('Expected text block'); let body=block.slice(3,-3).replace(/^\r?\n/,''); const lines=body.split(/\r?\n/); if(lines.at(-1)==='') lines.pop(); const nonblank=lines.filter(x=>x.trim()); const indent=nonblank.length?Math.min(...nonblank.map(x=>x.match(/^ */)![0].length)):0; body=lines.map(x=>x.slice(Math.min(indent,x.match(/^ */)![0].length))).join('\n').replace(/\\\n/g,''); return body.replace(/\\(s|[btnfr"'\\])/g,(_m,e:string)=>({s:' ',b:'\b',t:'\t',n:'\n',f:'\f',r:'\r','"':'"',"'":"'",'\\':'\\'}[e]||'')); }
export function toUnicodeEscapes(text:string,options:EscapeOptions={escapeNonAscii:true}):string {let out='';for(const c of text){const n=c.codePointAt(0)!;if(options.escapeNonAscii===false&&n<=126)out+=c;else if(n<65536)out+=unicodeEscape(n);else{const x=n-65536;out+=unicodeEscape(55296+(x>>10))+unicodeEscape(56320+(x&1023));}}return out;}
export function fromUnicodeEscapes(text:string):string{return text.replace(/\\u([\da-fA-F]{4})/g,(_m,h:string)=>String.fromCharCode(parseInt(h,16)));}
export function escapeProperties(text:string):string {let out='';for(let i=0;i<text.length;i++){const c=text[i];if(c==='\\')out+='\\\\';else if(c==='\n')out+='\\n';else if(c==='\r')out+='\\r';else if(c==='\t')out+='\\t';else if(c===' '&&i===0)out+='\\ ';else if(':=#!'.includes(c))out+='\\'+c;else out+=c;}return out;}
export function unescapeProperties(text:string):string{return text.replace(/\\(u[\da-fA-F]{4}|.)/gs,(_m,e:string)=>e[0]==='u'&&/^u[\da-fA-F]{4}$/.test(e)?String.fromCharCode(parseInt(e.slice(1),16)):({n:'\n',r:'\r',t:'\t',f:'\f'}[e]??e));}