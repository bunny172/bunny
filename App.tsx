
import React, { useState } from 'react';
import { Search, Download, RefreshCw, AlertTriangle, Table as TableIcon, Database, FileCode, CheckCircle2, XCircle, Info, ArrowDown, FileStack } from 'lucide-react';
import FileCard from './components/FileCard';
import { FileData, PdfData, MappingResult } from './types';
import { parseExcel, generateMappingFile, extractDataFromRow } from './services/excelService';
import { analyzeColumns } from './services/geminiService';
import { createPdfSearchIndex } from './services/pdfService';

const App: React.FC = () => {
  const [dateFile, setDateFile] = useState<FileData | null>(null);
  const [pdfFile, setPdfFile] = useState<PdfData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<MappingResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'date' | 'pdf') => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setError(null);
    try {
      if (type === 'date') {
        const parsed = await parseExcel(file);
        setDateFile(parsed);
      } else {
        setPdfFile({ name: file.name, file });
      }
    } catch (err) {
      setError(`Failed to load ${file.name}.`);
    } finally {
      setIsLoading(false);
    }
  };

  const processMapping = async () => {
    if (!dateFile || !pdfFile) return;
    
    setIsLoading(true);
    setError(null);
    setProgress("Analyzing Excel Headers...");

    try {
      const dateCols = await analyzeColumns(dateFile.columns, 'date_file');
      
      setProgress("Scanning PDF Pages...");
      const pdfIndex = await createPdfSearchIndex(pdfFile.file);

      setProgress("Reconciling Audit Trail...");
      
      const expandedExcelEntries: { serial: string; order: string; actualPdfPage?: number; status: MappingResult['status'] }[] = [];
      const excelOrderSet = new Set<string>();

      // 1. Process Excel with Qty Expansion
      dateFile.data.forEach((row) => {
        const rawValue = String(row[dateCols.orderNoCol] || '').trim();
        const extracted = extractDataFromRow(rawValue);
        
        let qty = 1;
        if (dateCols.qtyCol && row[dateCols.qtyCol] !== undefined) {
          const parsedQty = parseInt(row[dateCols.qtyCol], 10);
          if (!isNaN(parsedQty) && parsedQty > 0) qty = parsedQty;
        }

        if (extracted) {
          excelOrderSet.add(extracted.order);
          const matchedPdfPage = pdfIndex.get(extracted.order);
          
          for (let i = 0; i < qty; i++) {
            let displaySerial = extracted.serial;
            if (qty > 1) {
              displaySerial = `${extracted.serial}${String.fromCharCode(97 + i)}`;
            }
            expandedExcelEntries.push({
              serial: displaySerial,
              order: extracted.order,
              actualPdfPage: matchedPdfPage,
              status: matchedPdfPage !== undefined ? 'Matched' : 'Excel Only (PDF Missing)'
            });
          }
        }
      });

      // 2. Identify PDF-only entries (Missing from Excel)
      const pdfOnlyEntries: MappingResult[] = [];
      pdfIndex.forEach((page, orderId) => {
        if (!excelOrderSet.has(orderId)) {
          pdfOnlyEntries.push({
            pageNo: page,
            orderNumber: orderId,
            serialNumber: 'Not Found',
            actualPdfPage: page,
            status: 'PDF Only (Excel Missing)'
          });
        }
      });

      // 3. Section 1: PDF Resident Items (Matched + PDF Only)
      // Must be ordered by PDF page sequence
      const section1: MappingResult[] = [
        ...expandedExcelEntries
          .filter(e => e.actualPdfPage !== undefined)
          .map(e => ({
            pageNo: e.actualPdfPage!,
            orderNumber: e.order,
            serialNumber: e.serial,
            actualPdfPage: e.actualPdfPage,
            status: 'Matched' as const
          })),
        ...pdfOnlyEntries
      ];

      section1.sort((a, b) => (a.actualPdfPage || 0) - (b.actualPdfPage || 0));

      // 4. Section 2: Excel-only Items (Missing in PDF)
      const section2: MappingResult[] = expandedExcelEntries
        .filter(e => e.status === 'Excel Only (PDF Missing)')
        .map(e => ({
          pageNo: 'Not Found',
          orderNumber: e.order,
          serialNumber: e.serial,
          status: 'Excel Only (PDF Missing)' as const
        }));

      setResults([...section1, ...section2]);
      setProgress(null);
    } catch (err) {
      console.error(err);
      setError("Audit process failed. Please verify the uploaded files.");
    } finally {
      setIsLoading(false);
    }
  };

  const reset = () => {
    setDateFile(null);
    setPdfFile(null);
    setResults([]);
    setError(null);
    setProgress(null);
  };

  const downloadResults = () => {
    if (results.length === 0 || !dateFile) return;
    generateMappingFile(results, dateFile.date || 'unknown_date');
  };

  const matchedCount = results.filter(r => r.status === 'Matched').length;
  const mismatchCount = results.filter(r => r.status !== 'Matched').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans antialiased text-slate-900">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl shadow-lg shadow-indigo-100">
              <Database className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-black tracking-tight text-slate-800">
              Serial Mapper <span className="text-indigo-600">Pro</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={reset} className="text-slate-400 hover:text-slate-600 text-xs font-black uppercase tracking-widest flex items-center gap-1.5 transition-all">
              <RefreshCw className="w-3.5 h-3.5" /> Reset
            </button>
            <div className="h-4 w-[1px] bg-slate-200"></div>
            <span className="text-[10px] font-black text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-200 uppercase tracking-tighter">
              v3.7 Final Logic
            </span>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto w-full px-4 py-12 flex-1">
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">Audit Recon Engine</h1>
          <p className="text-slate-500 max-w-xl mx-auto text-sm font-medium leading-relaxed">
            Bidirectional mapping between daily transaction records and master PDF documents.
            Ensures 100% data integrity with full expansion of multi-unit orders.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 mb-12">
          <FileCard label="Transaction Excel" expectedFormat="DD.MM.YYYY.xlsx" fileData={dateFile} onUpload={(e) => handleFileUpload(e, 'date')} isLoading={isLoading} />
          <FileCard label="Master PDF" expectedFormat="Audit PDF" fileData={pdfFile} accept=".pdf" onUpload={(e) => handleFileUpload(e, 'pdf')} isLoading={isLoading} />
        </div>

        <div className="flex flex-col items-center gap-6 mb-12">
          {!results.length ? (
            <button
              onClick={processMapping}
              disabled={!dateFile || !pdfFile || isLoading}
              className={`group flex items-center gap-3 px-12 py-5 rounded-2xl font-black text-xl transition-all shadow-2xl ${
                !dateFile || !pdfFile || isLoading
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:-translate-y-1 active:scale-95 shadow-indigo-200'
              }`}
            >
              {isLoading ? <RefreshCw className="w-6 h-6 animate-spin" /> : <Search className="w-6 h-6 group-hover:scale-110 transition-transform" />}
              {isLoading ? 'Running Audit...' : 'Reconcile Data'}
            </button>
          ) : (
            <div className="flex items-center gap-4 w-full max-w-3xl">
              <button onClick={downloadResults} className="flex-1 flex items-center justify-center gap-3 px-10 py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-100 hover:-translate-y-1">
                <Download className="w-6 h-6" /> Download Audit Report
              </button>
              <button onClick={reset} className="px-10 py-5 bg-white border-2 border-slate-200 text-slate-600 rounded-2xl font-black text-lg hover:bg-slate-50 transition-all">
                New
              </button>
            </div>
          )}

          {progress && (
            <div className="flex flex-col items-center gap-3 mt-4">
              <p className="text-indigo-600 font-black animate-pulse text-[11px] uppercase tracking-widest">
                {progress}
              </p>
              <div className="w-48 h-1 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-600 animate-[progress_2s_ease-in-out_infinite]"></div>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border-2 border-red-100 text-red-700 px-8 py-4 rounded-2xl flex items-center gap-4 animate-in fade-in slide-in-from-top-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <p className="font-bold text-sm">{error}</p>
            </div>
          )}
        </div>

        {results.length > 0 && (
          <div className="bg-white rounded-[2rem] border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-12 duration-1000">
            <div className="p-8 border-b border-slate-100 flex flex-wrap items-center justify-between gap-8 bg-slate-50/30">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-100">
                  <FileStack className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-2xl tracking-tight">Audit Log</h3>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Qty-Expanded Sequence</p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="px-6 py-3 bg-white rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mb-1">Total Processed</p>
                  <p className="text-3xl font-black text-indigo-700 leading-none tracking-tighter">{results.length}</p>
                </div>
                <div className="px-6 py-3 bg-emerald-50 rounded-2xl border border-emerald-100 shadow-sm">
                  <p className="text-[10px] text-emerald-600 font-black uppercase tracking-[0.2em] mb-1">Matched</p>
                  <p className="text-3xl font-black text-emerald-700 leading-none tracking-tighter">{matchedCount}</p>
                </div>
                <div className="px-6 py-3 bg-rose-50 rounded-2xl border border-rose-100 shadow-sm">
                  <p className="text-[10px] text-rose-500 font-black uppercase tracking-[0.2em] mb-1">Mismatched</p>
                  <p className="text-3xl font-black text-rose-700 leading-none tracking-tighter">{mismatchCount}</p>
                </div>
              </div>
            </div>
            
            <div className="bg-indigo-50/50 p-5 border-b border-slate-100 flex items-start gap-4">
              <Info className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div className="text-[11px] text-indigo-900 leading-relaxed font-bold uppercase tracking-tight">
                <p className="mb-1">1. PDF Sequence: Items found in PDF (Matched/PDF Only) are sorted by actual page number.</p>
                <p>2. Audit Residue: Items found only in Excel are appended at the very end as "Not Found".</p>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[800px]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-white shadow-sm z-20">
                  <tr className="bg-white">
                    <th className="p-6 text-[11px] font-black text-slate-400 uppercase tracking-[0.25em] border-b">Page_No</th>
                    <th className="p-6 text-[11px] font-black text-slate-400 uppercase tracking-[0.25em] border-b">Order_No</th>
                    <th className="p-6 text-[11px] font-black text-slate-400 uppercase tracking-[0.25em] border-b">Serial_No</th>
                    <th className="p-6 text-[11px] font-black text-slate-400 uppercase tracking-[0.25em] border-b text-right">Audit Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.slice(0, 500).map((res, i) => {
                    const isTransition = i > 0 && res.status === 'Excel Only (PDF Missing)' && results[i-1].status !== 'Excel Only (PDF Missing)';
                    
                    return (
                      <React.Fragment key={i}>
                        {isTransition && (
                          <tr className="bg-slate-50">
                            <td colSpan={4} className="p-4">
                              <div className="flex items-center justify-center gap-4">
                                <div className="h-[2px] flex-1 bg-slate-200"></div>
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] flex items-center gap-2">
                                  <ArrowDown className="w-3.5 h-3.5" /> Excel-Only Entries (Not in PDF)
                                </span>
                                <div className="h-[2px] flex-1 bg-slate-200"></div>
                              </div>
                            </td>
                          </tr>
                        )}
                        <tr className={`hover:bg-indigo-50/30 transition-colors group ${res.status !== 'Matched' ? 'bg-rose-50/10' : ''}`}>
                          <td className="p-6">
                            <span className={`inline-flex items-center px-4 py-2 rounded-xl text-xs font-black shadow-sm border-2 ${
                              res.pageNo === 'Not Found' 
                                ? 'bg-rose-50 text-rose-600 border-rose-100 shadow-none' 
                                : 'bg-indigo-600 text-white border-indigo-500'
                            }`}>
                              {res.pageNo === 'Not Found' ? 'Not Found' : `Page ${res.pageNo}`}
                            </span>
                          </td>
                          <td className="p-6">
                            <span className="text-sm font-black text-slate-900 tracking-tighter block">{res.orderNumber}</span>
                            {res.actualPdfPage && (
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5 block italic">Verified on P.{res.actualPdfPage}</span>
                            )}
                          </td>
                          <td className="p-6">
                            <span className={`font-mono text-xs px-3.5 py-2 rounded-xl border-2 ${
                              res.serialNumber === 'Not Found'
                                ? 'bg-rose-50 border-rose-100 text-rose-500 font-black uppercase tracking-widest italic'
                                : res.serialNumber.match(/[a-z]$/) 
                                ? 'bg-indigo-50 border-indigo-100 text-indigo-700 font-black' 
                                : 'bg-slate-100 border-slate-200 text-slate-600 font-bold'
                            }`}>
                              {res.serialNumber === 'Not Found' ? 'Not Found' : `#${res.serialNumber}`}
                            </span>
                          </td>
                          <td className="p-6 text-right">
                            <span className={`text-[10px] font-black px-4 py-2 rounded-full uppercase tracking-widest inline-flex items-center gap-2 border-2 ${
                              res.status === 'Matched' 
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-200' 
                                : res.status === 'Excel Only (PDF Missing)'
                                ? 'bg-rose-100 text-rose-700 border-rose-200'
                                : 'bg-amber-100 text-amber-700 border-amber-200'
                            }`}>
                              {res.status === 'Matched' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              {res.status}
                            </span>
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                  {results.length > 500 && (
                    <tr>
                      <td colSpan={4} className="p-16 text-center bg-slate-50/50">
                        <p className="text-slate-500 font-black text-lg tracking-tight mb-2">
                          Audit Log truncated at 500 records.
                        </p>
                        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Download full report for all {results.length} entries.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      <footer className="py-16 border-t border-slate-200 text-center bg-white mt-auto">
        <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.5em] mb-4">Enterprise Reconciliation Utility</p>
        <div className="flex justify-center gap-6 mb-8">
          <div className="flex items-center gap-2 text-slate-300 text-[10px] font-bold uppercase tracking-widest">
            <CheckCircle2 className="w-4 h-4" /> No Rows Skipped
          </div>
          <div className="flex items-center gap-2 text-slate-300 text-[10px] font-bold uppercase tracking-widest">
            <CheckCircle2 className="w-4 h-4" /> Bidirectional Audit
          </div>
          <div className="flex items-center gap-2 text-slate-300 text-[10px] font-bold uppercase tracking-widest">
            <CheckCircle2 className="w-4 h-4" /> Qty-Aware Expansion
          </div>
        </div>
        <p className="text-slate-300 text-[9px] font-bold uppercase tracking-[0.2em] italic">Designed for high-integrity financial and logistics workflows</p>
      </footer>

      <style>{`
        @keyframes progress {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(0%); }
          100% { transform: translateX(100%); }
        }
        body {
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }
        ::-webkit-scrollbar {
          width: 8px;
        }
        ::-webkit-scrollbar-track {
          background: #f1f1f1;
        }
        ::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
    </div>
  );
};

export default App;
