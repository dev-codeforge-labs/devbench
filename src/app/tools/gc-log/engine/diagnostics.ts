// Non-event records printed by -Xlog:gc*. Match their message families as well
// as their tags so a new JVM diagnostic on an existing channel stays visible.
const exitSummary =
  /^(?:Heap$|Stopping ZGC|ZHeap|Cache\s|size classes|Shenandoah Heap|Collection set|Status:|Reserved region|-[ \t]|[\d.]+[KMGT]\b|(?:garbage-first heap|def new generation|tenured generation|PSYoungGen|ParOldGen|DefNew|Tenured)\s+total|(?:eden|from|to|the|object)\s+space|region size|(?:Metaspace|class space)\s+used)/i;
const auxiliary: Record<string, RegExp> = {
  gc: /^(?:Trigger:|Heuristics ergonomically sets|Failed to allocate|Cancelling GC|Cancelled|(?:Allocation|Relocation) Stall)/,
  'gc,task': /^Using \d+ /,
  'gc,cds': /^Mark (?:closed|open) archive regions/,
  'gc,stringtable': /^Cleaned string and symbol table/,
  'gc,thread': /^Cancelling GC/,
  'gc,promotion': /^Promotion failed/,
  'gc,free': /^Free:/,
  'gc,heap,coops': /^Heap address:/,
  'gc,exit': exitSummary,
  'gc,heap,exit': exitSummary,
  'gc,ergo':
    /^(?:Adaptive CSet Selection|At (?:end|start) of|Attempting (?:full|maximal|maximum) |Collectable Garbage:|Evacuation Targets:|Free[: ]|Good progress for |Pacer for )/,
  'gc,init':
    /^(?:NUMA Support|Large Page Support|Memory|Pre-touch|Compressed Oops|Concurrent (?:Refinement )?Workers|Parallel Workers|Periodic GC|Address Space|Reserved Space|Alignments|Available space|CardTable entry size|GC (?:Workers|threads)|Heap (?:Backing|backed|Region Count)|Heuristics|Humongous [Oo]bject|Initializing The Z|Max TLAB|Medium Page|Mode:|Page Size|Pre-mapping|Reference processing|Regions:|Runtime Workers|Safepointing|Shenandoah |Soft Max |TLAB Size|Uncommit|Using legacy |Workers:)/,
  'gc,heap':
    /^(?:(?:PSYoungGen|ParOldGen|DefNew|Tenured|Allocated|Capacity|Compacted|Free|Garbage|Live|Promoted|Reclaimed|Reserve|Used|Page Cache Flushed|(?:Soft Max|Max|Min) Capacity):|(?:Heap|Young Generation|Old Generation) Statistics:|Mark Start\s+Mark End)/,
  'gc,metaspace':
    /^(?:CDS archive|Compressed class space mapped|Encoding Range|Klass (?:ID )?Range|Narrow klass|Protection zone|UseCompressedClassPointers)/,
  'gc,alloc': /^(?:Allocation Stalls:|Mark Start\s+Mark End)/,
  'gc,load': /^Load:/,
  'gc,marking': /^(?:Mark:|Mark Stack Usage:)/,
  'gc,mmu': /^MMU:/,
  'gc,nmethod': /^NMethods:/,
  'gc,ref':
    /^(?:Clearing All Soft|Discovered\s+references|Encountered\s+(?:Discovered|references)|Enqueued\s+references|(?:Final|Phantom|Soft|Weak)(?: References)?:)/,
  'gc,reloc':
    /^(?:Age Table:|Candidates\s+Selected|Eden\s|Forwarding Usage:|(?:Large|Medium|Small) Pages:|Live\s+Garbage|Relocation:|Survivor\s|Using tenuring threshold:)/,
  'gc,stats':
    /(?:^$|\d+\s+us\b|\(lvls,|[\d.]+\s*\/\s*[\d.]+|^(?:=+|Last 10s|Avg \/ Max|GC STATISTICS|"|All times are|all workers\.|and post-safepoint|from the STW|invisible to the|Pacing delays|observed pacing|time in the pacing|OS takes longer|Higher delay|Raise max|Under allocation|under stop-the-world|tune GC heuristics|to avoid Degenerated|enough regions|\d+\s+(?:successful|invoked|caused|happened|upgraded|Degenerated|Full|allocation)))/i,
};

const phaseDetail =
  /^(?:Phase \d+|Adjust (?:Pointers|Roots)|Compaction Phase|Forward|Marking Phase|Post Compact|Summary Phase|(?:Pre |Post )?Evacuate Collection Set|Merge Heap Roots|Other:)/;
export function isDiagnostic(tags: string, message: string): boolean {
  if (!tags)
    return (
      Object.keys(auxiliary).some((tag) => isDiagnostic(tag, message)) || phaseDetail.test(message)
    );
  if (tags.endsWith(',exit') && (!message || /^\d+ x \d+\s*[KMGT] regions/.test(message)))
    return true;
  if (
    tags === 'gc,stats' &&
    /^(?:Allocation pacing accrued:|\d+\s+(?:of\s+\d+ ms|Completed GCs|abbreviated))/.test(message)
  )
    return true;
  if (tags === 'gc,phases' || tags === 'gc,phases,start') return phaseDetail.test(message);
  return auxiliary[tags]?.test(message) ?? false;
}
