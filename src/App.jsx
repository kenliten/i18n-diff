import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  FileJson, 
  ArrowRightLeft, 
  Trash2, 
  Copy, 
  Download,
  AlertCircle, 
  CheckCircle2, 
  Code,
  Search,
  AlignJustify,
  MapPin,
  ArrowDownAZ,
  FilePlus2,
  Braces,
  Eraser
} from 'lucide-react';

// --- Helper: Flatten JSON to Dot Notation ---
const flattenKeys = (obj, prefix = '') => {
  let keys = [];
  
  if (typeof obj !== 'object' || obj === null) {
    return [];
  }

  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      const value = obj[key];
      
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        const childKeys = flattenKeys(value, fullKey);
        if (childKeys.length === 0) {
           keys.push(fullKey); 
        } else {
           keys = keys.concat(childKeys);
        }
      } else {
        keys.push(fullKey);
      }
    }
  }
  return keys;
};

// --- Helper: Get Nested Value ---
const getValue = (obj, path) => {
  if (!path || !obj) return undefined;
  return path.split('.').reduce((acc, part) => acc && acc[part], obj);
};

// --- Helper: Extract Parameters ---
const extractParams = (text) => {
  if (typeof text !== 'string') return [];
  // Matches {{any_content}}
  const matches = text.match(/\{\{.+?\}\}/g);
  return matches || [];
};

// --- Helper: Recursive Sort (Alphabetical) ---
const sortObjectRecursive = (obj) => {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return obj;
  }
  
  return Object.keys(obj).sort().reduce((acc, key) => {
    acc[key] = sortObjectRecursive(obj[key]);
    return acc;
  }, {});
};

// --- Helper: Sanitize (Remove empty strings and empty objects) ---
const sanitizeRecursively = (obj) => {
  if (typeof obj !== 'object' || obj === null) return obj;

  if (Array.isArray(obj)) {
     return obj.map(sanitizeRecursively).filter(item => {
        if (item === "") return false;
        if (typeof item === 'object' && item !== null && Object.keys(item).length === 0) return false;
        return true;
     });
  }

  const newObj = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = obj[key];
      if (value === "") continue; 

      if (typeof value === 'object' && value !== null) {
          const cleaned = sanitizeRecursively(value);
          // Check if object/array is empty after cleaning
          if (Array.isArray(cleaned) ? cleaned.length === 0 : Object.keys(cleaned).length === 0) continue;
          newObj[key] = cleaned;
      } else {
          newObj[key] = value;
      }
    }
  }
  return newObj;
};

// --- Helper: Fill Missing Keys ---
const fillMissingKeys = (source, target) => {
  if (typeof source !== 'object' || source === null || Array.isArray(source)) {
    return (target === undefined) ? "__MISSING__" : target;
  }

  const newTarget = (typeof target === 'object' && target !== null && !Array.isArray(target))
    ? { ...target }
    : {};

  Object.keys(source).forEach(key => {
    newTarget[key] = fillMissingKeys(source[key], newTarget[key]);
  });

  return newTarget;
};

// --- Helper: Reorder Object ---
const reorderObject = (source, target) => {
  if (typeof source !== 'object' || source === null || typeof target !== 'object' || target === null) {
    return target;
  }
  
  const newTarget = {};

  Object.keys(source).forEach(key => {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      if (typeof source[key] === 'object' && typeof target[key] === 'object' && !Array.isArray(source[key])) {
        newTarget[key] = reorderObject(source[key], target[key]);
      } else {
        newTarget[key] = target[key];
      }
    }
  });

  Object.keys(target).forEach(key => {
    if (!Object.prototype.hasOwnProperty.call(source, key)) {
      newTarget[key] = target[key];
    }
  });

  return newTarget;
};

// --- Helper: Get Line Number ---
const getLineNumber = (jsonStr, keyPath) => {
  if (!jsonStr) return null;
  const keys = keyPath.split('.');
  let currentIndex = 0;
  let foundIndex = -1;

  try {
    for (const key of keys) {
      const regex = new RegExp(`"${key}"\\s*:`, 'g');
      regex.lastIndex = currentIndex;
      const match = regex.exec(jsonStr);
      
      if (match) {
        foundIndex = match.index;
        currentIndex = match.index + 1; 
      } else {
        return null;
      }
    }
    
    if (foundIndex === -1) return null;
    return jsonStr.substring(0, foundIndex).split('\n').length;
  } catch (e) {
    return null;
  }
};

// --- Component: File Input Area ---
const JsonInputColumn = ({ 
  label, 
  color, 
  jsonString, 
  setJsonString, 
  filename, 
  setFilename 
}) => {
  const [isValid, setIsValid] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!jsonString.trim()) {
      setIsValid(true);
      setErrorMsg(null);
      return;
    }
    try {
      JSON.parse(jsonString);
      setIsValid(true);
      setErrorMsg(null);
    } catch (e) {
      setIsValid(false);
      setErrorMsg(e.message);
    }
  }, [jsonString]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = (event) => setJsonString(event.target.result);
    reader.readAsText(file);
    e.target.value = null; 
  };

  const handleClear = () => {
    setJsonString('');
    setFilename('');
    setIsValid(true);
    setErrorMsg(null);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  const handleDownload = () => {
    if (!jsonString) return;
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `${label.toLowerCase().replace(/\s/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className={`px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50`}>
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${color}`}></div>
          <h3 className="font-semibold text-gray-700">{label}</h3>
          {filename && <span className="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded-md truncate max-w-[120px]">{filename}</span>}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => fileInputRef.current.click()} className="p-1.5 hover:bg-gray-200 rounded text-gray-600 transition-colors" title="Upload JSON">
            <Upload size={16} />
          </button>
          <button onClick={handleCopy} className="p-1.5 hover:bg-gray-200 rounded text-gray-600 transition-colors" title="Copy to Clipboard">
            {copySuccess ? <CheckCircle2 size={16} className="text-green-600"/> : <Copy size={16} />}
          </button>
          <button onClick={handleDownload} className="p-1.5 hover:bg-gray-200 rounded text-gray-600 transition-colors" title="Download JSON">
            <Download size={16} />
          </button>
          <button onClick={handleClear} className="p-1.5 hover:bg-red-100 hover:text-red-600 rounded text-gray-500 transition-colors" title="Clear">
            <Trash2 size={16} />
          </button>
        </div>
        <input type="file" accept=".json" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
      </div>

      <div className="relative flex-1 min-h-[300px]">
        <textarea
          value={jsonString}
          onChange={(e) => setJsonString(e.target.value)}
          placeholder={`Paste ${label} JSON here...`}
          className={`w-full h-full p-4 font-mono text-sm resize-none focus:outline-none bg-white ${isValid ? 'text-gray-800' : 'text-red-600'}`}
          spellCheck="false"
        />
        {!isValid && (
          <div className="absolute bottom-4 left-4 right-4 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-xs shadow-sm flex items-start gap-2">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span className="font-mono">{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Component: Param Diff Item ---
const ParamMismatchList = ({ mismatches, jsonContext, contextLabel }) => {
  const [searchTerm, setSearchTerm] = useState('');
  
  const filtered = mismatches.filter(m => 
    m.key.toLowerCase().includes(searchTerm.toLowerCase()) || 
    m.missing.some(p => p.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-orange-500 bg-opacity-10">
        <div className="flex items-center gap-2">
          <Braces size={18} className="text-orange-500" />
          <h3 className="font-semibold text-gray-800">Param Mismatches <span className="opacity-60 text-sm ml-1">({mismatches.length})</span></h3>
        </div>
      </div>

      {mismatches.length > 0 && (
        <div className="px-4 py-2 border-b border-gray-100 bg-gray-50">
           <div className="relative">
             <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
             <input 
               type="text" 
               placeholder="Filter keys or params..." 
               value={searchTerm}
               onChange={(e) => setSearchTerm(e.target.value)}
               className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:border-blue-400"
             />
           </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-2 bg-gray-50/50">
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8 text-center">
            <CheckCircle2 size={40} className="mb-2 opacity-20" />
            <p className="text-sm">{searchTerm ? "No matches found" : "All params match!"}</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((item) => {
              const lineNum = getLineNumber(jsonContext, item.key);
              return (
                <li key={item.key} className="flex flex-col gap-2 text-xs font-mono text-gray-600 bg-white border border-gray-100 px-3 py-3 rounded shadow-sm hover:border-orange-200 transition-colors group">
                  <div className="flex justify-between items-start">
                    <span className="font-semibold text-gray-800 break-all">{item.key}</span>
                    {lineNum && (
                      <span className="shrink-0 flex items-center gap-1 text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded border border-gray-200 opacity-70 group-hover:opacity-100 transition-opacity" title={`Line number in ${contextLabel}`}>
                        <MapPin size={10} /> Ln {lineNum}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] bg-red-50 border border-red-100 text-red-600 px-2 py-1 rounded">
                    Missing in Target: <span className="font-bold">{item.missing.join(', ')}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

// --- Component: Result Item ---
const DiffList = ({ title, keys, color, emptyMsg, icon: Icon, jsonContext, contextLabel }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState(false);

  const filteredKeys = keys.filter(k => k.toLowerCase().includes(searchTerm.toLowerCase()));

  const copyToClipboard = () => {
    const obj = {};
    keys.forEach(k => { obj[k] = "TRANSLATION_NEEDED"; });
    const text = JSON.stringify(obj, null, 2);
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className={`px-4 py-3 border-b border-gray-100 flex items-center justify-between ${color} bg-opacity-10`}>
        <div className="flex items-center gap-2">
          <Icon size={18} className={color.replace('bg-', 'text-')} />
          <h3 className="font-semibold text-gray-800">{title} <span className="opacity-60 text-sm ml-1">({keys.length})</span></h3>
        </div>
        {keys.length > 0 && (
          <button onClick={copyToClipboard} className="text-xs flex items-center gap-1.5 px-2 py-1 bg-white hover:bg-gray-50 border border-gray-200 rounded-md text-gray-600 transition-colors shadow-sm">
            {copied ? <CheckCircle2 size={12} className="text-green-500"/> : <Copy size={12}/>}
            {copied ? 'Copied' : 'Copy Keys'}
          </button>
        )}
      </div>

      {keys.length > 0 && (
        <div className="px-4 py-2 border-b border-gray-100 bg-gray-50">
           <div className="relative">
             <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
             <input type="text" placeholder="Filter keys..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:border-blue-400"/>
           </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-2 bg-gray-50/50">
        {filteredKeys.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8 text-center">
            <CheckCircle2 size={40} className="mb-2 opacity-20" />
            <p className="text-sm">{searchTerm ? "No matches found" : emptyMsg}</p>
          </div>
        ) : (
          <ul className="space-y-1">
            {filteredKeys.map((key) => {
              const lineNum = getLineNumber(jsonContext, key);
              return (
                <li key={key} className="flex items-start justify-between gap-2 text-xs font-mono text-gray-600 bg-white border border-gray-100 px-3 py-2 rounded shadow-sm hover:border-blue-200 transition-colors group">
                  <span className="break-all">{key}</span>
                  {lineNum && (
                     <span className="shrink-0 flex items-center gap-1 text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded border border-gray-200 opacity-70 group-hover:opacity-100 transition-opacity" title={`Line number in ${contextLabel}`}>
                       <MapPin size={10} /> Ln {lineNum}
                     </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const [sourceJson, setSourceJson] = useState('');
  const [targetJson, setTargetJson] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [targetName, setTargetName] = useState('');
  const [msg, setMsg] = useState(null);
  const [diff, setDiff] = useState(null);

  // Analyze Diff
  useEffect(() => {
    if (!sourceJson.trim() || !targetJson.trim()) {
      setDiff(null);
      return;
    }
    try {
      const sourceObj = JSON.parse(sourceJson);
      const targetObj = JSON.parse(targetJson);
      const sourceKeys = flattenKeys(sourceObj);
      const targetKeys = flattenKeys(targetObj);
      
      const missingInTarget = sourceKeys.filter(k => !targetKeys.includes(k));
      const extraInTarget = targetKeys.filter(k => !sourceKeys.includes(k));

      // Check for Param Mismatches in SHARED keys
      const sharedKeys = sourceKeys.filter(k => targetKeys.includes(k));
      const paramMismatches = [];
      
      sharedKeys.forEach(key => {
        const sourceVal = getValue(sourceObj, key);
        const targetVal = getValue(targetObj, key);
        
        if (typeof sourceVal === 'string' && typeof targetVal === 'string') {
          const sParams = extractParams(sourceVal);
          const tParams = extractParams(targetVal);
          
          const missing = sParams.filter(p => !tParams.includes(p));
          
          if (missing.length > 0) {
            paramMismatches.push({
              key,
              missing,
              sourceVal
            });
          }
        }
      });

      setDiff({ missingInTarget, extraInTarget, paramMismatches });
    } catch (e) {
      setDiff(null);
    }
  }, [sourceJson, targetJson]);

  // Load Example Data
  const loadExample = () => {
    const exampleA = {
      "nav": {
        "welcome": "Welcome, {{name}}!",
        "messages": "You have {{count}} new messages.",
        "nested": { "deep": "Value", "empty": "", "emptyObj": {} }
      },
      "footer": { "copyright": "All rights reserved" },
    };
    const exampleB = {
      "nav": {
        "welcome": "Bienvenido!", // Missing {{name}}
        "messages": "Tienes {{count}} mensajes nuevos.",
        "nested": { "deep": "Valor", "empty": "" }
      },
      "footer": {
        "copyright": "Todos los derechos reservados",
      },
    };
    setSourceJson(JSON.stringify(exampleA, null, 2));
    setTargetJson(JSON.stringify(exampleB, null, 2));
    setSourceName('en.json');
    setTargetName('es.json');
    setMsg(null);
  };

  const handleReorder = () => {
    try {
      if (!sourceJson || !targetJson) return;
      const source = JSON.parse(sourceJson);
      const target = JSON.parse(targetJson);
      const newTarget = reorderObject(source, target);
      setTargetJson(JSON.stringify(newTarget, null, 2));
      setMsg({ type: 'success', text: 'Target reordered to match Source!' });
      setTimeout(() => setMsg(null), 3000);
    } catch (e) {
      setMsg({ type: 'error', text: 'Invalid JSON.' });
    }
  };

  const handleSortSource = () => {
    try {
      if (!sourceJson) return;
      const source = JSON.parse(sourceJson);
      const sortedSource = sortObjectRecursive(source);
      setSourceJson(JSON.stringify(sortedSource, null, 2));
      setMsg({ type: 'success', text: 'Source file sorted alphabetically!' });
      setTimeout(() => setMsg(null), 3000);
    } catch (e) {
      setMsg({ type: 'error', text: 'Invalid Source JSON.' });
    }
  };

  const handleSortTarget = () => {
    try {
      if (!targetJson) return;
      const target = JSON.parse(targetJson);
      const sortedTarget = sortObjectRecursive(target);
      setTargetJson(JSON.stringify(sortedTarget, null, 2));
      setMsg({ type: 'success', text: 'Target file sorted alphabetically!' });
      setTimeout(() => setMsg(null), 3000);
    } catch (e) {
      setMsg({ type: 'error', text: 'Invalid Target JSON.' });
    }
  };

  const handlePopulateMissing = () => {
    try {
      if (!sourceJson || !targetJson) return;
      const source = JSON.parse(sourceJson);
      const target = JSON.parse(targetJson);
      const newTarget = fillMissingKeys(source, target);
      setTargetJson(JSON.stringify(newTarget, null, 2));
      setMsg({ type: 'success', text: 'Missing keys added to Target!' });
      setTimeout(() => setMsg(null), 3000);
    } catch (e) {
      setMsg({ type: 'error', text: 'Invalid JSON.' });
    }
  };

  const handleSanitize = () => {
    let sModified = false;
    let tModified = false;

    if (sourceJson) {
      try {
        const source = JSON.parse(sourceJson);
        const cleaned = sanitizeRecursively(source);
        const newStr = JSON.stringify(cleaned, null, 2);
        if (newStr !== sourceJson) {
            setSourceJson(newStr);
            sModified = true;
        }
      } catch (e) { /* ignore parse error */ }
    }

    if (targetJson) {
      try {
        const target = JSON.parse(targetJson);
        const cleaned = sanitizeRecursively(target);
        const newStr = JSON.stringify(cleaned, null, 2);
        if (newStr !== targetJson) {
            setTargetJson(newStr);
            tModified = true;
        }
      } catch (e) { /* ignore parse error */ }
    }

    if (sModified || tModified) {
        setMsg({ type: 'success', text: 'Sanitized empty entries!' });
        setTimeout(() => setMsg(null), 3000);
    } else {
         setMsg({ type: 'success', text: 'Nothing to sanitize.' });
        setTimeout(() => setMsg(null), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm z-10 sticky top-0">
        <div className="max-w-7xl mx-auto flex flex-col xl:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full xl:w-auto">
            <div className="p-2 bg-blue-600 rounded-lg text-white">
              <FileJson size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 leading-tight">I18n Diff Tool</h1>
              <p className="text-xs text-gray-500">Compare Translation Files</p>
            </div>
            {msg && (
                <div className={`ml-4 text-xs px-3 py-1.5 rounded-full animate-fade-in whitespace-nowrap ${msg.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {msg.text}
                </div>
             )}
          </div>
          
          <div className="flex flex-wrap items-center justify-end gap-2 w-full xl:w-auto">
             <button onClick={handleSortSource} disabled={!sourceJson} className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors border shadow-sm ${sourceJson ? 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700' : 'bg-gray-50 text-gray-300 border-transparent cursor-not-allowed'}`} title="Sort Source JSON keys alphabetically">
              <ArrowDownAZ size={14} /> Sort Source
            </button>
            <button onClick={handleSortTarget} disabled={!targetJson} className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors border shadow-sm ${targetJson ? 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700' : 'bg-gray-50 text-gray-300 border-transparent cursor-not-allowed'}`} title="Sort Target JSON keys alphabetically">
              <ArrowDownAZ size={14} /> Sort Target
            </button>
            <div className="h-6 w-px bg-gray-300 mx-1 hidden sm:block"></div>
            <button onClick={handlePopulateMissing} disabled={!diff || diff.missingInTarget.length === 0} className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors border shadow-sm ${(diff && diff.missingInTarget.length > 0) ? 'bg-white border-gray-200 hover:bg-green-50 text-green-700' : 'bg-gray-50 text-gray-300 border-transparent cursor-not-allowed'}`} title="Add missing keys to Target with placeholder">
              <FilePlus2 size={14} /> Populate Missing
            </button>
             <button onClick={handleReorder} disabled={!diff} className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors border shadow-sm ${diff ? 'bg-white border-gray-200 hover:bg-blue-50 text-blue-700' : 'bg-gray-50 text-gray-300 border-transparent cursor-not-allowed'}`} title="Reorder keys in Target to match Source">
              <AlignJustify size={14} /> Fix Order
            </button>
            <button onClick={handleSanitize} disabled={!sourceJson && !targetJson} className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors border shadow-sm ${(sourceJson || targetJson) ? 'bg-white border-gray-200 hover:bg-red-50 text-red-600' : 'bg-gray-50 text-gray-300 border-transparent cursor-not-allowed'}`} title="Remove empty strings and empty objects">
              <Eraser size={14} /> Sanitize Both
            </button>
            <div className="h-6 w-px bg-gray-300 mx-1 hidden sm:block"></div>
            <button onClick={loadExample} className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
              <Code size={14} /> Sample
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-6 overflow-hidden">
        <div className="max-w-7xl mx-auto h-full flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-[40vh] md:h-[45vh]">
            <JsonInputColumn label="Source File (e.g. English)" color="bg-blue-500" jsonString={sourceJson} setJsonString={setSourceJson} filename={sourceName} setFilename={setSourceName} />
            <JsonInputColumn label="Target File (e.g. Spanish)" color="bg-purple-500" jsonString={targetJson} setJsonString={setTargetJson} filename={targetName} setFilename={setTargetName} />
          </div>

          <div className="flex-1 min-h-[300px]">
             {(!sourceJson.trim() || !targetJson.trim()) ? (
               <div className="h-full flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
                 <ArrowRightLeft size={48} className="mb-4 opacity-20" />
                 <p className="font-medium">Enter JSON in both panels to compare</p>
               </div>
             ) : (
               <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 h-full">
                 <DiffList title="Missing Keys" keys={diff?.missingInTarget || []} color="bg-red-500" emptyMsg="Good job! No missing translations." icon={AlertCircle} jsonContext={sourceJson} contextLabel="Source" />
                 <DiffList title="Extra / Deprecated Keys" keys={diff?.extraInTarget || []} color="bg-amber-500" emptyMsg="Clean! No extra keys found." icon={CheckCircle2} jsonContext={targetJson} contextLabel="Target" />
                 <ParamMismatchList mismatches={diff?.paramMismatches || []} jsonContext={targetJson} contextLabel="Target" />
               </div>
             )}
          </div>
        </div>
      </main>
    </div>
  );
}
