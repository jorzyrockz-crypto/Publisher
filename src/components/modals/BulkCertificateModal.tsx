import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Upload, FileSpreadsheet, FileDown, Layers } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import type { Page, TextElement } from '../../types/publisher';
import { renderPageModelToCanvas } from '../../utils/canvasRenderer';
import { resolveMasterElementsForPdf } from '../../utils/pdfExport';

type Row = { id: string; values: string[]; selected: boolean };
type Preset = 1 | 2 | 4 | 8;
const splitData = (raw: string): string[][] => {
  const lines = raw.trim().split(/\r?\n/).filter(Boolean);
  return lines.map(line => line.includes('\t') ? line.split('\t') : line.includes(',') ? line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(v => v.replace(/^"|"$/g,'')) : [line]);
};
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

export const BulkCertificateModal: React.FC = () => {
  const { project, activePage, setProject } = usePublisher();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [raw, setRaw] = useState('Juan Dela Cruz\nMaria Santos\nPedro Reyes');
  const [rows, setRows] = useState<Row[]>([{id:'0',values:['Juan Dela Cruz'],selected:true},{id:'1',values:['Maria Santos'],selected:true},{id:'2',values:['Pedro Reyes'],selected:true}]);
  const cancelRef = useRef(false);
  const [preset, setPreset] = useState<Preset>(2);
  const [paper, setPaper] = useState<'Letter'|'A4'|'Folio'>('Letter');
  const [orientation, setOrientation] = useState<'auto'|'portrait'|'landscape'>('auto');
  const [unique, setUnique] = useState(true);
  const [cutLines, setCutLines] = useState(true);
  const [margin, setMargin] = useState(18);
  const [autoFit, setAutoFit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mapping, setMapping] = useState<Record<string,string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const fields = useMemo(() => {
    const text = activePage.elements.filter((e): e is TextElement => e.type === 'text' && !e.locked);
    const tags = Array.from(new Set(text.flatMap(e => Array.from(e.text.matchAll(/{{\s*([^}\s](?:[^}]*[^}\s])?)\s*}}/g)).map(m => m[1]))));
    return { text, tags };
  }, [activePage]);
  useEffect(() => {
    const show = () => {
      const initial: Record<string,string> = {};
      fields.tags.forEach(tag => { if (/name|recipient/i.test(tag)) initial[tag] = 'Column 1'; });
      fields.text.forEach(el => { if (/script|name|recipient/i.test(el.fontRole || '') || /{{\s*(name|recipient)/i.test(el.text)) initial[el.id] = 'Column 1'; });
      setMapping(initial); setOpen(true); setStep(0);
    };
    window.addEventListener('publisher:open-bulk-certificates', show);
    return () => window.removeEventListener('publisher:open-bulk-certificates', show);
  }, [fields]);
  if (!open) return null;
  const ingest = (value: string) => {
    setRaw(value);
    const parsed = splitData(value);
    setRows(parsed.map((values,i)=>({id:String(i),values,selected:true})));
    const initial: Record<string,string> = {};
    fields.tags.forEach(tag => { initial[tag] = tag.toLowerCase().includes('name') ? 'Column 1' : ''; });
    fields.text.forEach(el => { if (/script|name|recipient/i.test(el.fontRole || '') || /{{\s*(name|recipient)/i.test(el.text)) initial[el.id] = 'Column 1'; });
    setMapping(initial);
  };
  const active = rows.filter(r=>r.selected);
  const cols = Math.max(1,...rows.map(r=>r.values.length));
  const slots = preset;
  const isPortrait = orientation === 'auto' ? preset !== 4 : orientation === 'portrait';
  const count = Math.max(1,Math.ceil(active.length / slots));
  const updateRow = (id:string, col:number, value:string) => setRows(old=>old.map(r=>r.id===id?{...r,values:r.values.map((v,i)=>i===col?value:v)}:r));
  const header = (i:number) => `Column ${i+1}`;
  const makePage = (row:Row, idx:number):Page => {
    const resolve = (value:string, fallbackColumn = -1) => value.replace(/{{\s*([^}\s](?:[^}]*[^}\s])?)\s*}}/g,(_m,key)=>{
      const mapped = mapping[key] || (fallbackColumn >= 0 ? `Column ${fallbackColumn+1}` : '');
      const col = Number(String(mapped).replace('Column ',''))-1;
      return row.values[col] || '';
    });
    const elements = activePage.elements.map(el => {
      if(el.type!=='text' || el.locked) return {...el};
      const target = mapping[el.id];
      if(target) {
        const col = Number(target.replace('Column ',''))-1;
        const val = row.values[col] || '';
        return {...el,text:el.text.match(/{{\s*[^}]+\s*}}/) ? resolve(el.text,col) : val,autoFit:autoFit?'shrink':el.autoFit};
      }
      return {...el,text:resolve(el.text),autoFit:autoFit?'shrink':el.autoFit};
    });
    return {...activePage,id:`bulk-cert-${Date.now()}-${idx}`,name:`Certificate ${idx+1}`,elements};
  };
  const createPages = () => {
    if(!active.length) return;
    const pages = active.map(makePage);
    setProject({...project,pages:[...project.pages,...pages],activePageIndex:project.pages.length});
    setOpen(false);
  };
  const exportSheets = async () => {
    if(!active.length) return;
    setBusy(true); setProgress(0); cancelRef.current = false;
    try {
      const { jsPDF } = await import('jspdf');
      const dims = paper === 'A4' ? [8.27,11.69] : paper === 'Folio' ? [8.5,13] : [8.5,11];
      const portrait = orientation === 'auto' ? preset !== 4 : orientation === 'portrait';
      const sheetWIn = portrait ? dims[0] : dims[1], sheetHIn = portrait ? dims[1] : dims[0];
      const ptW = sheetWIn * 72, ptH = sheetHIn * 72;
      const colsN = preset === 1 ? 1 : preset === 2 ? (portrait ? 1 : 2) : preset === 4 ? 2 : (portrait ? 2 : 4);
      const exportCount = unique ? active.length : preset;
      const gapIn = margin / 96;
      const gapX = gapIn * 96, gapY = gapIn * 96;
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = Math.round(sheetWIn * 96); sheetCanvas.height = Math.round(sheetHIn * 96);
      const ctx = sheetCanvas.getContext('2d');
      if(!ctx) throw new Error('Could not prepare the sheet canvas.');
      const pdf = new jsPDF({orientation:portrait?'p':'l',unit:'pt',format:[ptW,ptH]});
      const rowsN = preset / colsN;
      const tileW = (sheetCanvas.width-gapX*(colsN+1))/colsN;
      const tileH = (sheetCanvas.height-gapY*(rowsN+1))/rowsN;
      for(let i=0;i<exportCount;i++){
        if(cancelRef.current) break;
        const page = makePage(active[unique ? i : 0],i);
        const master = resolveMasterElementsForPdf(project,page);
        const tile = await renderPageModelToCanvas(page,1,false,master);
        const slot = i % preset;
        if(slot===0){ ctx.fillStyle='#ffffff';ctx.fillRect(0,0,sheetCanvas.width,sheetCanvas.height); }
        const col=slot%colsN,row=Math.floor(slot/colsN);
        const scale=Math.min(tileW/tile.width,tileH/tile.height);
        const w=tile.width*scale,h=tile.height*scale;
        const x=gapX+col*(tileW+gapX)+(tileW-w)/2;
        const y=gapY+row*(tileH+gapY)+(tileH-h)/2;
        ctx.drawImage(tile,x,y,w,h);
        if(cutLines && preset>1){ctx.save();ctx.strokeStyle='#9ca3af';ctx.setLineDash([6,5]);ctx.lineWidth=1;ctx.strokeRect(gapX+col*(tileW+gapX),gapY+row*(tileH+gapY),tileW,tileH);ctx.restore();}
        if(slot===preset-1 || i===active.length-1){
          if(i>=preset) pdf.addPage([ptW,ptH],portrait?'p':'l');
          pdf.addImage(sheetCanvas.toDataURL('image/jpeg',0.94),'JPEG',0,0,ptW,ptH);
        }
        setProgress(Math.round(((i+1)/exportCount)*100));
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(!cancelRef.current) pdf.save(`${project.name||'Certificates'}-bulk-${preset}up.pdf`);
    } catch(e) { console.error(e); window.alert(e instanceof Error?e.message:'PDF export failed.'); }
    finally { setBusy(false); }
  };
  const stepNames=['Recipient Data','Field Mapping','Sheet & Export'];
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 backdrop-blur-sm p-3 sm:p-6">
    <section className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-2xl">
      <header className="flex items-center justify-between bg-gradient-to-r from-rose-700 to-rose-500 px-5 py-4 text-white">
        <div><div className="flex items-center gap-2 text-sm font-bold"><FileSpreadsheet size={18}/> Bulk Certificates</div><p className="mt-1 text-[11px] text-rose-100">Mail merge and print-ready certificate sheets</p></div>
        <button onClick={()=>setOpen(false)} className="rounded-full p-2 hover:bg-white/15" aria-label="Close"><X size={18}/></button>
      </header>
      <nav className="grid grid-cols-3 border-b border-slate-100 bg-slate-50">{stepNames.map((name,i)=><button key={name} onClick={()=>setStep(i)} className={`px-2 py-3 text-xs font-semibold ${step===i?'border-b-2 border-rose-600 text-rose-700':'text-slate-500'}`}>{i+1}. {name}</button>)}</nav>
      <main className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6 text-xs text-slate-700">
        {step===0 && <><div><label className="mb-2 block font-bold text-slate-800">Paste recipient list</label><textarea value={raw} onChange={e=>setRaw(e.target.value)} onBlur={()=>ingest(raw)} rows={5} placeholder="One name per line, or paste tabular data from Excel / SF1" className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs outline-none focus:border-rose-300"/><div className="mt-2 flex flex-wrap gap-2"><button onClick={()=>ingest(raw)} className="rounded-lg bg-rose-600 px-3 py-2 font-semibold text-white">Parse recipients</button><button onClick={()=>fileRef.current?.click()} className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2"><Upload size={13}/> Import CSV</button><input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={e=>{const f=e.target.files?.[0];if(f)f.text().then(ingest)}}/></div></div>
          <div className="flex items-center justify-between"><b>Editable preview · {rows.length} rows</b><span className="text-slate-400">Trim / Title Case / UPPERCASE</span></div>
          <div className="overflow-auto rounded-xl border border-slate-200"><table className="w-full min-w-[460px] text-left"><thead className="bg-slate-50"><tr><th className="p-2">Use</th>{Array.from({length:cols},(_,i)=><th key={i} className="p-2">{header(i)}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-slate-100"><td className="p-2"><input type="checkbox" checked={r.selected} onChange={e=>setRows(old=>old.map(x=>x.id===r.id?{...x,selected:e.target.checked}:x))}/></td>{Array.from({length:cols},(_,i)=><td key={i} className="p-1"><input value={r.values[i]||''} onChange={e=>updateRow(r.id,i,e.target.value)} onBlur={e=>updateRow(r.id,i,e.target.value.trim())} className="w-full min-w-24 rounded-md border border-slate-100 px-2 py-1.5"/></td>)}</tr>)}</tbody></table></div>
          <div className="flex flex-wrap gap-2"><button onClick={()=>setRows(old=>old.map(r=>({...r,values:r.values.map(v=>v.trim())})))} className="rounded-lg border px-3 py-2">Trim</button><button onClick={()=>setRows(old=>old.map(r=>({...r,values:r.values.map(titleCase)})))} className="rounded-lg border px-3 py-2">Title Case</button><button onClick={()=>setRows(old=>old.map(r=>({...r,values:r.values.map(v=>v.toUpperCase())})))} className="rounded-lg border px-3 py-2">UPPERCASE</button></div>
        </>}
        {step===1 && <><p className="rounded-xl bg-rose-50 p-3 text-rose-900">Detected template placeholders and unlocked text boxes. Choose the recipient column that should fill each field.</p>
          {fields.tags.length>0 && <div className="rounded-xl border border-rose-100 p-3"><b className="mb-2 block text-slate-800">Detected {'{{placeholder}}'} tags</b><div className="grid gap-2 sm:grid-cols-2">{fields.tags.map(tag=><label key={tag} className="flex items-center justify-between gap-2 rounded-lg bg-rose-50/60 px-3 py-2"><span className="font-mono text-rose-800">{'{{'}{tag}{'}}'}</span><select value={mapping[tag]||''} onChange={e=>setMapping(m=>({...m,[tag]:e.target.value}))} className="max-w-36 rounded-lg border border-slate-200 bg-white p-1.5"><option value="">Unmapped</option>{Array.from({length:cols},(_,i)=><option key={i}>Column {i+1}</option>)}</select></label>)}</div></div>}
          <div className="space-y-2">{fields.text.map(el=><div key={el.id} className="grid grid-cols-1 items-center gap-2 rounded-xl border border-slate-100 p-3 sm:grid-cols-[1fr_190px]"><div><b>{el.name||'Text box'}</b><p className="mt-1 truncate text-slate-400">{el.text}</p></div><select value={mapping[el.id]||''} onChange={e=>setMapping(m=>({...m,[el.id]:e.target.value}))} className="rounded-lg border border-slate-200 p-2"><option value="">Use placeholders only</option>{Array.from({length:cols},(_,i)=><option key={i}>Column {i+1}</option>)}</select></div>)}</div></>}
        {step===2 && <><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1"><b>Imposition preset</b><select value={preset} onChange={e=>setPreset(Number(e.target.value) as Preset)} className="w-full rounded-lg border p-2"><option value={1}>1-Up (Full Page)</option><option value={2}>2-Up (Half-Sheet · 1×2)</option><option value={4}>4-Up (Quarter-Sheet · 2×2)</option><option value={8}>8-Up (Mini · 2×4)</option></select></label><label className="space-y-1"><b>Paper size</b><select value={paper} onChange={e=>setPaper(e.target.value as typeof paper)} className="w-full rounded-lg border p-2"><option>Letter</option><option>A4</option><option>Folio</option></select></label><label className="space-y-1"><b>Sheet orientation</b><select value={orientation} onChange={e=>setOrientation(e.target.value as typeof orientation)} className="w-full rounded-lg border p-2"><option value="auto">Automatic</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label><label className="space-y-1"><b>Sheet margin / gap (px)</b><input type="number" min="0" max="80" value={margin} onChange={e=>setMargin(Number(e.target.value))} className="w-full rounded-lg border p-2"/></label></div>
          <div className="grid gap-2 sm:grid-cols-2">{[[unique,setUnique,'Unique per slot (Mail Merge)'],[cutLines,setCutLines,'Dashed Cut Lines'],[autoFit,setAutoFit,'Auto-Fit Long Names']].map(([v,fn,label])=><label key={String(label)} className="flex items-center gap-2 rounded-lg bg-slate-50 p-3"><input type="checkbox" checked={v as boolean} onChange={e=>(fn as (v:boolean)=>void)(e.target.checked)}/>{label as string}</label>)}</div>
          <div className="rounded-xl border border-rose-100 bg-rose-50 p-4"><div className="font-bold text-rose-900">Sheet 1 preview</div><div className="mt-2 flex aspect-[4/3] max-h-52 items-center justify-center rounded-lg bg-white p-3"><div className={`grid h-full w-full max-w-sm gap-1 ${preset===1?'grid-cols-1':preset===2?'grid-cols-1 grid-rows-2':preset===4?'grid-cols-2 grid-rows-2':isPortrait?'grid-cols-2 grid-rows-4':'grid-cols-4 grid-rows-2'}`}>{Array.from({length:preset},(_,i)=><div key={i} className="flex items-center justify-center rounded border border-dashed border-rose-300 bg-rose-50/60 text-[10px] text-rose-700">{active[i]?.values.filter(Boolean).join(' ') || `Slot ${i+1}`}</div>)}</div></div><p className="mt-2 font-semibold text-rose-900">{active.length} learners → {unique?count:Math.ceil(1/slots)} sheets ({preset}-Up {isPortrait?'Portrait':'Landscape'})</p><p className="text-[10px] text-rose-700">Paper: {paper} · Margin/gap: {margin}px · {cutLines?'Cut lines on':'Cut lines off'} · {autoFit?'Auto-fit on':'Auto-fit off'}</p></div>
        </>}
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3"><span className="text-[11px] text-slate-500">Master template: {activePage.name}</span><div className="flex gap-2"><button onClick={()=>setStep(s=>Math.max(0,s-1))} disabled={step===0} className="rounded-lg border px-3 py-2 disabled:opacity-40">Back</button>{step<2?<button onClick={()=>setStep(s=>Math.min(2,s+1))} className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white">Continue</button>:<><button onClick={createPages} disabled={!active.length} className="flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 font-semibold text-rose-700 disabled:opacity-40"><Layers size={14}/> Create Editable Pages (1-Up)</button><button onClick={exportSheets} disabled={!active.length||busy} className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 font-semibold text-white disabled:opacity-40"><FileDown size={14}/> {busy?'Exporting…':'Export PDF'}</button></>}</div></footer>
      {busy&&<div className="flex items-center gap-3 border-t border-rose-100 px-4 py-2 text-[11px]"><div className="h-1 flex-1 overflow-hidden rounded bg-rose-100"><div className="h-full bg-rose-600 transition-all" style={{width:`${progress}%`}}/></div><span>{progress}%</span><button onClick={()=>{cancelRef.current=true}} className="rounded border px-2 py-1">Cancel</button></div>}
    </section>
  </div>;
};
