import { readToolResult, toolFailure } from '../utils/toolResults';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { workspaceItemId } from '../utils/taskManagement';
import { localDay } from '../utils/workspaceDates';
import {
  Network,
  Sparkles,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  RotateCw,
  FolderTree,
  Download,
  Search,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Edit2,
  Check,
} from 'lucide-react';
import { AppLanguage, MindMapItem, MindMapNode } from '../types';

interface MindMapViewProps {
  lang: AppLanguage;
  mindMaps: MindMapItem[];
  onAddMindMap: (mm: MindMapItem) => void;
  onUpdateMindMap: (id: string, update: (latest: MindMapItem) => MindMapItem) => void;
  onDeleteMindMap: (id: string) => void;
}

export const MindMapView: React.FC<MindMapViewProps> = ({
  lang,
  mindMaps,
  onAddMindMap,
  onUpdateMindMap,
  onDeleteMindMap,
}) => {
  const [confirmMapId,setConfirmMapId]=useState<string|null>(null);
  const [confirmNode, setConfirmNode] = useState<{mapId:string;nodeId:string}|null>(null);
  const [toolError, setToolError] = useState(false);
  const [limitError, setLimitError] = useState(false);
  const [activeMapId, setActiveMapId] = useState<string>(mindMaps[0]?.id || '');
  const [aiTopic, setAiTopic] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [editing, setEditing] = useState<{mapId:string;nodeId:string;label:string;description:string}|null>(null);
  const requestRef = useRef<AbortController|null>(null);

  const activeMap = mindMaps.find((m) => m.id === activeMapId) || mindMaps[0];
  const ug = lang === 'ug';
  const cancelGeneration = () => {
    const active = requestRef.current;
    requestRef.current = null;
    active?.abort();
    setIsGenerating(false);
    setToolError(false);
  };
  useLayoutEffect(() => {
    setIsGenerating(false);
    setToolError(false);
    return () => {
      const active = requestRef.current;
      requestRef.current = null;
      active?.abort();
    };
  }, [lang]);
  const selectMap = (id:string) => {
    cancelGeneration();
    setActiveMapId(id);
    setConfirmMapId(null);
    setConfirmNode(null);
    setEditing(null);
    setSearchFilter('');
    setLimitError(false);
  };
  const createManualMap=()=>{
    if(!aiTopic.trim() || requestRef.current)return;
    const id=workspaceItemId('mm');
    onAddMindMap({id,title:aiTopic.trim(),topic:aiTopic.trim(),createdAt:localDay(),root:{id:id+'-root',label:aiTopic.trim(),color:'#6366f1',expanded:true,children:[]}});
    selectMap(id);setAiTopic('');
  };

  const handleGenerateMindMap = async () => {
    if (!aiTopic.trim() || requestRef.current) return;
    const topic = aiTopic.trim();
    const controller = new AbortController();
    requestRef.current = controller;
    setToolError(false);
    setIsGenerating(true);
    try {
      const res = await fetch('/api/generate-mindmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ topic, language: lang }),
      });

      const data = await readToolResult(res, 'generate-mindmap');
      if (requestRef.current !== controller || controller.signal.aborted) return;
      const id = workspaceItemId('mm');
      const newMap: MindMapItem = {
        id, title: data.root.label.trim(), topic,
        root: assignUniqueNodeIds(data.root, id + '-root'),
        createdAt: localDay(),
      };
      onAddMindMap(newMap);
      selectMap(id);
      setAiTopic('');
    } catch {
      if (requestRef.current === controller && !controller.signal.aborted) setToolError(true);
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setIsGenerating(false);
      }
    }
  };

  // Generated IDs are model output, not stable identifiers. Normalize before editing.
  const assignUniqueNodeIds = (node: MindMapNode, path: string): MindMapNode => ({
    id: path,
    label: node.label.trim(),
    description: typeof node.description === 'string' ? node.description.trim().slice(0,1000) : undefined,
    color: typeof node.color === 'string' && /^#[a-fA-F0-9]{6}$/.test(node.color) ? node.color : '#6366f1',
    expanded: node.expanded !== false,
    children: node.children?.map((child, i) => assignUniqueNodeIds(child, path + '-' + i)),
  });

  const mutateNode = (node: MindMapNode, target: string, update: (found: MindMapNode)=>MindMapNode): MindMapNode => {
    if (node.id === target) return update(node);
    return node.children ? {...node, children:node.children.map(n=>mutateNode(n,target,update))} : node;
  };
  const countNodes = (node:MindMapNode):number => 1 + (node.children || []).reduce((n,c)=>n+countNodes(c),0);
  const toggleNodeExpansion = (nodeId: string) => {
    if (!activeMap) return;
    onUpdateMindMap(activeMap.id, latest => ({...latest,root:mutateNode(latest.root,nodeId,node=>({...node, expanded:node.expanded === false}))}));
  };
  const addChildNode = (parentId: string, depth:number) => {
    if (!activeMap) return;
    if (depth>=11 || countNodes(activeMap.root)>=200) {setLimitError(true);return;}
    cancelGeneration();
    setLimitError(false);
    const newChild: MindMapNode = {
      id: workspaceItemId('node'),
      label: ug ? 'يېڭى نۇقتا' : 'New Sub-topic',
      color: '#6366f1', expanded: true,
    };
    onUpdateMindMap(activeMap.id,latest=> countNodes(latest.root)>=200 ? latest : ({
      ...latest,root:mutateNode(latest.root,parentId,node=>({...node,expanded:true,children:[...(node.children||[]),newChild]})),
    }));
  };
  const deleteNode = (targetId: string) => {
    if (!activeMap || targetId === activeMap.root.id) return;
    cancelGeneration();
    const removeRecursive = (node: MindMapNode): MindMapNode => {
      if (!node.children) return node;
      return {...node,children:node.children.filter(c=>c.id!==targetId).map(removeRecursive)};
    };
    onUpdateMindMap(activeMap.id,latest=>({...latest,root:removeRecursive(latest.root)}));
    setConfirmNode(null);
    setEditing(null);
    setLimitError(false);
  };
  const saveNode = () => {
    if (!activeMap || !editing || editing.mapId!==activeMap.id || !editing.label.trim()) return;
    const {mapId,nodeId,label,description}=editing;
    const nextLabel = label.trim();
    onUpdateMindMap(mapId,latest=>({
      ...latest,
      title:latest.root.id===nodeId?nextLabel:latest.title,
      root:mutateNode(latest.root,nodeId,node=>({...node,label:nextLabel,description:description.trim()||undefined})),
    }));
    setEditing(null);
  };

  const handleExportText = () => {
    if (!activeMap) return;
    // User labels are text, not Markdown directives. Newlines must not inject additional outline nodes.
    const escape = (value:string) => value.replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/[\\\`*_{}\[\]()<>#!|]/g,'\\$&');
    const buildIndent = (node: MindMapNode, level = 0): string => {
      const label = escape(node.label);
      let line = '  '.repeat(level)+'- '+label+(node.description?': '+escape(node.description):'')+'\n';
      for (const child of node.children || []) line += buildIndent(child,level+1);
      return line;
    };
    const outline = '# '+escape(activeMap.title)+'\n\n'+buildIndent(activeMap.root);
    const url = URL.createObjectURL(new Blob([outline], {type:'text/markdown;charset=utf-8'}));
    const a = document.createElement('a');
    a.href=url;
    a.download=(activeMap.title.replace(/[\\/<>:"|?*\u0000-\u001f\u007f]/g,'_').replace(/\s+/g,'_').slice(0,120)||'mindmap')+'_mindmap.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };

  const searchKey=(s:string)=>s.normalize('NFKC').replace(/\u0640/g,'').trim().toLocaleLowerCase();
  const query=searchKey(searchFilter);
  const matches=(node:MindMapNode)=>!query || searchKey(node.label).includes(query) || (typeof node.description==='string' && searchKey(node.description).includes(query));
  const countMatches=(node:MindMapNode):number=>(matches(node)?1:0)+(node.children||[]).reduce((n,c)=>n+countMatches(c),0);

  // Render as a regular recursive function; defining a component in the parent
  // remounts the entire tree on every parent update and destroys focused edits.
  const renderNode = (node: MindMapNode, depth: number): React.ReactNode => {
    const hasChildren = !!node.children?.length;
    const isExpanded = !!query || node.expanded !== false;
    const edit = editing?.mapId===activeMap?.id && editing?.nodeId===node.id ? editing : null;
    const confirm = confirmNode?.mapId===activeMap?.id && confirmNode?.nodeId===node.id;
    return (
      <div key={node.id} className="relative ps-2 sm:ps-6 my-2 min-w-0">
        {depth > 0 && <div className="absolute start-0 top-4 w-2 sm:w-6 h-[2px] bg-slate-300 dark:bg-slate-700" />}
        <div className="absolute start-0 top-0 bottom-0 w-[2px] bg-slate-200 dark:bg-slate-800" />
        <div className="relative inline-flex flex-wrap items-center gap-2 max-w-full min-w-0">
          {hasChildren ? (
            <button onClick={() => toggleNodeExpansion(node.id)} disabled={!!query}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? (ug?'تارماقلارنى يىغىش':'Collapse branches') : (ug?'تارماقلارنى ئېچىش':'Expand branches')}
              className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs shrink-0 cursor-pointer">
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className={'w-3.5 h-3.5 '+((lang==='ug'||lang==='ar')?'rotate-180':'')} />}
            </button>
          ) : <div className="w-2 h-2 rounded-full bg-slate-400 shrink-0 ms-1.5" />}
          <div className={'px-2 sm:px-3.5 py-2 rounded-2xl border transition-all flex flex-wrap items-center gap-2 min-w-0 max-w-full [overflow-wrap:anywhere] '+(matches(node)?'opacity-100':'opacity-40')+' '+(depth===0?'bg-indigo-600 text-white font-bold text-sm shadow-md border-indigo-500':depth===1?'bg-white dark:bg-slate-900 border-indigo-300 dark:border-indigo-800/80 text-slate-900 dark:text-white font-bold text-xs shadow-xs':'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-300 text-xs')}>
            {edit ? (
              <div className="flex flex-col gap-1 min-w-0 max-w-full w-full">
                <input type="text" maxLength={250} value={edit.label} onChange={e=>setEditing({...edit,label:e.target.value})}
                  aria-label={ug?'نۇقتا ئىسمى':'Node label'}
                  onKeyDown={e=>{if(e.key==='Escape'){setEditing(null);}else if(e.key==='Enter'){saveNode();}}}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white px-2 py-1 rounded-lg text-xs min-w-0 w-full"
                  autoFocus />
                <textarea maxLength={1000} value={edit.description} onChange={e=>setEditing({...edit,description:e.target.value})} rows={2}
                  aria-label={ug?'نۇقتا چۈشەندۈرۈشى':'Node description'} className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white px-2 py-1 rounded-lg text-xs min-w-0 w-full" />
                <div className="flex flex-wrap gap-1">
                <button onClick={saveNode} disabled={!edit.label.trim()} className="p-1 border rounded-md text-xs">{ug?'ساقلاش':'Save node'}</button>
                <button onClick={()=>setEditing(null)} className="p-1 border rounded-md text-xs">{ug?'بىكار قىلىش':'Cancel edit'}</button></div>
              </div>
            ) : (
              <div className="flex flex-col min-w-0 max-w-full">
                <span className="leading-tight">{node.label}</span>
                {node.description && <span className="text-[10px] opacity-90 font-normal">{node.description}</span>}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1 shrink-0">
              <button onClick={() => {cancelGeneration();setEditing(edit?null:{mapId:activeMap!.id,nodeId:node.id,label:node.label,description:typeof node.description==='string'?node.description:''});setConfirmNode(null);}}
                className="p-2 rounded-md bg-black/10 hover:bg-black/20 text-current"
                title={ug?'نۇقتىنى تەھرىرلەش':'Edit node'} aria-label={ug?'نۇقتىنى تەھرىرلەش':'Edit node'}><Edit2 className="w-3 h-3" /></button>
              <button onClick={() => addChildNode(node.id,depth)}
                className="p-2 rounded-md bg-emerald-600 text-white"
                title={ug?'تارماق قوشۇش':'Add child node'} aria-label={ug?'تارماق قوشۇش':'Add child node'}><Plus className="w-3 h-3" /></button>
              {depth > 0 && <button onClick={() => {cancelGeneration();setConfirmNode({mapId:activeMap!.id,nodeId:node.id});}}
                className="p-2 rounded-md bg-red-600 text-white"
                title={ug?'نۇقتىنى ئۆچۈرۈش':'Delete node'} aria-label={ug?'نۇقتىنى ئۆچۈرۈش':'Delete node'}><Trash2 className="w-3 h-3" /></button>}
            </div>
            {confirm && <div className="w-full flex flex-wrap gap-1 items-center text-xs">
              <span>{ug?'بۇ نۇقتا ۋە تارماقلىرى ئۆچۈرۈلىدۇ.':'This node and its branches will be deleted.'}</span>
              <button onClick={()=>deleteNode(node.id)} className="p-1 rounded bg-red-700 text-white">{ug?'ئۆچۈرۈشنى جەزملەشتۈرۈش':'Confirm delete node'}</button>
              <button onClick={()=>setConfirmNode(null)} className="p-1 border rounded">{ug?'بىكار قىلىش':'Cancel delete'}</button>
            </div>}
          </div>
        </div>
        {hasChildren && isExpanded && <div className="ms-1 sm:ms-4 border-s border-dashed border-slate-300 dark:border-slate-700 ps-1">
          {node.children!.map(child=>renderNode(child,depth+1))}
        </div>}
      </div>
    );
  };

  return (
    <div id="mindmap-main-container" className="space-y-6 pb-16 min-w-0" dir={lang === "ug" || lang === "ar" ? "rtl" : "ltr"}>
      {limitError && <p role="alert" className="rounded-xl border border-amber-500 p-3 text-sm">{ug ? "خەرىتە 200 نۇقتا ياكى 12 قەۋەت چېكىگە يەتتى." : "This map has reached the limit of 200 nodes or 12 levels."}</p>}
      {toolError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-800 p-3 text-sm">{toolFailure[lang]}</p>}
      {/* Top Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-700 text-white shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center">
              <Network className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold">
                {lang === 'ug'
                  ? '🎨 ئەقلىي پىكىر خەرىتىسى (AI Mind Map)'
                  : lang === 'tr'
                  ? '🎨 AI Zihin Haritası ve Kavram Ağacı'
                  : lang === 'ar'
                  ? '🎨 الخرائط الذهنية الذكية وشجرة المفاهيم'
                  : '🎨 AI Interactive Mind Map & Concept Tree'}
              </h2>
              <p className="text-xs text-white/80">
                {lang === 'ug'
                  ? 'مۇرەككەپ تۈر ۋە كۆز قاراشلارنى شېخىلانغان گرافىكلىق قۇرۇلمىدا كۆرۈنۈشلەشتۈرۈش'
                  : 'Hierarchical conceptual visualization and tree architecture'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportText}
              disabled={!activeMap}
              className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs backdrop-blur-md transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ug' ? 'Markdown چىقىرىش' : 'Export MD'}</span>
            </button>
          </div>
        </div>

        {/* AI Quick Generator Input Bar */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white/15 backdrop-blur-md p-2 rounded-2xl border border-white/20">
          <Sparkles className="w-4 h-4 text-amber-300 ms-2 shrink-0" />
          <input
            type="text"
            value={aiTopic}
            onChange={(e) => {cancelGeneration();setAiTopic(e.target.value);}}
            maxLength={250}
            aria-label={ug?"خەرىتە تېمىسى":"Map topic"}
            onKeyDown={(e) => e.key === 'Enter' && handleGenerateMindMap()}
            placeholder={
              lang === 'ug'
                ? 'AI پىكىر خەرىتىسى ھاسىللاش ئۈچۈن بىر نىشان ياكى تېما يېزىڭ (مەسىلەن: "SaaS Startup Architecture")...'
                : 'Enter a topic to generate an AI mind map structure...'
            }
            className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-white/60 focus:outline-none"
          />
          <button onClick={createManualMap} disabled={!aiTopic.trim()||isGenerating} className="px-3 py-2 rounded-xl bg-white/20 border border-white/40 text-white text-xs disabled:opacity-50">{lang==='ug'?'قولدا قۇرۇش':'Create blank map'}</button>
          <button
            onClick={handleGenerateMindMap}
            disabled={!aiTopic.trim() || isGenerating}
            className="px-4 py-2 rounded-xl bg-white text-teal-900 font-bold text-xs hover:bg-white/90 disabled:opacity-50 transition-all flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {isGenerating && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
            <span>{isGenerating ? (ug?'ھاسىللاۋاتىدۇ...':'Generating...') : (ug?'ھاسىللاش':'Generate map')}</span>
          </button>
          {isGenerating && <button type="button" onClick={cancelGeneration} className="px-3 py-2 border border-white rounded-xl text-xs">{ug?'بىكار قىلىش':'Cancel generation'}</button>}
        </div>
        <p className="text-xs text-white/95">{ug?'AI غا پەقەت تېما ئەۋەتىلىدۇ؛ مەخپىي ئۇچۇر ئۈچۈن قولدا قۇرۇڭ.':'AI receives only the topic. For private information, create a blank map instead.'}</p>
      </div>

      {activeMap && <div className="flex flex-wrap gap-2 items-center">
        {confirmMapId===activeMap.id?<><p role="alert" className="text-xs text-red-700">{lang==='ug'?'پۈتۈن خەرىتە ۋە تارماقلىرى ئۆچۈرۈلىدۇ.':'The entire map and branches will be removed.'}</p><button className="bg-red-700 text-white rounded-lg px-3 py-2 text-xs" onClick={()=>{onDeleteMindMap(activeMap.id);selectMap('');}}>{lang==='ug'?'ئۆچۈرۈشنى تەستىقلاش':'Confirm delete map'}</button><button className="border rounded-lg px-3 py-2 text-xs" onClick={()=>setConfirmMapId(null)}>{lang==='ug'?'بىكار قىلىش':'Cancel'}</button></>:<button className="border rounded-lg px-3 py-2 text-xs text-red-700" onClick={()=>{cancelGeneration();setConfirmMapId(activeMap.id);}}>{lang==='ug'?'خەرىتىنى ئۆچۈرۈش':'Delete map'}</button>}
      </div>}
      {/* Map selector + Zoom + Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          {mindMaps.map((map) => (
            <button
              key={map.id}
              onClick={() => selectMap(map.id)}
              aria-pressed={map.id===activeMap?.id}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold min-w-0 max-w-full break-all transition-all flex items-center gap-1.5 ${
                map.id === activeMap?.id
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <FolderTree className="w-3 h-3" />
              <span>{map.title}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={lang === 'ug' ? 'نۇقتىلارنى سۈزۈش...' : 'Filter nodes...'}
              aria-label={ug?"نۇقتىلارنى ئىزدەش":"Filter nodes"} className="ps-8 pe-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none w-36 sm:w-44"
            />
          </div>

          <button
            onClick={() => setZoomLevel((prev) => Math.max(70, prev - 10))}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
            title={ug?"كىچىكلىتىش":"Zoom Out"} aria-label={ug?"كىچىكلىتىش":"Zoom Out"}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-bold text-slate-500">{zoomLevel}%</span>
          <button
            onClick={() => setZoomLevel((prev) => Math.min(140, prev + 10))}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
            title={ug?"چوڭايتىش":"Zoom In"} aria-label={ug?"چوڭايتىش":"Zoom In"}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Visual Canvas Container */}
      <div
        className="p-3 sm:p-10 rounded-3xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 shadow-inner overflow-x-auto min-h-[480px]"
      >
        {activeMap ? (
          <><div role="status" className="text-xs text-slate-500">{query ? (ug ? "ماس نۇقتىلار: " : "Matching nodes: ")+countMatches(activeMap.root):""}</div><div style={{zoom: zoomLevel / 100}}>{renderNode(activeMap.root,0)}</div></>
        ) : (
          <div className="p-12 text-center text-slate-400">
            {lang === 'ug' ? 'پىكىر خەرىتىسى تېپىلمىدى' : 'No mind map available'}
          </div>
        )}
      </div>
    </div>
  );
};
