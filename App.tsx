import React, { useState, useEffect } from 'react';
import { FileUpload } from './components/FileUpload';
import { VocabCard } from './components/VocabCard';
import { extractVocabulary, FileInput } from './services/geminiService';
import { VocabItem, AppMode, CardStyle } from './types';
import { BookOpen, ArrowLeft, Paintbrush, Printer, X } from 'lucide-react';

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

function App() {
  const [mode, setMode] = useState<AppMode>(AppMode.UPLOAD);
  const [vocabList, setVocabList] = useState<VocabItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardStyle, setCardStyle] = useState<CardStyle>(CardStyle.GRID);

  const handleFileSelect = async (files: File[]) => {
    setError(null);
    setIsProcessing(true);
    try {
      const filePromises = files.map(async (file) => {
        const base64 = await fileToBase64(file);
        return {
          base64Data: base64,
          mimeType: file.type
        } as FileInput;
      });

      const processedFiles = await Promise.all(filePromises);
      const items = await extractVocabulary(processedFiles);
      
      if (items.length > 0) {
        setVocabList(items);
        setMode(AppMode.FLASHCARD);
      } else {
        setError("No vocabulary found. Please try different images.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrintPreview = () => {
    setMode(AppMode.PRINT);
  };

  const handleSystemPrint = () => {
    // Direct call is more reliable than setTimeout for triggering print dialogs
    window.print();
  };

  // Pagination Logic for PDF (9 items per page)
  const ITEMS_PER_PAGE = 9;
  const pages = [];
  for (let i = 0; i < vocabList.length; i += ITEMS_PER_PAGE) {
    pages.push(vocabList.slice(i, i + ITEMS_PER_PAGE));
  }

  // --- RENDER PRINT PREVIEW MODE ---
  if (mode === AppMode.PRINT) {
    return (
      <div className="bg-slate-800 min-h-screen w-full flex flex-col">
        {/* Toolbar - Uses .no-print class to hide during actual printing */}
        <div className="no-print sticky top-0 z-50 bg-slate-900 text-white p-4 shadow-xl flex items-center justify-between">
           <div className="flex items-center gap-4">
              <h2 className="text-lg font-bold font-serif-tc">Print Preview</h2>
              <span className="text-slate-400 text-sm">{pages.length * 2} Pages (Front + Back)</span>
           </div>
           <div className="flex items-center gap-3">
              <button 
                type="button"
                onClick={handleSystemPrint}
                className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors shadow-lg shadow-red-900/20 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print / Save as PDF
              </button>
              <div className="h-6 w-px bg-slate-700 mx-2"></div>
              <button 
                onClick={() => setMode(AppMode.FLASHCARD)}
                className="bg-transparent hover:bg-slate-700 text-white px-3 py-2 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
                Exit
              </button>
           </div>
        </div>

        {/* Printable Content Area */}
        {/* On Screen: Scrollable, Flex gap. On Print: Absolute, Block, No margins. */}
        <div className="flex-1 overflow-auto p-8 flex flex-col items-center gap-8 print:block print:p-0 print:m-0 print:overflow-visible">
           <div id="printable-root" className="flex flex-col gap-8 print:block print:gap-0">
             {pages.map((pageItems, pageIndex) => {
                
                // --- FRONT PAGE ---
                const frontPage = (
                  <div 
                    key={`front-${pageIndex}`} 
                    className="page-container relative bg-white mx-auto box-border border border-slate-200 print:border-none"
                  >
                    {/* Content Area with 10mm padding */}
                    <div className="w-full h-full p-[10mm] box-border">
                        {/* 3x3 Grid */}
                        <div className="w-full h-full grid grid-cols-3 grid-rows-3 border-t border-l border-slate-300">
                            {pageItems.map((item) => (
                              <div 
                                key={`front-${item.id}`} 
                                className="w-full h-full box-border border-r border-b border-slate-300 overflow-hidden relative"
                              >
                                <VocabCard item={item} styleMode={cardStyle} isPrintMode={true} printSide="front" />
                              </div>
                            ))}
                            {/* Fillers for grid */}
                            {Array.from({ length: 9 - pageItems.length }).map((_, i) => (
                              <div key={`fill-f-${i}`} className="w-full h-full box-border border-r border-b border-slate-300 bg-slate-50/10"></div>
                            ))}
                        </div>
                    </div>
                    
                    {/* Footer for Page Number */}
                    <div className="absolute bottom-2 left-0 right-0 text-center text-[10px] text-slate-300 font-mono no-print">
                      Page {pageIndex * 2 + 1} • Front
                    </div>
                  </div>
                );

                // --- BACK PAGE (MIRRORED) ---
                const mirroredItems = [];
                for(let r=0; r<3; r++) {
                    const start = r*3;
                    const end = start + 3;
                    const rowItems = pageItems.slice(start, end);
                    // Fill row to 3 items
                    const paddedRow = [...rowItems];
                    while(paddedRow.length < 3) paddedRow.push(null as any); 
                    // Reverse the row for mirroring
                    mirroredItems.push(...paddedRow.reverse());
                }

                const backPage = (
                  <div key={`back-${pageIndex}`} className="page-container relative bg-white mx-auto box-border border border-slate-200 print:border-none">
                     <div className="w-full h-full p-[10mm] box-border">
                         <div className="w-full h-full grid grid-cols-3 grid-rows-3 border-t border-l border-slate-300">
                             {mirroredItems.map((item, idx) => (
                               <div 
                                 key={`back-cell-${idx}`} 
                                 className="w-full h-full box-border border-r border-b border-slate-300 overflow-hidden"
                               >
                                 {item ? (
                                    <VocabCard item={item} styleMode={cardStyle} isPrintMode={true} printSide="back" />
                                 ) : (
                                    <div className="w-full h-full bg-slate-50/10"></div>
                                 )}
                               </div>
                             ))}
                         </div>
                     </div>
                     <div className="absolute bottom-2 left-0 right-0 text-center text-[10px] text-slate-300 font-mono no-print">
                       Page {pageIndex * 2 + 2} • Back (Mirrored)
                     </div>
                  </div>
                );

                return (
                  <React.Fragment key={`page-group-${pageIndex}`}>
                    {frontPage}
                    {backPage}
                  </React.Fragment>
                );
             })}
           </div>
        </div>
      </div>
    );
  }

  // --- RENDER NORMAL APP (UPLOAD & FLASHCARD VIEW) ---
  return (
    <div className="min-h-screen bg-[#fdfbf7]"> 
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 h-16 bg-white/80 backdrop-blur-md border-b border-stone-200 z-50 flex items-center justify-between px-6">
        <div className="flex items-center gap-3" onClick={() => setMode(AppMode.UPLOAD)}>
          <div className="w-8 h-8 bg-red-600 rounded text-white flex items-center justify-center font-serif-tc font-bold text-lg cursor-pointer">
            文
          </div>
          <h1 className="font-serif-tc font-bold text-xl text-stone-800 hidden sm:block cursor-pointer">
            RedBlue <span className="text-red-600">Hanzi</span>
          </h1>
        </div>

        {mode !== AppMode.UPLOAD && (
          <div className="flex items-center gap-2 sm:gap-4">
            <button 
              onClick={() => setCardStyle(s => s === CardStyle.SIMPLE ? CardStyle.GRID : CardStyle.SIMPLE)}
              className="p-2 text-stone-600 hover:bg-stone-100 rounded-full transition-colors flex items-center gap-2"
              title="Toggle Grid Style"
            >
              <Paintbrush className="w-5 h-5" />
              <span className="text-sm font-medium hidden sm:inline">
                {cardStyle === CardStyle.GRID ? 'Grid ON' : 'Grid OFF'}
              </span>
            </button>

            <div className="h-6 w-px bg-stone-200"></div>

            <button 
              onClick={() => setMode(AppMode.FLASHCARD)}
              className={`p-2 rounded-full transition-colors ${mode === AppMode.FLASHCARD ? 'bg-red-50 text-red-600' : 'text-stone-500 hover:bg-stone-100'}`}
              title="Flashcard Mode"
            >
              <BookOpen className="w-5 h-5" />
            </button>
            
            <button 
              onClick={handlePrintPreview}
              className="ml-2 px-4 py-2 bg-stone-900 text-white rounded-full text-sm font-medium hover:bg-stone-800 flex items-center gap-2 shadow-lg shadow-stone-200"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        )}
      </nav>

      {/* Main Content */}
      <main className="pt-24 pb-12 px-4 sm:px-6 max-w-7xl mx-auto min-h-screen flex flex-col">
        {mode === AppMode.UPLOAD && (
          <div className="flex-1 flex flex-col items-center justify-center space-y-12 animate-in fade-in zoom-in duration-500">
             <div className="text-center space-y-4 max-w-xl">
               <h2 className="text-4xl md:text-5xl font-serif-tc font-bold text-stone-800 leading-tight">
                 生字卡片生成器
               </h2>
               <p className="text-stone-500 text-lg">
                 Upload your textbook photos or worksheets. AI will extract vocabulary and create printable Traditional Chinese flashcards automatically.
               </p>
             </div>
             <div className="w-full">
               <FileUpload onFileSelect={handleFileSelect} isProcessing={isProcessing} />
             </div>
             {error && (
               <div className="bg-red-50 text-red-600 px-6 py-4 rounded-xl border border-red-100 flex items-center gap-3">
                 <span className="font-bold">Error:</span> {error}
               </div>
             )}
          </div>
        )}

        {mode === AppMode.FLASHCARD && (
          <div className="flex-1 flex flex-col items-center animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="w-full max-w-md">
              <div className="mb-6 flex items-center justify-between text-stone-400 text-sm font-medium uppercase tracking-widest">
                <span>Flashcard View</span>
                <span>{vocabList.length} Words</span>
              </div>
              <div className="snap-x snap-mandatory flex overflow-x-auto gap-6 pb-8 px-4 -mx-4 no-scrollbar">
                {vocabList.map((item) => (
                  <div key={item.id} className="snap-center shrink-0 w-full">
                    <VocabCard item={item} styleMode={cardStyle} />
                  </div>
                ))}
              </div>
            </div>
            <button 
              onClick={() => setMode(AppMode.UPLOAD)}
              className="mt-12 text-stone-400 hover:text-stone-600 flex items-center gap-2 text-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Upload New File
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;