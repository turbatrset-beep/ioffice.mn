import { readFileSync } from 'node:fs';
const pdfFont=readFileSync(new URL('./report-font.ttf',import.meta.url)).toString('base64');
const pdfFontMap=JSON.parse(readFileSync(new URL('./report-font-glyphs.json',import.meta.url),'utf8'));

const encode = new TextEncoder();
const bytes = value => typeof value === 'string' ? encode.encode(value) : value;
const decode64 = value => Uint8Array.from(atob(value), char=>char.charCodeAt(0));
const hex16 = value => value.toString(16).padStart(4,'0');
function pdfStream(data, props = '') {
  const body=bytes(data);
  return [`<< /Length ${body.length} ${props} >>\nstream\n`,body,'\nendstream'];
}
function reportPdf(title, rows) {
  const segments = [];
  const offsets=[0];
  let length=0;
  const add = value => { const segment=bytes(value); segments.push(segment); length+=segment.length; };
  function object(id,...parts) {
    offsets[id]=length;
    add(`${id} 0 obj\n`);
    for (const part of parts) add(part);
    add('\nendobj\n');
  }
  const glyph = char => pdfFontMap[char.codePointAt(0)] ? char.codePointAt(0) : 63;
  const lineWidth = (text,size) => [...text].reduce((sum,char)=>sum+pdfFontMap[glyph(char)][1]*size/1000,0);
  const makeText = (text,size,x,y) => `BT /F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm <${[...text].map(char=>hex16(glyph(char))).join('')}> Tj ET\n`;
  function wrap(value) {
    const output=[];
    let line='';
    for (const word of String(value ?? '').split(/\s+/)) {
      if (line && lineWidth(line+' '+word,10)>498) {output.push(line);line='';}
      let rest=word;
      while (lineWidth(rest,10)>498) { const short=[...rest].slice(0,65).join('');output.push(short);rest=rest.slice(short.length); }
      line=line ? line+' '+rest : rest;
    }
    output.push(line);
    return output;
  }
  const lines=rows.flatMap(row=>wrap(Array.isArray(row)?row.join('  ·  '):row));
  const pages=[];
  for (let start=0;start<Math.max(lines.length,1);start+=43) pages.push(lines.slice(start,start+43));
  const keys=Object.keys(pdfFontMap).map(Number).sort((a,b)=>a-b);
  const gid=new Uint8Array((keys.at(-1)+1)*2);
  const view=new DataView(gid.buffer);
  for (const cid of keys) view.setUint16(cid*2,pdfFontMap[cid][0]);
  const utfMap=['/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /iOfficeUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange'];
  for (let i=0;i<keys.length;i+=80) {
    const group=keys.slice(i,i+80);
    utfMap.push(group.length+' beginbfchar',...group.map(key=>`<${hex16(key)}> <${hex16(key)}>`),'endbfchar');
  }
  utfMap.push('endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n');
  add('%PDF-1.7\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>`${9+i*2} 0 R`).join(' ')}] >>`);
  object(3,'<< /Type /Font /Subtype /Type0 /BaseFont /NotoSans-iOffice /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 8 0 R >>');
  object(4,`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /NotoSans-iOffice /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /CIDToGIDMap 7 0 R /W [${keys.map(key=>`${key} [${pdfFontMap[key][1]}]`).join(' ')}] >>`);
  object(5,'<< /Type /FontDescriptor /FontName /NotoSans-iOffice /Flags 4 /Ascent 1069 /Descent -293 /CapHeight 714 /StemV 84 /ItalicAngle 0 /FontBBox [-700 -450 2800 1200] /FontFile2 6 0 R >>');
  const fontBytes=decode64(pdfFont);
  object(6,...pdfStream(fontBytes,'/Length1 '+fontBytes.length));
  object(7,...pdfStream(gid));
  object(8,...pdfStream(utfMap.join('\n')));
  for (const [index,page] of pages.entries()) {
    const pageId=9+index*2;
    object(pageId,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageId+1} 0 R >>`);
    const body='0.44 0.17 0.24 rg\n'+makeText(title,19,46,783)+'0.12 0.13 0.14 rg\n'+
      page.map((line,j)=>makeText(line,10,46,745-j*15)).join('')+makeText(`iOffice.mn · ${index+1} / ${pages.length}`,9,46,45);
    object(pageId+1,...pdfStream(body));
  }
  const xref=length;
  add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const value of offsets.slice(1)) add(`${String(value).padStart(10,'0')} 00000 n \n`);
  add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(segments,{type:'application/pdf'});
}
function csvReport(rows) {
  const cell = value => {
    const text=String(value ?? '');
    return '"'+((typeof value==='string' && /^\s*[=+\-@\t\r\n]/.test(text)? "'"+text:text).replaceAll('"','""'))+'"';
  };
  return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}


export { reportPdf, csvReport };
