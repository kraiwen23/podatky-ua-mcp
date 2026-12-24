// Податки UA — публічний MCP-сервер (Streamable HTTP, JSON-відповіді, без ключів, тільки читання).
// Збірка: python3 projects/podatky-mcp/build.py → worker.js (вставляє INDICATORS з projects/ua-tax-data/data/indicators.json).
const INDICATORS = [{"year":2025,"status":"law","min_wage":8000,"subsistence_min_able":3028,"esv_rate":0.22,"esv_min_month":1760.0,"esv_min_quarter":5280.0,"esv_max_base":160000,"esv_max_month":35200.0,"pdfo_rate":0.18,"military_levy_rate":0.05,"min_wage_net":6160.0,"fop1_single_tax_max":302.8,"fop2_single_tax_max":1600.0,"fop3_single_tax_rate":0.05,"fop3_single_tax_rate_vat":0.03,"fop12_military_levy":800.0,"fop3_military_levy_rate":0.01,"fop1_limit":1336000,"fop2_limit":6672000,"fop3_limit":9336000},{"year":2026,"status":"law","min_wage":8647,"subsistence_min_able":3328,"esv_rate":0.22,"esv_min_month":1902.34,"esv_min_quarter":5707.02,"esv_max_base":172940,"esv_max_month":38046.8,"pdfo_rate":0.18,"military_levy_rate":0.05,"min_wage_net":6658.19,"fop1_single_tax_max":332.8,"fop2_single_tax_max":1729.4,"fop3_single_tax_rate":0.05,"fop3_single_tax_rate_vat":0.03,"fop12_military_levy":864.7,"fop3_military_levy_rate":0.01,"fop1_limit":1444049,"fop2_limit":7211598,"fop3_limit":10091049},{"year":2027,"status":"law","min_wage":9546,"subsistence_min_able":3691,"esv_rate":0.22,"esv_min_month":2100.12,"esv_min_quarter":6300.36,"esv_max_base":190920,"esv_max_month":42002.4,"pdfo_rate":0.18,"military_levy_rate":0.05,"min_wage_net":7350.42,"fop1_single_tax_max":369.1,"fop2_single_tax_max":1909.2,"fop3_single_tax_rate":0.05,"fop3_single_tax_rate_vat":0.03,"fop12_military_levy":954.6,"fop3_military_levy_rate":0.01,"fop1_limit":1594182,"fop2_limit":7961364,"fop3_limit":11140182}];
const SITE = "https://podatkyua.com";
const REPO = "https://github.com/kraiwen23/podatky-ua-mcp";
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const BY_YEAR = Object.fromEntries(INDICATORS.map(r => [r.year, r]));
const YEARS = INDICATORS.map(r => r.year);

function kyivYear() {
  return +new Intl.DateTimeFormat("en", { timeZone: "Europe/Kyiv", year: "numeric" }).format(new Date());
}
function pickYear(y) {
  const year = y == null ? Math.min(Math.max(kyivYear(), YEARS[0]), YEARS[YEARS.length - 1]) : Number(y);
  const r = BY_YEAR[year];
  if (!r) throw new Error(`No data for year ${y}. Available: ${YEARS.join(", ")}`);
  return r;
}
const r2 = x => Math.round(x * 100) / 100;
const uah = x => r2(x).toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/ /g, " ") + " UAH";
const NOTE_Y = { 2027: "2027 minimum wage and subsistence minimum: Law of Ukraine No. 5119-IX \"On the State Budget of Ukraine for 2027\" (adopted 10.12.2026, signed in December 2026)." };
const note = y => [NOTE_Y[y], "Rates from the Tax Code of Ukraine, the ESV law and the State Budget law. Informational only, not tax advice."].filter(Boolean).join(" ");

const TOOLS = [
  {
    name: "ukraine_tax_indicators",
    title: "Ukraine tax indicators for a year",
    description: "Official Ukrainian tax indicators for 2025–2027: minimum wage, subsistence minimum, ESV (social contribution) min/max, PDFO 18%, military levy 5%, single tax of FOP (sole proprietor) groups 1–3 and their annual income limits. Use for questions like 'мінімальна зарплата 2027', 'мінімальний ЄСВ для ФОП', 'ліміт доходу ФОП 2 групи'.",
    inputSchema: { type: "object", properties: { year: { type: "integer", enum: YEARS, description: "Tax year; default — current year in Kyiv" } } },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "fop_monthly_taxes",
    title: "Monthly taxes of a Ukrainian FOP (sole proprietor)",
    description: "Monthly taxes of a Ukrainian FOP on the simplified system: single tax (єдиний податок), military levy (військовий збір) and ESV for group 1, 2 or 3 (3: 5% or 3% + VAT), with the annual income limit check. Use for 'скільки платить ФОП 2 групи у 2027', 'податки ФОП 3 групи з доходу 50 000 грн'.",
    inputSchema: {
      type: "object",
      required: ["group"],
      properties: {
        group: { type: "integer", enum: [1, 2, 3], description: "FOP single-tax group" },
        monthly_income: { type: "number", minimum: 0, description: "Monthly income, UAH (matters for group 3 and the limit check)" },
        year: { type: "integer", enum: YEARS, description: "Tax year; default — current year in Kyiv" },
        vat: { type: "boolean", description: "Group 3 only: 3% rate with VAT instead of 5%" },
        pays_esv: { type: "boolean", description: "false if exempt from ESV (age pensioners, persons with disability); default true" }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "ukraine_salary_net_gross",
    title: "Ukrainian salary: gross ↔ net",
    description: "Converts a Ukrainian monthly salary gross → net (minus PDFO 18% and military levy 5%) or net → gross, plus employer ESV 22% and total employer cost. Use for 'зарплата на руки з 30 000 грн', 'яку зарплату вказати, щоб отримати 25 000 на руки'.",
    inputSchema: {
      type: "object",
      required: ["amount"],
      properties: {
        amount: { type: "number", minimum: 0, description: "Monthly amount, UAH" },
        direction: { type: "string", enum: ["gross_to_net", "net_to_gross"], description: "default gross_to_net" },
        year: { type: "integer", enum: YEARS, description: "Tax year; default — current year in Kyiv" }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
  ,{
    name: "ukraine_teacher_salary",
    title: "Ukrainian teacher salary (Resolution 1078)",
    description: "Salary of a Ukrainian teacher or other pedagogical worker under Cabinet Resolution No. 1078: base value × position coefficient " +
      "(teacher specialist 0.48, 2nd category 0.49, 1st category 0.51, highest 0.52 — same for kindergarten teachers, psychologists, speech therapists), " +
      "plus seniority, prestige and other supplements, minus PDFO 18% and military levy 5%. Base value: 28 885 UAH since 1 Sep 2026; 31 500 UAH from 1 Jan 2027 " +
      "is a draft resolution published by the Ministry of Education (Dec 2026). Use for 'зарплата вчителя 2027', 'оклад вихователя вищої категорії'.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", enum: ["specialist", "second", "first", "highest"], description: "Qualification category; default specialist. Ignored if coefficient is set" },
        coefficient: { type: "number", minimum: 0.3, maximum: 1.2, description: "Position coefficient from the Resolution 1078 scheme (e.g. 0.69 associate professor, 0.66 school director); overrides category" },
        base: { type: "string", enum: ["2026", "2027_draft"], description: "Base value: '2026' = 28 885 UAH (in force), '2027_draft' = 31 500 UAH (draft from 1 Jan 2027); default 2026" },
        workload_hours: { type: "number", minimum: 0, maximum: 40, description: "School teachers: teaching hours per week, a full rate is 18; default 18" },
        seniority_pct: { type: "integer", enum: [0, 10, 20, 30], description: "Seniority supplement: 10% over 3 years, 20% over 10, 30% over 20; default 0" },
        prestige_pct: { type: "number", minimum: 0, maximum: 30, description: "Prestige supplement, %: at least 20 in general secondary schools; default 20" },
        other_pct: { type: "number", minimum: 0, maximum: 100, description: "Other supplements, % of salary (titles, class management); default 0" }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
];

function indicators(a) {
  const r = pickYear(a.year);
  const data = { ...r, source: `${SITE}/${r.year === 2027 ? "2027/" : ""}` };
  const text = [
    `Ukraine tax indicators ${r.year}:`,
    `- Minimum wage (МЗП): ${uah(r.min_wage)} per month; net after PDFO and military levy ${uah(r.min_wage_net)}`,
    `- Subsistence minimum for able-bodied (ПМ): ${uah(r.subsistence_min_able)}`,
    `- ESV 22%: minimum ${uah(r.esv_min_month)}/month (${uah(r.esv_min_quarter)}/quarter), maximum base ${uah(r.esv_max_base)} → ${uah(r.esv_max_month)}`,
    `- PDFO ${r.pdfo_rate * 100}%, military levy on salary ${r.military_levy_rate * 100}%`,
    `- FOP group 1: single tax up to ${uah(r.fop1_single_tax_max)}/month, military levy ${uah(r.fop12_military_levy)}/month, income limit ${uah(r.fop1_limit)}/year`,
    `- FOP group 2: single tax up to ${uah(r.fop2_single_tax_max)}/month, military levy ${uah(r.fop12_military_levy)}/month, income limit ${uah(r.fop2_limit)}/year`,
    `- FOP group 3: single tax ${r.fop3_single_tax_rate * 100}% (or ${r.fop3_single_tax_rate_vat * 100}% + VAT), military levy ${r.fop3_military_levy_rate * 100}% of income, income limit ${uah(r.fop3_limit)}/year`,
    note(r.year),
    `Calculator and sources (Ukrainian): ${data.source}`
  ].join("\n");
  return { text, data };
}

function fop(a) {
  const r = pickYear(a.year);
  const g = Number(a.group), inc = Math.max(0, Number(a.monthly_income) || 0);
  if (![1, 2, 3].includes(g)) throw new Error("group must be 1, 2 or 3");
  let single, levy;
  if (g === 3) { single = inc * (a.vat ? r.fop3_single_tax_rate_vat : r.fop3_single_tax_rate); levy = inc * r.fop3_military_levy_rate; }
  else { single = g === 1 ? r.fop1_single_tax_max : r.fop2_single_tax_max; levy = r.fop12_military_levy; }
  const esv = a.pays_esv === false ? 0 : r.esv_min_month;
  const total = single + levy + esv, limit = r[`fop${g}_limit`];
  const data = {
    year: r.year, group: g, monthly_income: inc, single_tax: r2(single), military_levy: r2(levy), esv: r2(esv),
    total_month: r2(total), total_year: r2(total * 12), net_month: g === 3 || inc ? r2(inc - total) : null,
    effective_rate_pct: inc ? r2(total / inc * 100) : null, income_limit_year: limit, over_limit: inc * 12 > limit,
    source: `${SITE}/fop/${g}-hrupa/`
  };
  const lines = [
    `FOP group ${g}, ${r.year}${g === 3 ? `, income ${uah(inc)}/month${a.vat ? ", 3% + VAT" : ", 5%"}` : ""}:`,
    `- Single tax: ${uah(single)}${g < 3 ? " (maximum rate; local councils may set lower)" : ""}`,
    `- Military levy: ${uah(levy)}`,
    `- ESV: ${uah(esv)}${esv ? " (minimum, 22% of minimum wage)" : " (exempt)"}`,
    `= Total ${uah(total)}/month, ${uah(total * 12)}/year`
  ];
  if (inc) lines.push(`Effective rate ${data.effective_rate_pct}% of income; left after taxes ${uah(inc - total)}/month`);
  lines.push(data.over_limit ? `WARNING: annual income ${uah(inc * 12)} exceeds the group ${g} limit ${uah(limit)} — the FOP must switch group.` : `Annual income limit for group ${g}: ${uah(limit)}.`);
  if (g < 3) lines.push("Group 1–2 pay single tax and military levy monthly in advance (by the 20th); ESV — quarterly by the 20th of the next month.");
  else lines.push("Group 3 pays single tax and military levy quarterly within 50 days after the quarter; ESV — by the 20th after the quarter.");
  lines.push(note(r.year), `Calculator (Ukrainian): ${data.source}`);
  return { text: lines.join("\n"), data };
}

function salary(a) {
  const r = pickYear(a.year);
  const amt = Math.max(0, Number(a.amount) || 0), k = r.pdfo_rate + r.military_levy_rate;
  const toGross = a.direction === "net_to_gross";
  const gross = toGross ? amt / (1 - k) : amt;
  const pdfo = gross * r.pdfo_rate, levy = gross * r.military_levy_rate;
  const esv = Math.min(Math.max(gross, r.min_wage), r.esv_max_base) * r.esv_rate;
  const data = {
    year: r.year, gross: r2(gross), pdfo: r2(pdfo), military_levy: r2(levy), net: r2(gross - pdfo - levy),
    employer_esv: r2(esv), employer_cost: r2(gross + esv), below_min_wage: gross < r.min_wage,
    source: `${SITE}/${toGross ? "na-ruky" : "zarplata"}/`
  };
  const lines = [
    `Salary ${r.year}, ${toGross ? `net ${uah(amt)} → gross` : `gross ${uah(amt)} → net`}:`,
    `- Gross (in the contract): ${uah(gross)}`,
    `- PDFO 18%: ${uah(pdfo)}; military levy 5%: ${uah(levy)}`,
    `- Net (на руки): ${uah(gross - pdfo - levy)}`,
    `- Employer pays on top: ESV 22% ${uah(esv)} → total cost ${uah(gross + esv)}`
  ];
  if (data.below_min_wage) lines.push(`Note: below the ${r.year} minimum wage ${uah(r.min_wage)} for a full-time month; ESV is still charged on the minimum wage.`);
  lines.push(note(r.year), `Calculator (Ukrainian): ${data.source}`);
  return { text: lines.join("\n"), data };
}

const PED_CAT = { specialist: 0.48, second: 0.49, first: 0.51, highest: 0.52 };
function teacher(a) {
  const draft = a.base === "2027_draft", B = draft ? 31500 : 28885;
  const k = Number(a.coefficient) > 0 ? Number(a.coefficient) : (PED_CAT[a.category] || 0.48);
  const okl = Math.floor(B * k + 0.5);
  const h = a.workload_hours === undefined ? 18 : Math.max(0, Number(a.workload_hours) || 0);
  const base = okl * h / 18, s = Number(a.seniority_pct) || 0;
  const p = a.prestige_pct === undefined ? 20 : Math.max(0, Number(a.prestige_pct) || 0), o = Math.max(0, Number(a.other_pct) || 0);
  const gross = base * (1 + (s + p + o) / 100), pdfo = gross * 0.18, levy = gross * 0.05;
  const data = {
    base_value: B, base_status: draft ? "draft resolution (from 1 Jan 2027)" : "Resolution 1078, in force since 1 Sep 2026",
    coefficient: k, salary_rate: okl, for_workload: r2(base), gross: r2(gross), pdfo: r2(pdfo), military_levy: r2(levy), net: r2(gross - pdfo - levy),
    source: `${SITE}/zarplata-vchytelia/`
  };
  const lines = [
    `Pedagogical salary (${draft ? "31 500 UAH base — DRAFT from 1 Jan 2027" : "28 885 UAH base, Resolution 1078"}):`,
    `- Salary rate: ${B} × ${k} = ${uah(okl)}${h !== 18 ? `; for ${h} h/week of 18: ${uah(base)}` : ""}`,
    `- Supplements: seniority ${s}%, prestige ${p}%, other ${o}% → gross ${uah(gross)}`,
    `- PDFO 18%: ${uah(pdfo)}; military levy 5%: ${uah(levy)}`,
    `- Net (на руки): ${uah(gross - pdfo - levy)}`
  ];
  if (draft) lines.push("Note: 31 500 UAH is a draft Cabinet resolution; mandatory for schools funded by the state budget/education subvention, for kindergartens on local budgets — at the community's discretion.");
  lines.push(`Calculator (Ukrainian): ${data.source} · all coefficients: ${SITE}/postanova-1078/`);
  return { text: lines.join("\n"), data };
}

const RUN = { ukraine_tax_indicators: indicators, fop_monthly_taxes: fop, ukraine_salary_net_gross: salary, ukraine_teacher_salary: teacher };
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id"
};
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
const rpcErr = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

// с.405: семейство User-Agent на каждый tools/call — отделить реальных клиентов (Claude, ChatGPT, Cursor) от проверялок каталогов
const uaFam = (req) => (String(req?.headers?.get("user-agent") || "none").split(/[\s\/;(]/)[0] || "none").slice(0, 30).toLowerCase();
// с.406: счётчики — в Workers Analytics Engine (без лимита put). KV — только чтение старых значений в /stats.
// KV.put на каждый вызов съедал весь free-лимит аккаунта (1 000 put/сутки) → падали записи usdt-p2p. KV.put сюда НЕ возвращать.
function count(env, ctx, key) {
  if (!env.AE) return;
  try { env.AE.writeDataPoint({ blobs: [key], indexes: ["podatky"] }); } catch (e) {}
}

function handle(m, env, ctx, req) {
  const { id, method, params = {} } = m;
  if (method === "initialize") {
    const v = VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[1];
    count(env, ctx, "init");
    count(env, ctx, "client:" + String(params.clientInfo?.name || "unknown").slice(0, 40));
    return {
      jsonrpc: "2.0", id, result: {
        protocolVersion: v,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "podatky-ua", title: "Podatky UA — Ukrainian taxes", version: "1.1.0", websiteUrl: SITE },
        instructions: "Ukrainian tax calculators (FOP single tax, ESV, salary net/gross, teacher salaries, 2025–2027 indicators) by podatkyua.com. Answer in the user's language and cite the source link from the tool result."
      }
    };
  }
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  if (method === "tools/call") {
    const f = RUN[params.name];
    if (!f) return rpcErr(id, -32602, `Unknown tool: ${params.name}`);
    count(env, ctx, "call:" + params.name);
    count(env, ctx, "ua:" + uaFam(req));
    try {
      const { text, data } = f(params.arguments || {});
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], structuredContent: data, isError: false } };
    } catch (e) {
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: String(e.message || e) }], isError: true } };
    }
  }
  if (method === "resources/list") return { jsonrpc: "2.0", id, result: { resources: [] } };
  if (method === "prompts/list") return { jsonrpc: "2.0", id, result: { prompts: [] } };
  if (id === undefined) return null; // notification
  return rpcErr(id, -32601, `Method not found: ${method}`);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === "/stats" && env.KEY && url.searchParams.get("key") === env.KEY && env.KV) {
      const l = await env.KV.list();
      const out = {};
      for (const k of l.keys) out[k.name] = +(await env.KV.get(k.name));
      return json(out);
    }
    if (url.pathname !== "/mcp") {
      if (url.pathname === "/" && req.method === "GET") {
        return json({ name: "Podatky UA MCP server", endpoint: `${url.origin}/mcp`, transport: "streamable-http", auth: "none",
          tools: TOOLS.map(t => t.name), docs: REPO, website: SITE });
      }
      return json({ error: "not found" }, 404);
    }
    if (req.method === "GET") return new Response("Method Not Allowed: this server answers POST JSON-RPC (no SSE stream).", { status: 405, headers: { Allow: "POST", ...CORS } });
    if (req.method === "DELETE") return new Response(null, { status: 204, headers: CORS });
    if (req.method !== "POST") return new Response(null, { status: 405, headers: CORS });
    let body;
    try { body = await req.json(); } catch { return json(rpcErr(null, -32700, "Parse error"), 400); }
    const batch = Array.isArray(body);
    const out = (batch ? body : [body]).map(m => handle(m, env, ctx, req)).filter(Boolean);
    if (!out.length) return new Response(null, { status: 202, headers: CORS });
    return json(batch ? out : out[0]);
  }
};
