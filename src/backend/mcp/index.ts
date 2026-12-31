/**
 * The stdio entry point of the elmstead viewer MCP server. Stdout carries only JSON-RPC protocol
 * messages; diagnostics go to stderr.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

const server = createServer();
await server.connect(new StdioServerTransport());
