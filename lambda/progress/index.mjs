// SAA Study Tracker - cloud sync for study progress (AWS Lambda, Node.js 20)
// GET  /progress -> { state, updatedAt } for the signed-in user (404 if nothing saved yet)
// PUT  /progress  { state, updatedAt } -> saves it
// API Gateway checks the Cognito ID token before this runs, so the user id
// comes from the verified token claims, never from the request body.

import { DynamoDBClient, GetItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";

const db = new DynamoDBClient({});
const TABLE = process.env.TABLE_NAME;
const MAX_BYTES = 350 * 1024; // DynamoDB items max out at 400 KB

const reply = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

function userIdFrom(event) {
  const claims = event?.requestContext?.authorizer?.jwt?.claims || {};
  return claims.sub || null;
}

export async function handler(event) {
  const userId = userIdFrom(event);
  if (!userId) return reply(401, { error: "Sign in first." });

  const method = event?.requestContext?.http?.method;

  try {
    if (method === "GET") {
      const out = await db.send(new GetItemCommand({
        TableName: TABLE,
        Key: { userId: { S: userId } },
      }));
      if (!out.Item) return reply(404, { error: "No saved progress yet." });
      return reply(200, {
        state: JSON.parse(out.Item.state.S),
        updatedAt: Number(out.Item.updatedAt.N),
      });
    }

    if (method === "PUT") {
      let body;
      try {
        const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString() : event.body;
        body = JSON.parse(raw || "{}");
      } catch {
        return reply(400, { error: "Body must be JSON." });
      }
      if (!body.state || typeof body.state !== "object" || Array.isArray(body.state)) {
        return reply(400, { error: "Body needs a state object." });
      }
      const stateText = JSON.stringify(body.state);
      if (Buffer.byteLength(stateText) > MAX_BYTES) {
        return reply(413, { error: "Progress is too big to sync. Export it to a file instead." });
      }
      const updatedAt = Number.isFinite(body.updatedAt) ? body.updatedAt : Date.now();
      await db.send(new PutItemCommand({
        TableName: TABLE,
        Item: {
          userId: { S: userId },
          state: { S: stateText },
          updatedAt: { N: String(updatedAt) },
        },
      }));
      return reply(200, { ok: true, updatedAt });
    }

    return reply(405, { error: "Use GET or PUT." });
  } catch (err) {
    console.error("progress sync failed", err);
    return reply(500, { error: "Could not reach saved progress. Try again." });
  }
}
