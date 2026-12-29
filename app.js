const projectConfig=window.MEMORY_BOOK_CONFIG;
const labels=projectConfig.categories;
const keys=Object.keys(labels);
const $=(s)=>document.querySelector(s), $$=(s)=>[...document.querySelectorAll(s)];
const esc=(v)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=(v)=>Number(v||0).toLocaleString("zh-CN");
const clean=(v,f="暂无摘要")=>v&&String(v).trim()
  ?projectConfig.textReplacements.reduce((text,{pattern,replacement})=>text.replace(pattern,replacement),String(v))
  :f;
const fmtTime=(v)=>{
  if(v===undefined||v===null||v==="")return "未知";
  const d=typeof v==="number"||/^\d+$/.test(String(v))?new Date(Number(v)<100000000000?Number(v)*1000:Number(v)):new Date(v);
  return isNaN(d)? "未知":d.toLocaleDateString("zh-CN",{year:"numeric",month:"short",day:"numeric"});
};
let report={},analysis={},insights={},records=[],category="全部",importances=new Set(),page=1,pageSize=12,timelineExpanded=false,importantExpanded=false,frequencyExpanded=false;

function set(s,h){const el=$(s);if(el)el.innerHTML=h}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(t.timer);t.timer=setTimeout(()=>t.classList.remove("show"),2200)}
function alignAtTop(element,behavior="auto"){
  if(!element)return;
  const top=window.scrollY+element.getBoundingClientRect().top-68;
  window.scrollTo({top:Math.max(0,top),behavior});
}
function updateFloatingControls(){
  const marker=innerHeight*.45;
  const activePanel=$$(".panel").find(panel=>{
    const rect=panel.getBoundingClientRect();
    return rect.top<=marker&&rect.bottom>marker;
  });
  const activeId=activePanel?.id;
  $("#themePicker").hidden=activeId!=="home";
  $("#floatingCollapseTimeline").hidden=!timelineExpanded||activeId!=="timeline";
  const importantRect=$("#importantGroup").getBoundingClientRect();
  const frequencyRect=$("#frequencyGroup").getBoundingClientRect();
  const importantActive=activeId==="insights"&&importantRect.top<=marker&&importantRect.bottom>marker;
  const frequencyActive=activeId==="insights"&&frequencyRect.top<=marker&&frequencyRect.bottom>marker;
  const showImportant=importantActive&&(insights.importantOccurrences||[]).length>4;
  const showFrequency=frequencyActive&&(insights.frequencySummary||[]).length>4;
  $("#toggleImportantMiddle").hidden=!showImportant;
  $("#toggleFrequencyMiddle").hidden=!showFrequency;
  $("#toggleImportantMiddle").textContent=importantExpanded?"收起":"展开";
  $("#toggleFrequencyMiddle").textContent=frequencyExpanded?"收起":"展开";
  $("#toggleImportantMiddle").setAttribute("aria-expanded",String(importantExpanded));
  $("#toggleFrequencyMiddle").setAttribute("aria-expanded",String(frequencyExpanded));
  $("#insightsFloatingControls").hidden=!showImportant&&!showFrequency;
}
const themeColors={rose:"#f3ebe7",apricot:"#f4ead9",sage:"#eaf0e5",lavender:"#eeeaf2",ocean:"#e7eeed",berry:"#efe5e9",cocoa:"#eee8df",peony:"#f3e8e9"};
function setTheme(theme){
  const color=themeColors[theme];
  if(!color)throw Error(`未知主题：${theme}`);
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",color);
}
function applyProjectConfig(){
  document.title=`${projectConfig.title} - ${projectConfig.year}`;
  $("#brandName").textContent=projectConfig.title;
  $("#homeEyebrow").textContent=`STRUCTURED MEMORY / ${projectConfig.year}`;
  $("#homeTitle").innerHTML=`${esc(projectConfig.homeTitlePrefix)}<br><em>${esc(projectConfig.year)}</em>`;
  setTheme(projectConfig.theme);
}
function bindThemePicker(){
  const select=$("#themeSelect");
  if(!select)return;
  select.value=projectConfig.theme;
  select.addEventListener("change",()=>setTheme(select.value));
}
function collect(){
  records=[];
  keys.forEach(k=>(Array.isArray(report[k])?report[k]:[]).forEach((r,i)=>records.push({...r,_category:k,_uid:r.id||`${k}-${i}`})));
}
function renderHome(){
  const s=report.statistics||{},total=Number(s.total||0),recordsCount=Number(s.extractionTotal||records.length||0);
  $("#statMessages").textContent=total?num(total):"0";
  $("#statRecords").textContent=recordsCount?num(recordsCount):"0";
  if(s.startTime&&s.endTime)$("#dateRange").textContent=`${fmtTime(s.startTime)} — ${fmtTime(s.endTime)}`
  else $("#dateRange").textContent="覆盖日期：未知";
}
function renderTimeline(){
  const items=(report.timeline||[])
    .filter(x=>{
      if(!x)return false;
      const title=String(x.title||"");
      const month=title.match(/^(\d{4})-(\d{2})\s*月度纪事$/);
      if(!month)return false;
      const year=Number(month[1]),monthNumber=Number(month[2]);
      return year>=2000&&year<=2100&&monthNumber>=1&&monthNumber<=12&&Number.isFinite(x.time)&&Number(x.time)>1000000000;
    })
    .sort((a,b)=>String(a.title).localeCompare(String(b.title),"zh"));
  let html;
  if(timelineExpanded||items.length<=4){
    html=items.map(timelineCard).join("");
  }else{
    const headCount=Math.min(2,items.length);
    const tailStart=Math.max(headCount,items.length-2);
    const head=items.slice(0,headCount);
    const tail=items.slice(tailStart);
    const middleCount=Math.max(0,items.length-head.length-tail.length);
    html=`${head.map(timelineCard).join("")}<button type="button" class="timeline-fold" data-timeline-fold aria-label="展开中间月份"><span></span><strong>展开中间 ${middleCount} 个月份</strong><span></span></button>${tail.map(timelineCard).join("")}`;
  }
  $("#timelineList").classList.toggle("expanded",timelineExpanded);
  set("#timelineList",(html||'<p class="footnote">暂无有效时光轴数据。</p>'));
  updateFloatingControls();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    $$("#timelineList .timeline-item").forEach(item=>{
      const summary=item.querySelector(".timeline-summary"),button=item.querySelector(".timeline-expand");
      if(!summary||!button)return;
      const wasExpanded=summary.classList.contains("expanded");
      summary.classList.add("expanded");
      const fullHeight=summary.scrollHeight;
      summary.classList.toggle("expanded",wasExpanded);
      const clampedHeight=summary.clientHeight;
      if(fullHeight>clampedHeight+2)button.style.display="inline-block";
    });
  }));
}
function timelineCard(x){
  const summary=clean(x.summary,"暂无摘要");
  return `<article class="timeline-item"><strong>${esc(clean(x.title,"未命名事项"))}</strong><p class="timeline-summary">${esc(summary)}</p><button type="button" class="timeline-expand" aria-expanded="false">展开全文</button></article>`;
}
function renderInsights(){
  const foldedCards=(items,expanded,type)=>{
    if(items.length<=4)return items.join("");
    const head=items.slice(0,2),middle=items.slice(2,-2),tail=items.slice(-2);
    const middleContent=expanded
      ? middle.join("")
      : `<div class="insight-fold-placeholder" aria-label="中间 ${middle.length} 项已折叠"><span>···</span><small>中间 ${middle.length} 项已折叠</small></div>`;
    return head.join("")+middleContent+tail.join("");
  };
  const natureOrder={positive:0,neutral:1,negative:2};
  const important=(Array.isArray(insights.importantOccurrences)?insights.importantOccurrences:[])
    .map((item,index)=>({item,index}))
    .sort((a,b)=>(natureOrder[a.item.nature]??3)-(natureOrder[b.item.nature]??3)||a.index-b.index)
    .map(({item:x})=>{
      const natureKey=["positive","neutral","negative"].includes(x.nature)?x.nature:"unknown";
      return `<article class="important-card ${natureKey}"><div class="important-card-meta">${x.date?`<time>${esc(x.date)}</time>`:""}</div><h4>${esc(clean(x.title,"未命名事项"))}</h4><p>${esc(clean(x.summary,"暂无摘要"))}</p></article>`;
    });
  set("#importantList",important.length?foldedCards(important,importantExpanded,"important"):'<p class="insight-empty">暂无重要事项记录。</p>');
  const frequency=Array.isArray(insights.frequencySummary)?insights.frequencySummary:[];
  if(frequency.length){
    const frequencyCards=[...frequency].sort((a,b)=>Number(b.count||0)-Number(a.count||0)).map(x=>{
      const natureKey=["positive","neutral","negative"].includes(x.nature)?x.nature:"unknown";
      return `<article class="frequency-card ${natureKey}"><div class="frequency-count"><strong>${num(x.count)}</strong><span>${esc(clean(x.unit,"次"))}</span></div><div class="frequency-copy"><div class="frequency-card-meta">${x.latestDate?`<time>最近 ${esc(x.latestDate)}</time>`:""}</div><h4>${esc(clean(x.title||x.category,"未命名主题"))}</h4><p>${esc(clean(x.summary,"暂无摘要"))}</p></div></article>`;
    });
    set("#frequencyList",foldedCards(frequencyCards,frequencyExpanded,"frequency"));
  }else set("#frequencyList",'<p class="insight-empty">暂无我们常聊到数据，未依据其他字段推算频次。</p>');
  updateFloatingControls();
}
function renderFilters(){
  set("#categoryFilters",`<button type="button" data-category="全部" class="active">全部</button>`+keys.filter(k=>(report[k]||[]).length).map(k=>`<button type="button" data-category="${k}">${labels[k]}<small class="filter-count">${(report[k]||[]).length}</small></button>`).join(""));
  const values=[...new Set(records.map(r=>r.importance).filter(v=>v!==undefined&&v!==null&&v!==""))].sort((a,b)=>String(a).localeCompare(String(b),"zh"));
  set("#importanceFilters",`<button type="button" data-importance="全部" class="active">全部</button>`+values.map(v=>`<button type="button" data-importance="${esc(v)}">${esc(v)}</button>`).join(""));
}
function filtered(){
  const q=$("#memorySearch").value.trim().toLowerCase();
  return records.filter(r=>{
    const cat=category==="全部"||r._category===category;
    const imp=!importances.size||importances.has(String(r.importance));
    const hay=[r.title,r.summary,(r.persons||[]).join(" ")].filter(Boolean).join(" ").toLowerCase();
    return cat&&imp&&(!q||hay.includes(q));
  });
}
function renderMemories(){
  pageSize=Number($("#pageSize").value||12);
  const list=filtered(),pages=Math.max(1,Math.ceil(list.length/pageSize));page=Math.min(page,pages);
  $("#memoryCount").textContent=`${num(list.length)} 条记录`;
  $("#emptyState").hidden=!!list.length;$("#memoryList").hidden=!list.length;
  set("#memoryList",list.slice((page-1)*pageSize,page*pageSize).map(r=>{
    const date=r.occurredAt??r.occurredTime??r.plannedTime??r.discussionTime??r.time;
    return `<article class="memory-card" data-id="${esc(r._uid)}"><button type="button" aria-expanded="false"><span class="meta"><span>${labels[r._category]}</span><span>重要 ${esc(r.importance??"未知")}</span></span><h3>${esc(clean(r.title,"未命名事项"))}</h3><p>${esc(clean(r.summary,"暂无摘要"))}</p><p class="memory-detail"><span>${esc((r.persons||[]).map(person=>clean(person)).join("、")||"未知")}</span><span class="memory-date">${esc(fmtTime(date))}</span></p></button></article>`;
  }).join(""));
  $("#pageStatus").textContent=`${page} / ${pages}`;$("#prevPage").disabled=page<=1;$("#nextPage").disabled=page>=pages;
  $("#pageJumpInput").max=String(pages);$("#pageJumpInput").value=String(page);
}
function renderAnalysis(){
  const renderList=(sel,items)=>set(sel,(Array.isArray(items)&&items.length?items:[]).map(x=>`<article class="analysis-card"><h4>${esc(clean(x.title,"未命名事项"))}</h4><p>${esc(clean(x.summary,"暂无摘要"))}</p></article>`).join("")||'<p class="footnote">暂无该模块数据。</p>');
  renderList("#challenges",[...(analysis.relationshipProblems||[]),...(analysis.uncertainties||[])]);
  renderList("#suggestions",analysis.suggestions);
  renderList("#changes",analysis.personChanges);
  renderList("#resources",analysis.positiveResources);
}
function bind(){
  $("#toggleImportantMiddle").addEventListener("click",()=>{
    if(importantExpanded)alignAtTop($("#importantGroup"));
    importantExpanded=!importantExpanded;
    $("#toggleImportantMiddle").setAttribute("aria-expanded",String(importantExpanded));
    $("#toggleImportantMiddle").textContent=importantExpanded?"折叠":"展开";
    renderInsights();
  });
  $("#toggleFrequencyMiddle").addEventListener("click",()=>{
    if(frequencyExpanded)alignAtTop($("#frequencyGroup"));
    frequencyExpanded=!frequencyExpanded;
    $("#toggleFrequencyMiddle").setAttribute("aria-expanded",String(frequencyExpanded));
    $("#toggleFrequencyMiddle").textContent=frequencyExpanded?"折叠":"展开";
    renderInsights();
  });
  const toggleTimeline=()=>{if(timelineExpanded)alignAtTop($("#timeline"));timelineExpanded=!timelineExpanded;$("#timelineList").classList.toggle("expanded",timelineExpanded);$("#toggleTimeline").textContent=timelineExpanded?"收起时光轴":"展开完整时光轴";renderTimeline();updateFloatingControls()};
  $("#toggleTimeline").addEventListener("click",toggleTimeline);
  $("#floatingCollapseTimeline").addEventListener("click",()=>{
    if(timelineExpanded)toggleTimeline();
  });
  $("#timelineList").addEventListener("click",e=>{
    if(e.target.closest("[data-timeline-fold]")){
      timelineExpanded=true;
      $("#timelineList").classList.add("expanded");
      $("#toggleTimeline").textContent="收起时光轴";
      renderTimeline();
      updateFloatingControls();
      return;
    }
    const expand=e.target.closest(".timeline-expand");
    if(!expand)return;
    const item=expand.closest(".timeline-item"),summary=item.querySelector(".timeline-summary");
    const willExpand=!summary.classList.contains("expanded");
    if(!willExpand)alignAtTop(item);
    const expanded=summary.classList.toggle("expanded");
    expand.setAttribute("aria-expanded",String(expanded));
    expand.textContent=expanded?"收起全文":"展开全文";
  });
  $("#categoryFilters").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;category=b.dataset.category;$$("#categoryFilters button").forEach(x=>x.classList.remove("active"));b.classList.add("active");page=1;renderMemories()});
  $("#importanceFilters").addEventListener("click",e=>{const b=e.target.closest("[data-importance]");if(!b)return;if(b.dataset.importance==="全部"){importances.clear();$$('#importanceFilters [data-importance]:not([data-importance="全部"])').forEach(x=>x.classList.remove("active"));b.classList.add("active")}else{b.classList.toggle("active");importances.has(b.dataset.importance)?importances.delete(b.dataset.importance):importances.add(b.dataset.importance);$('#importanceFilters [data-importance="全部"]').classList.toggle("active",!importances.size)}page=1;renderMemories()});
  $("#memorySearch").addEventListener("input",()=>{page=1;renderMemories()});$("#pageSize").addEventListener("change",()=>{page=1;renderMemories()});
  $("#prevPage").addEventListener("click",()=>{if(page>1){page--;renderMemories()}});$("#nextPage").addEventListener("click",()=>{const p=Math.max(1,Math.ceil(filtered().length/pageSize));if(page<p){page++;renderMemories();alignAtTop($("#memoryList .memory-card"),"instant")}});
  const jumpToPage=()=>{
    const requested=$("#pageJumpInput").valueAsNumber;
    if(!Number.isFinite(requested)){toast("请输入要跳转的页码");return}
    const pageCount=Math.max(1,Math.ceil(filtered().length/pageSize));
    page=Math.min(pageCount,Math.max(1,Math.trunc(requested)));
    renderMemories();
  };
  $("#pageJumpButton").addEventListener("click",jumpToPage);
  $("#pageJumpInput").addEventListener("keydown",e=>{if(e.key==="Enter")jumpToPage()});
  $("#memoryList").addEventListener("click",e=>{const b=e.target.closest(".memory-card button");if(!b)return;const card=b.closest(".memory-card"),expanded=!card.classList.contains("expanded");card.classList.toggle("expanded",expanded);b.setAttribute("aria-expanded",String(expanded))});
  $("#menuToggle").addEventListener("click",()=>{const n=$("#nav"),open=!n.classList.contains("open");n.classList.toggle("open",open);$("#menuToggle").setAttribute("aria-expanded",String(open))});$$(".topbar nav a").forEach(a=>a.addEventListener("click",()=>{$("#nav").classList.remove("open");$("#menuToggle").setAttribute("aria-expanded","false")}));
  $("#retryLoad").addEventListener("click",()=>location.reload());
  let lastY=scrollY,controlsFrame=0;addEventListener("scroll",()=>{const y=scrollY,d=y-lastY;$("#topbar").classList.toggle("hidden-top",d>8&&y>100);lastY=y;if(!controlsFrame)controlsFrame=requestAnimationFrame(()=>{controlsFrame=0;updateFloatingControls()})},{passive:true});
  updateFloatingControls();
}
async function load(){
  $("#pageLoader").hidden=false;$("#errorState").hidden=true;$("#app").hidden=true;
  try{
    applyProjectConfig();
    bindThemePicker();
    const [r,i,a]=await Promise.all([
      fetch(projectConfig.dataFiles.report).then(x=>{if(!x.ok)throw Error(`${projectConfig.dataFiles.report} 请求失败`);return x.json()}),
      fetch(projectConfig.dataFiles.insights).then(x=>{if(!x.ok)throw Error(`${projectConfig.dataFiles.insights} 请求失败`);return x.json()}),
      fetch(projectConfig.dataFiles.analysis).then(x=>{if(!x.ok)throw Error(`${projectConfig.dataFiles.analysis} 请求失败`);return x.json()})
    ]);
    report=r||{};insights=i||{};analysis=a||{};collect();renderHome();renderTimeline();renderInsights();renderFilters();renderMemories();renderAnalysis();bind();
    $("#pageLoader").hidden=true;$("#app").hidden=false;
  }catch(e){$("#pageLoader").hidden=true;$("#app").hidden=true;$("#errorState").hidden=false;$("#errorMessage").textContent=`${e.message}（请通过本地静态服务器运行，并确认 config.js 中配置的数据文件路径可访问。）`;}
}
load();
