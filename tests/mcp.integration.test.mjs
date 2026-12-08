import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEntry = path.resolve(__dirname, "../dist/index.js");

test("hypurrscan-mcp exposes 5 tools and returns live Hyperliquid mainnet data", async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry],
  });

  const client = new Client({
    name: "hypurrscan-mcp-test-client",
    version: "0.1.0",
  });

  await client.connect(transport);

  try {
    const listed = await client.listTools();
    const names = listed.tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      "hypurrscan_address_profile",
      "hypurrscan_past_auctions",
      "hypurrscan_token_details",
      "hypurrscan_top_holders",
      "hypurrscan_twap_orders",
    ]);

    // 1. Live HYPE top holders
    const holdersRes = await client.callTool({
      name: "hypurrscan_top_holders",
      arguments: { token: "HYPE", limit: 3 },
    });
    assert.notEqual(holdersRes.isError, true);
    const holders = JSON.parse(holdersRes.content[0].text);
    assert.equal(holders.token, "HYPE");
    assert.ok(holders.holdersCount > 1000, "expected live HYPE holdersCount > 1000");
    assert.equal(Object.keys(holders.holders).length, 3);

    // 2. Live HYPE TWAP orders
    const twapRes = await client.callTool({
      name: "hypurrscan_twap_orders",
      arguments: { tokenOrAddress: "HYPE", limit: 3 },
    });
    assert.notEqual(twapRes.isError, true);
    const twaps = JSON.parse(twapRes.content[0].text);
    assert.equal(twaps.query, "HYPE");
    assert.ok(Array.isArray(twaps.orders));
    assert.ok(twaps.returned <= 3);

    // 3. Live PURR token details
    const tokenRes = await client.callTool({
      name: "hypurrscan_token_details",
      arguments: { token: "PURR" },
    });
    assert.notEqual(tokenRes.isError, true);
    const tokenData = JSON.parse(tokenRes.content[0].text);
    assert.equal(tokenData.found, true);
    assert.equal(tokenData.details.name, "PURR");

    // 4. Live address profile (known top HYPE holder)
    const addrRes = await client.callTool({
      name: "hypurrscan_address_profile",
      arguments: { address: "0xfefefefefefefefefefefefefefefefefefefefe" },
    });
    assert.notEqual(addrRes.isError, true);
    const profile = JSON.parse(addrRes.content[0].text);
    assert.equal(profile.ranks.HYPE, 1);

    // 5. Live past spot auctions filtered by HFUN
    const auctionRes = await client.callTool({
      name: "hypurrscan_past_auctions",
      arguments: { search: "HFUN", limit: 5 },
    });
    assert.notEqual(auctionRes.isError, true);
    const auctions = JSON.parse(auctionRes.content[0].text);
    assert.ok(auctions.totalMatched >= 1);
    assert.equal(auctions.auctions[0].name, "HFUN");
  } finally {
    await client.close();
  }
});
