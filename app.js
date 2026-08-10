const http = require("http");
const fs = require("fs");
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, { "Content-Type": "application/json" });
  response.end(JSON.stringify(data));
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", chunk => {
      body += chunk;
    });

    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      text TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  const countResult = await pool.query(
    "SELECT COUNT(*)::int AS count FROM notes"
  );

  if (countResult.rows[0].count === 0 && fs.existsSync("notes.json")) {
    const oldNotes = JSON.parse(fs.readFileSync("notes.json", "utf8"));

    for (const note of oldNotes) {
      await pool.query("INSERT INTO notes (text) VALUES ($1)", [note.text]);
    }
  }
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.url === "/api/notes" && request.method === "GET") {
      const result = await pool.query(
        "SELECT id, text FROM notes ORDER BY id"
      );

      sendJson(response, 200, result.rows);
      return;
    }

    if (request.url === "/api/notes" && request.method === "POST") {
      const body = await readRequestBody(request);
      const receivedNote = JSON.parse(body);
      const text = String(receivedNote.text || "").trim();

      if (!text) {
        sendJson(response, 400, { error: "Note text is required" });
        return;
      }

      const result = await pool.query(
        "INSERT INTO notes (text) VALUES ($1) RETURNING id, text",
        [text]
      );

      sendJson(response, 201, result.rows[0]);
      return;
    }

    const page = fs.readFileSync("index.html");
    response.writeHead(200, { "Content-Type": "text/html" });
    response.end(page);
  } catch (error) {
    console.error(error);
    sendJson(response, 500, { error: "Something went wrong" });
  }
});

const PORT = process.env.PORT || 3000;

initializeDatabase()
  .then(() => {
    server.listen(PORT, "0.0.0.0", () => {
      console.log("Server running on port " + PORT);
    });
  })
  .catch(error => {
    console.error("Database setup failed:", error);
    process.exit(1);
  });
