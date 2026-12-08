#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { HypurrScanApiError, HypurrScanClient } from "./client.js";

const client = new HypurrScanClient();

function ok(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function fail(error: unknown) {
  const message =
    error instanceof HypurrScanApiError
      ? error.message
      : error instanceof Error
        ? error.message
        : String(error);
  return {
    isError: true as const,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ error: message }, null, 2),
      },
    ],
  };
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "hypurrscan-mcp",
    version: "0.1.0",
  });

  server.tool(
    "hypurrscan_top_holders",
    "Fetch top Hyperliquid spot holders and total holder count for a HIP-1 token (e.g. HYPE, PURR, HFUN).",
    {
      token: z.string().min(1).max(64).describe("Token symbol, e.g. HYPE or PURR"),
      limit: z.number().int().min(1).max(100).default(10).describe("Number of top holders to return (1-100)"),
    },
    async ({ token, limit }) => {
      try {
        const data = await client.getTopHolders(token, limit);
        return ok(data);
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.tool(
    "hypurrscan_twap_orders",
    "Fetch Hyperliquid TWAP orders by token symbol (e.g. HYPE) or 0x wallet address.",
    {
      tokenOrAddress: z
        .string()
        .min(1)
        .max(64)
        .describe("Token symbol (e.g. HYPE) or 0x wallet address"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .default(20)
        .describe("Maximum number of most-recent TWAP records to return"),
    },
    async ({ tokenOrAddress, limit }) => {
      try {
        const all = await client.getTwapOrders(tokenOrAddress);
        const sorted = [...all].sort((a, b) => {
          const ta = typeof (a as { time?: unknown }).time === "number" ? (a as { time: number }).time : 0;
          const tb = typeof (b as { time?: unknown }).time === "number" ? (b as { time: number }).time : 0;
          return tb - ta;
        });
        return ok({
          query: tokenOrAddress,
          totalCount: all.length,
          returned: Math.min(limit, sorted.length),
          orders: sorted.slice(0, limit),
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.tool(
    "hypurrscan_token_details",
    "Fetch HypurrScan indexed metadata and description for a Hyperliquid token (e.g. PURR).",
    {
      token: z.string().min(1).max(64).describe("Token symbol, e.g. PURR"),
    },
    async ({ token }) => {
      try {
        const data = await client.getTokenDetails(token);
        return ok({
          token,
          found: Object.keys(data).length > 0,
          details: data,
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.tool(
    "hypurrscan_address_profile",
    "Fetch enriched Hyperliquid address profile combining HypurrScan global alias, address details, tags, and holder ranks across tokens.",
    {
      address: z
        .string()
        .regex(/^0x[a-fA-F0-9]{40}$/, "Expected a 42-character 0x EVM/Hyperliquid address")
        .describe("0x wallet address"),
    },
    async ({ address }) => {
      try {
        const profile = await client.getAddressProfile(address);
        return ok(profile);
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.tool(
    "hypurrscan_past_auctions",
    "List recent Hyperliquid spot deploy auctions, optionally filtered by token name or deployer address.",
    {
      search: z
        .string()
        .max(64)
        .optional()
        .describe("Optional substring match on token name or deployer address"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .default(15)
        .describe("Maximum number of auctions to return (newest first)"),
    },
    async ({ search, limit }) => {
      try {
        const auctions = await client.getPastAuctions();
        const needle = search?.trim().toLowerCase();
        const filtered = needle
          ? auctions.filter((item) => {
              const name = String(item.name ?? "").toLowerCase();
              const deployer = String(item.deployer ?? "").toLowerCase();
              return name.includes(needle) || deployer.includes(needle);
            })
          : auctions;

        const sorted = [...filtered].sort((a, b) => Number(b.time ?? 0) - Number(a.time ?? 0));
        return ok({
          totalMatched: sorted.length,
          returned: Math.min(limit, sorted.length),
          auctions: sorted.slice(0, limit),
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  return server;
}

async function main() {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("hypurrscan-mcp fatal error:", error);
  process.exit(1);
});
