import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const firestoreRules = readFileSync(path.join(repoRoot, "firestore.rules"), "utf8");

const REQUIRED_SENSITIVE_COLLECTIONS = [
  "transactions",
  "trend_analysis",
  "trends",
  "bills",
  "cashflow",
  "currencies",
  "reports",
  "chat_conversations",
  "chat_messages",
  "portfolios",
  "portfolioHoldings",
  "portfolioTransactions",
  "anomalies",
  "forecasts",
  "health_scores",
];

function getRuleBlock(rules, colName) {
  const matchPattern = new RegExp(`match\\s+\\/${colName}\\/\\{[^\\}]+\\}`);
  const match = rules.match(matchPattern);
  if (!match) return null;
  const start = match.index;
  const blockOpenIndex = rules.indexOf("{", start + match[0].length);
  if (blockOpenIndex === -1) return null;
  let depth = 0;
  let end = -1;
  for (let i = blockOpenIndex; i < rules.length; i++) {
    if (rules[i] === "{") depth++;
    else if (rules[i] === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  return end === -1 ? rules.slice(start) : rules.slice(start, end + 1);
}

test("all financial data collections have explicit authorization rules in firestore.rules", () => {
  for (const col of REQUIRED_SENSITIVE_COLLECTIONS) {
    const block = getRuleBlock(firestoreRules, col);
    assert.ok(block, `firestore.rules missing rule block for collection /${col}`);
    assert.ok(
      /allow read:/.test(block) || (/allow get:/.test(block) && /allow list:/.test(block)),
      `/${col} rule block must specify read authorization rules`,
    );
    assert.ok(
      /isOwner/.test(block) || /ownerId/.test(block) || /userId/.test(block) || /isAdmin/.test(block),
      `/${col} rule block must enforce user ownership or access control`,
    );
  }
});
