const STORAGE_KEY = "jliue-lab-inventory";
const MS_PER_DAY = 86400000;

const seedItems = [
  item("pfhxs", "全氟己基磺酸", "PFHxS", "试剂", "355-46-4", "mg", 8, 10, "2026-07-18", "-20℃", "PFAS标准品"),
  item("dicofol", "三氯杀螨醇", "DTMC", "试剂", "115-32-2", "mg", 5, 6, "2026-06-28", "危化品柜", "农药标准品"),
  item("dmem", "DMEM高糖培养基", "DMEM", "试剂", "-", "mL", 1800, 1000, "2026-08-22", "4℃", "细胞培养"),
  item("pfdmem", "无酚红DMEM高糖培养基", "PF-DMEM", "试剂", "-", "mL", 600, 800, "2026-07-06", "4℃", "暴露实验"),
  item("dmso", "二甲基亚砜", "DMSO", "试剂", "67-68-5", "mL", 120, 80, "2027-04-01", "危化品柜", "溶剂"),
  item("trizol", "Trizol reagent", "Trizol", "试剂", "-", "mL", 35, 50, "2026-11-11", "4℃", "RNA提取"),
  item("sybr", "Hieff qPCR SYBR Green Master Mix", "SYBR Mix", "试剂", "-", "反应", 480, 300, "2026-12-15", "-20℃", "qPCR反应"),
  item("rtmix", "Hifair III cDNA Synthesis SuperMix", "RT Mix", "试剂", "-", "反应", 95, 120, "2026-07-25", "-20℃", "反转录"),
  item("mts", "CellTiter 96 AQueous试剂盒", "MTS", "试剂", "-", "孔", 210, 120, "2026-10-09", "-20℃", "MTS检测"),
  item("plate96", "96孔细胞培养板", "96-well plate", "耗材", "-", "块", 38, 40, "2028-01-01", "耗材柜", "细胞培养"),
  item("tube", "1.5mL无RNase离心管", "RNase-free tube", "耗材", "-", "支", 240, 400, "2028-01-01", "耗材柜", "RNA实验"),
  item("qpcrplate", "qPCR 96孔反应板", "qPCR plate", "耗材", "-", "块", 14, 20, "2028-01-01", "耗材柜", "qPCR耗材"),
];

const samples = {
  mts: "GT1-7细胞MTS实验：96孔板接种，每孔100 μL完全培养基；暴露时每孔100 μL无酚红DMEM，DMSO终浓度0.1%；每孔20 μL MTS。完全培养基配比DMEM:FBS:Pen-Strep=89:10:1。",
  qpcr: "qPCR实验：每样本1 mL无酚红DMEM暴露液，DMSO终浓度0.1%。每样本1 mL Trizol，200 μL三氯甲烷，异丙醇:水相=1:1，75%乙醇1 mL/样本，DEPC水30 μL/样本。反转录1次/样本，SYBR Mix 10 μL/反应。",
};

let state = loadState();
let plan = [];
const $ = (id) => document.querySelector(id);
const ids = {
  total: $("#metricTotal"), low: $("#metricLow"), expiry: $("#metricExpiry"), protocolText: $("#protocolText"), parseStatus: $("#parseStatus"),
  sampleCount: $("#sampleCount"), repeatCount: $("#repeatCount"), techRepeatCount: $("#techRepeatCount"), lossFactor: $("#lossFactor"),
  demandBody: $("#demandBody"), demandSummary: $("#demandSummary"), materialInput: $("#materialInput"), materialOptions: $("#materialOptions"),
  materialType: $("#materialType"), inboundQty: $("#inboundQty"), unitInput: $("#unitInput"), inboundExpiry: $("#inboundExpiry"), autoLocation: $("#autoLocation"), inboundNote: $("#inboundNote"),
  searchInput: $("#searchInput"), inventoryBody: $("#inventoryBody"), ledgerList: $("#ledgerList"), manualDialog: $("#manualDialog"),
};

function item(id, name, alias, category, cas, unit, stock, min, expiry, location, note = "") {
  return { id, name, alias, category, cas, unit, stock, min, expiry, location, note, synonyms: [name, alias], batches: [{ quantity: stock, expiry, location, batch: `AUTO-${alias}` }] };
}
function loadState() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || cloneSeed(); } catch { return cloneSeed(); } }
function cloneSeed() { return { items: seedItems.map(x => ({ ...x, batches: x.batches.map(b => ({ ...b })) })), ledger: [] }; }
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function today() { return new Date().toISOString().slice(0, 10); }
function nextYear() { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return d.toISOString().slice(0, 10); }
function fmt(v) { const n = Number(v); return Number.isFinite(n) ? (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, "")) : "0"; }
function esc(v) { return String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;"); }
function daysToExpiry(date) { const d = new Date(`${date}T00:00:00`); const t = new Date(); t.setHours(0,0,0,0); return Math.ceil((d - t) / MS_PER_DAY); }
function statusFor(x) { if (x.stock <= 0) return ["已耗尽", "danger"]; if (daysToExpiry(x.expiry) <= 60) return ["临期", "danger"]; if (x.stock < x.min) return ["低库存", "warn"]; return ["正常", "ok"]; }
function getItem(id) { return state.items.find(x => x.id === id); }
function normalizeUnit(unit, category = "试剂") { const map = { ul:"μL", "μl":"μL", 微升:"μL", ml:"mL", 毫升:"mL", l:"L", mg:"mg", 毫克:"mg", ug:"μg", "μg":"μg", 微克:"μg", g:"g", 克:"g", 次:"次", 孔:"孔", 反应:"反应", 块:"块", 板:"块", 支:"支", 管:"支", 个:"个", 盒:"盒", 瓶:"瓶", 包:"包" }; const k = String(unit || "").trim().replace(/\s+/g, "").toLowerCase(); return map[k] || unit || (category === "耗材" ? "个" : "mL"); }
function autoLocation(name, category) { const t = name.toLowerCase(); if (category === "耗材") return "耗材柜"; if (/三氯|乙醇|异丙醇|dmso|危化/i.test(t)) return "危化品柜"; if (/sybr|cdna|mts|pf|bdp|bpa|血清|fbs|标准品/i.test(t)) return "-20℃"; if (/dmem|trizol|depc|rna|胰酶|trypsin/i.test(t)) return "4℃"; return "常温实验台"; }
function sync(item) { item.stock = item.batches.reduce((s,b)=>s+Number(b.quantity||0),0); const first = [...item.batches].sort((a,b)=>new Date(a.expiry)-new Date(b.expiry))[0]; if (first) { item.expiry = first.expiry; item.location = first.location; } }

function render() { state.items.forEach(sync); renderMetrics(); renderOptions(); updateInboundHints(); renderInventory(); renderLedger(); if (plan.length) renderDemand(); }
function renderMetrics() { ids.total.textContent = state.items.length; ids.low.textContent = state.items.filter(x => x.stock < x.min).length; ids.expiry.textContent = state.items.filter(x => daysToExpiry(x.expiry) <= 60).length; }
function renderOptions() { ids.materialOptions.innerHTML = state.items.map(x => `<option value="${esc(x.name)}（${esc(x.alias)}）"></option><option value="${esc(x.alias)}"></option>`).join(""); }
function renderInventory() {
  const q = ids.searchInput.value.trim().toLowerCase();
  const rows = state.items.filter(x => [x.name,x.alias,x.category,x.location].join(" ").toLowerCase().includes(q)).sort((a,b)=>statusFor(a)[1].localeCompare(statusFor(b)[1]) || daysToExpiry(a.expiry)-daysToExpiry(b.expiry));
  ids.inventoryBody.innerHTML = rows.map(x => { const [label, kind] = statusFor(x); return `<tr data-id="${x.id}">
    <td><input class="inline-input inventory-name" data-f="name" value="${esc(x.name)}"><input class="inline-input compact" data-f="alias" value="${esc(x.alias)}"><small>CAS: <input class="inline-input cas-input" data-f="cas" value="${esc(x.cas)}"></small></td>
    <td><select class="inline-select narrow-select" data-f="category"><option ${x.category==="试剂"?"selected":""}>试剂</option><option ${x.category==="耗材"?"selected":""}>耗材</option></select></td>
    <td><input class="inline-input quantity-input" type="number" data-f="stock" value="${x.stock}"><input class="inline-input unit-input compact" data-f="unit" list="unitOptions" value="${esc(x.unit)}"></td>
    <td><input class="inline-input quantity-input" type="number" data-f="min" value="${x.min}"></td>
    <td><input class="inline-input date-input" type="date" data-f="expiry" value="${x.expiry}"><small>${daysToExpiry(x.expiry)}天</small></td>
    <td><select class="inline-select location-select" data-f="location">${["常温实验台","4℃","-20℃","-30℃","危化品柜","耗材柜"].map(l=>`<option ${x.location===l?"selected":""}>${l}</option>`).join("")}</select></td>
    <td><span class="status-pill ${kind}">${label}</span><input class="inline-input note-input" data-f="note" placeholder="备注" value="${esc(x.note)}"><div class="row-actions"><button class="small-button" data-save>保存</button><button class="danger-button" data-del>删除</button></div></td>
  </tr>`; }).join("");
}
function renderLedger() { ids.ledgerList.innerHTML = state.ledger.slice(0,6).map(x => `<li><span class="ledger-date">${x.date}</span><div><div class="ledger-title">${esc(x.title)}</div><div class="ledger-detail">${esc(x.detail || "")}</div></div><span class="ledger-tag">负责人</span></li>`).join(""); }
function saveRow(btn) { const tr = btn.closest("tr[data-id]"); const x = getItem(tr.dataset.id); tr.querySelectorAll("[data-f]").forEach(c => x[c.dataset.f] = c.value); x.category = x.category.includes("耗材") ? "耗材" : "试剂"; x.unit = normalizeUnit(x.unit, x.category); x.stock = Math.max(0, Number(x.stock)||0); x.min = Math.max(0, Number(x.min)||0); x.batches = [{ batch:"MANUAL", quantity:x.stock, expiry:x.expiry || nextYear(), location:x.location }]; x.synonyms = [x.name, x.alias]; state.ledger.unshift({date: today(), title: `${x.name} 编辑 ${fmt(x.stock)} ${x.unit}`, detail: x.note}); saveState(); render(); }
function deleteRow(btn) { const tr = btn.closest("tr[data-id]"); const x = getItem(tr.dataset.id); if (!confirm(`确定删除“${x.name}”吗？`)) return; state.items = state.items.filter(i => i.id !== x.id); state.ledger.unshift({date: today(), title: `${x.name} 删除`, detail: x.note}); saveState(); render(); }

function findMaterial(v) { const t = v.trim().toLowerCase().replace(/（.*）|\(.*\)/, ""); return state.items.find(x => [x.name,x.alias,...(x.synonyms||[])].some(n => String(n).toLowerCase() === t || String(n).toLowerCase().includes(t))); }
function updateInboundHints() { const x = findMaterial(ids.materialInput.value); if (x) { ids.materialType.value = x.category; ids.unitInput.value = x.unit; } ids.autoLocation.value = autoLocation(ids.materialInput.value || x?.name || "", ids.materialType.value); }
function receive(e) { e.preventDefault(); const name = ids.materialInput.value.trim(); const qty = Number(ids.inboundQty.value); if (!name || !qty) return; let x = findMaterial(name); const cat = ids.materialType.value; const unit = normalizeUnit(ids.unitInput.value || x?.unit, cat); const loc = autoLocation(name, cat); if (!x) { x = item(`custom-${Date.now()}`, name.replace(/（.*?）|\(.*?\)/g,""), name, cat, "-", unit, 0, cat==="耗材"?10:20, ids.inboundExpiry.value || nextYear(), loc, ids.inboundNote.value); state.items.push(x); } x.category = cat; x.unit = unit; x.batches.push({ batch:`IN-${today()}`, quantity:qty, expiry:ids.inboundExpiry.value||nextYear(), location:loc }); sync(x); state.ledger.unshift({date:today(), title:`${x.name} 入库 ${fmt(qty)} ${x.unit}`, detail:ids.inboundNote.value}); saveState(); e.target.reset(); ids.inboundQty.value = "1"; ids.inboundExpiry.value = nextYear(); render(); }

function unitFactor(from, to) { const v={"μL":0.001,mL:1,L:1000}, m={"μg":0.001,mg:1,g:1000}; if (from===to) return 1; if (from in v && to in v) return v[from]/v[to]; if (from in m && to in m) return m[from]/m[to]; return null; }
function parseProtocol(text) { const out=[]; state.items.forEach(x => { const term=[x.name,x.alias,...(x.synonyms||[])].find(n => text.toLowerCase().includes(String(n).toLowerCase())); if (!term) return; const i=text.toLowerCase().indexOf(String(term).toLowerCase()); const ctx=text.slice(Math.max(0,i-60), i+140); const ms=[...ctx.matchAll(/(\d+(?:\.\d+)?)\s*(μL|uL|mL|L|μg|ug|mg|g|次|孔|反应|块|支|盒)/gi)]; let val=1,label=`1 ${x.unit}/单位`,note="未识别明确用量，使用默认估算",multi=/反应|孔/.test(x.unit)?"reaction":"sample"; if (ms.length) { const best=ms.map(m=>({m,d:Math.abs(m.index-ctx.toLowerCase().indexOf(String(term).toLowerCase()))})).sort((a,b)=>a.d-b.d)[0].m; const raw=Number(best[1]), ru=normalizeUnit(best[2]); const factor=unitFactor(ru,x.unit); if (factor) { val=raw*factor; note=""; } else if (["孔","反应","次"].includes(x.unit) && ["μL","mL","L","μg","mg","g"].includes(ru)) { val=1; note=`${fmt(raw)} ${ru}折算为1${x.unit}`; } else { val=raw; note=`单位需人工确认：${ru}→${x.unit}`; } const basis=/孔/.test(ctx)?"孔":/反应/.test(ctx)?"反应":/样本/.test(ctx)?"样本":"单位"; multi=basis==="反应"||basis==="孔"?"reaction":basis==="单位"&&/[块盒]/.test(x.unit)?"batch":"sample"; label=`${fmt(raw)} ${ru}/${basis}`; } out.push({ itemId:x.id, unitAmount:val, unitBasis:label, ratio:(ctx.match(/(\d+(?:\.\d+)?)\s*%/)||[])[0]||"未识别", multiplier:multi, note, context:ctx }); }); return out; }
function buildPlan(e) { e?.preventDefault(); if (!ids.protocolText.value.trim()) { ids.parseStatus.textContent="请先上传或粘贴实验方案"; return; } const samples=Number(ids.sampleCount.value)||1, reps=Number(ids.repeatCount.value)||1, tech=Number(ids.techRepeatCount.value)||1, loss=Number(ids.lossFactor.value)||1; const units=samples*reps; plan=parseProtocol(ids.protocolText.value).map(l => ({...l, quantity:Number((l.unitAmount*(l.multiplier==="reaction"?units*tech:l.multiplier==="batch"?1:units)*loss).toFixed(3))})); ids.parseStatus.textContent = plan.length ? `已解析${plan.length}项物资` : "未匹配到库存物资"; renderDemand(); }
function renderDemand() { if (!plan.length) { ids.demandBody.innerHTML=""; ids.demandSummary.textContent="尚未生成领用清单"; return; } ids.demandBody.innerHTML = plan.map((l,i)=>{ const x=getItem(l.itemId), after=x.stock-l.quantity, shortage=Math.max(0,l.quantity-x.stock); return `<tr data-i="${i}"><td><select class="inline-select" data-p="itemId">${state.items.map(o=>`<option value="${o.id}" ${o.id===x.id?"selected":""}>${esc(o.name)}（${esc(o.alias)}）</option>`).join("")}</select><small>${esc(l.context.slice(0,64))}...</small></td><td><input class="inline-input" data-p="unitBasis" value="${esc(l.unitBasis)}"><input class="inline-input compact" data-p="ratio" value="${esc(l.ratio)}"></td><td><input class="inline-input quantity-input" type="number" data-p="quantity" value="${l.quantity}"><small>${x.unit}</small></td><td>${shortage?"无足量库存":`可领用 ${fmt(l.quantity)} ${x.unit}<small>${x.expiry} / ${x.location}</small>`}</td><td><strong>${shortage?`采购${fmt(shortage)} ${x.unit}`:after<x.min?`补货${fmt(x.min-after)} ${x.unit}`:"无需采购"}</strong><small>扣减后${fmt(Math.max(0,after))} ${x.unit}</small><input class="inline-input note-input" data-p="note" value="${esc(l.note||"")}" placeholder="备注"><button class="danger-button" data-plan-del>删除</button></td></tr>`; }).join(""); ids.demandSummary.textContent="请确认后领用"; }
function editPlan(c, rerender=true) { const tr=c.closest("tr[data-i]"); if (!tr) return; const l=plan[Number(tr.dataset.i)], f=c.dataset.p; if (f==="quantity") l[f]=Math.max(0,Number(c.value)||0); else l[f]=c.value; if (rerender) renderDemand(); }
function applyDemand() { ids.demandBody.querySelectorAll("[data-p]").forEach(c=>editPlan(c,false)); plan.filter(l=>Number(l.quantity)>0).forEach(l => { const x=getItem(l.itemId); let left=l.quantity; x.batches.sort((a,b)=>new Date(a.expiry)-new Date(b.expiry)).forEach(b=>{ const take=Math.min(left,Number(b.quantity)||0); if(take>0){ b.quantity=Number((b.quantity-take).toFixed(3)); left=Number((left-take).toFixed(3)); state.ledger.unshift({date:today(), title:`${x.name} 领用 ${fmt(take)} ${x.unit}`, detail:l.note||l.unitBasis}); }}); x.batches=x.batches.filter(b=>b.quantity>0); sync(x); }); plan=[]; saveState(); render(); renderDemand(); ids.parseStatus.textContent="已确认领用并更新库存"; }

$("#loadMtsButton").onclick=()=>{ids.protocolText.value=samples.mts;buildPlan();};
$("#loadQpcrButton").onclick=()=>{ids.protocolText.value=samples.qpcr;buildPlan();};
$("#protocolFile").onchange=async e=>{const f=e.target.files[0]; if(f){ids.protocolText.value=await f.text(); buildPlan();}};
$("#planForm").onsubmit=buildPlan;
$("#applyDemandButton").onclick=applyDemand;
$("#inboundForm").onsubmit=receive;
$("#resetButton").onclick=()=>{state=cloneSeed();plan=[];saveState();render();ids.parseStatus.textContent="已恢复样例";};
$("#exportButton").onclick=()=>{ const header=["名称","简称","类别","库存","单位","最低线","效期","库位","状态","备注"]; const rows=state.items.map(x=>[x.name,x.alias,x.category,x.stock,x.unit,x.min,x.expiry,x.location,statusFor(x)[0],x.note]); const csv=[header,...rows].map(r=>r.map(c=>`"${String(c).replaceAll('"','""')}"`).join(",")).join("\n"); const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"})); a.download=`Jliue-Lab实验物资台账-${today()}.csv`; a.click(); URL.revokeObjectURL(a.href); };
$("#manualButton").onclick=()=>ids.manualDialog.showModal();
$("#closeManualButton").onclick=()=>ids.manualDialog.close();
ids.inventoryBody.onclick=e=>{ if(e.target.matches("[data-save]")) saveRow(e.target); if(e.target.matches("[data-del]")) deleteRow(e.target); };
ids.demandBody.onchange=e=>{ if(e.target.matches("[data-p]")) editPlan(e.target); };
ids.demandBody.onclick=e=>{ if(e.target.matches("[data-plan-del]")){ plan.splice(Number(e.target.closest("tr").dataset.i),1); renderDemand(); } };
ids.searchInput.oninput=renderInventory;
ids.materialInput.oninput=updateInboundHints;
ids.materialType.onchange=updateInboundHints;
[ids.sampleCount,ids.repeatCount,ids.techRepeatCount,ids.lossFactor].forEach(el=>el.oninput=()=>{if(ids.protocolText.value.trim())buildPlan();});
ids.inboundExpiry.value=nextYear();
render();
