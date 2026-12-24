# Podatky UA MCP server · Податки UA для ШІ-асистентів

Free public [MCP](https://modelcontextprotocol.io) server with **Ukrainian tax calculators**: FOP (sole proprietor) single tax, military levy and ESV for groups 1–3, salary gross ↔ net, and official tax indicators for 2025–2027. No sign-up, no API key, read-only.

Безкоштовний MCP-сервер **Податки UA**: скільки платить ФОП 1–3 групи (єдиний податок, військовий збір, ЄСВ), зарплата «на руки» і брутто, мінімальна зарплата, прожитковий мінімум, ліміти доходу ФОП на 2025–2027 роки. Без реєстрації та ключів.

**Endpoint:** `https://podatky-mcp.kraiw.workers.dev/mcp` (Streamable HTTP, JSON responses, no auth)

## Connect

**Claude Desktop / claude.ai** — Settings → Connectors → *Add custom connector* → paste the endpoint URL.

**Claude Code**
```
claude mcp add --transport http podatky-ua https://podatky-mcp.kraiw.workers.dev/mcp
```

**Cursor / VS Code / other clients** (`mcp.json`)
```json
{ "mcpServers": { "podatky-ua": { "url": "https://podatky-mcp.kraiw.workers.dev/mcp" } } }
```

**Clients without remote-server support** — via [mcp-remote](https://www.npmjs.com/package/mcp-remote):
```json
{ "mcpServers": { "podatky-ua": { "command": "npx", "args": ["-y", "mcp-remote", "https://podatky-mcp.kraiw.workers.dev/mcp"] } } }
```

## Tools

| Tool | What it answers |
|---|---|
| `ukraine_tax_indicators` | Minimum wage, subsistence minimum, ESV min/max, PDFO 18%, military levy 5%, FOP single tax and income limits for a year (2025, 2026, 2027) |
| `fop_monthly_taxes` | Monthly and yearly taxes of a FOP group 1, 2 or 3 (5% or 3% + VAT), effective rate, income-limit check, payment deadlines |
| `ukraine_salary_net_gross` | Gross → net or net → gross salary, PDFO and military levy, employer ESV 22% and total cost |
| `ukraine_teacher_salary` | Teacher / kindergarten teacher / university staff salary under Resolution 1078: base value × coefficient, seniority and prestige supplements, net pay; 2026 base 28 885 UAH or the draft 31 500 UAH from 1 Jan 2027 |

Each result has a short text answer, structured data (`structuredContent`) and a link to the matching calculator on [podatkyua.com](https://podatkyua.com/) with sources.

Example prompts: «Скільки податків заплатить ФОП 2 групи у 2027 році?», «Зарплата 40 000 брутто — скільки на руки?», «Зарплата вчителя вищої категорії з 1 січня 2027», "What is the minimum ESV for a Ukrainian FOP in 2026?"

## Glama

The server is listed on [Glama](https://glama.ai/mcp/connectors/io.github.kraiwen23/podatky-ua): browse its tools, check the quality score and test it online with the MCP Inspector.

## Data and accuracy

Rates come from the Tax Code of Ukraine, the ESV law and the State Budget laws; the same numbers power [podatkyua.com](https://podatkyua.com/) and the open dataset [ukraine-tax-indicators](https://github.com/kraiwen23/ukraine-tax-indicators). 2027: minimum wage 9 546 UAH and subsistence minimum 3 691 UAH from Law of Ukraine No. 5119-IX "On the State Budget of Ukraine for 2027" (adopted 10.12.2026, signed in December 2026). Single tax for groups 1–2 is shown at the maximum rate (local councils may set it lower).

Informational only, not tax advice. Found a mistake? Open an issue.

## Privacy

No accounts, no personal data. The server keeps only anonymous counters (number of calls per tool and client name per day).

## License

MIT. Source: [`worker.js`](worker.js) (Cloudflare Worker, no dependencies).
