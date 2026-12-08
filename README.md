# hypurrscan-mcp

Working Model Context Protocol (MCP) server prototype for the [HypurrScan](https://hypurrscan.io) Hyperliquid indexed REST API (`api.hypurrscan.io/openapi.json`).

Built as a focused 5-tool proof of concept covering core indexed endpoints out of the 47 routes in HypurrScan's OpenAPI spec. Works out of the box against the public API, with optional JWT Bearer auth (`HYPURRSCAN_API_KEY`) for higher rate limits.

## Tools

| Tool | HypurrScan Endpoint(s) | Description |
|---|---|---|
| `hypurrscan_top_holders` | `GET /holdersWithLimit/{token}/{limit}` | Top spot holders and total holder count for any HIP-1 token (e.g. `HYPE`, `PURR`) |
| `hypurrscan_twap_orders` | `GET /twap/{tokenOrAddress}` | Recent Hyperliquid TWAP orders by token symbol or `0x` address |
| `hypurrscan_token_details` | `GET /tokenDetails/{token}` | Indexed token metadata and description |
| `hypurrscan_address_profile` | `GET /addressDetails/{address}`, `/tags/{address}`, `/rank/{address}`, `/globalAliases` | Combined address profile with global alias, tags, details, and holder ranks |
| `hypurrscan_past_auctions` | `GET /pastAuctions` | Recent spot deploy auctions sorted newest-first with optional search filter |

## Quick Start

```bash
pnpm install
pnpm build
pnpm test
```

`pnpm test` spawns the compiled stdio MCP server and verifies all 5 tools live against `https://api.hypurrscan.io`.

## Claude Desktop / Cursor Configuration

```json
{
  "mcpServers": {
    "hypurrscan": {
      "command": "node",
      "args": ["/absolute/path/to/hypurrscan-mcp/dist/index.js"],
      "env": {
        "HYPURRSCAN_API_KEY": ""
      }
    }
  }
}
```

Leave `HYPURRSCAN_API_KEY` empty to use HypurrScan's public keyless tier (1,000 req/min/IP), or pass a HypurrScan JWT for authenticated tier limits.

## Roadmap for Full First-Party Package

- Remaining endpoints from `api.hypurrscan.io/openapi.json` (historical holders at timestamp, perp/pair auctions, bridge/tx history, fees, USDC flows)
- Streamable HTTP transport for hosted remote MCP usage (`mcp.hypurrscan.io`)
- Published npm package (`npx -y @hypurrscan/mcp`)

## License

MIT
