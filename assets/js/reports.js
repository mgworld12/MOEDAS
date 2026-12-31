// CSV para Excel em português: ponto e vírgula, vírgula decimal e BOM UTF-8; textos iniciados por = + - @ são neutralizados.
export function csv(headers,rows){
  const f=v=>{if(v==null)return'';if(typeof v==='number')return Number.isFinite(v)?String(Math.round(v*1e8)/1e8).replace('.',','):'';let s=String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return/[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return'\ufeff'+[headers,...rows].map(r=>r.map(f).join(';')).join('\r\n');
}
