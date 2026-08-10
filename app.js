const http = require("http");
const fs = require("fs");

const server = http.createServer((request, response) => {
  if (request.url === "/api/notes" && request.method === "GET") {
    const data = fs.readFileSync("notes.json", "utf8");

    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(data);
    return;
  }

  if (request.url === "/api/notes" && request.method === "POST") {
    let body = "";

    request.on("data", chunk => {
      body += chunk;
    });

    request.on("end", () => {
      const receivedNote = JSON.parse(body);
      const notes = JSON.parse(fs.readFileSync("notes.json", "utf8"));

      const savedNote = {
        id: Date.now(),
        text: receivedNote.text
      };

      notes.push(savedNote);
      fs.writeFileSync("notes.json", JSON.stringify(notes, null, 2));

      response.writeHead(201, { "Content-Type": "application/json" });
      response.end(JSON.stringify(savedNote));
    });

    return;
  }

  const page = fs.readFileSync("index.html");
  response.writeHead(200, { "Content-Type": "text/html" });
  response.end(page);
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log("Server running on port " + PORT);
});
