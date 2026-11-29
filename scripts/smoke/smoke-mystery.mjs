import { readFileSync } from "node:fs";
const R0 = new URL("../../", import.meta.url).pathname;
const B = process.env.USACIV_URL || "https://usaciv.mark-ollila.workers.dev";
const M = await import(R0 + "web/js/games/mystery/sim/mystery.js");
const { makeHexMap } = await import(R0 + "web/js/games/shared/hexmap.js");
const world = JSON.parse(readFileSync(R0 + "web/data/world.json"));
const pool = M.mysteryPool(JSON.parse(readFileSync(R0 + "web/data/states.json")), world, makeHexMap(world));
const call = async (m, p, body, token) => { const r = await fetch(B + p, { method: m, headers: { Origin: B, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, d: await r.json().catch(() => null) }; };
await new Promise((r) => setTimeout(r, 8000));
const me = (await call("POST", "/api/player", { name: "Smoke Test" })).d;
try {
  const key = new Date().toISOString().slice(0, 10);
  const ans = M.mysteryAnswer(pool, M.dailySeed(key));
  const miss = pool.map((s) => s.abbr).filter((a) => a !== ans);
  console.log("unfinished (expect 400):", JSON.stringify(await call("POST", "/api/mystery/daily", { key, guesses: miss.slice(0, 2) }, me.token)));
  console.log("daily expect 5:", JSON.stringify(await call("POST", "/api/mystery/daily", { key, guesses: [miss[0], ans] }, me.token)));
  console.log("today.mystery", JSON.stringify((await call("GET", "/api/today", undefined, me.token)).d.games.mystery));
  console.log("stats.ms.best", (await call("GET", "/api/account/stats", undefined, me.token)).d.ms.best);
  const { code } = (await call("POST", "/api/race", { game: "mystery" }, me.token)).d;
  const ws = new WebSocket(`${B.replace(/^http/, "ws")}/api/race/${code}/ws?token=${me.token}`, { headers: { Origin: B } });
  const rooms = [];
  let sent = 0;
  await new Promise((res, rej) => {
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t !== "room") { console.log("msg", e.data); return; }
      rooms.push(m.room);
      if (m.room.status === "lobby" && rooms.length === 1) ws.send(JSON.stringify({ t: "start" }));
      else if (m.room.status === "live" && !m.room.players[0].done) {
        const pa = M.mysteryAnswer(pool, M.practiceSeed(m.room.seed));
        const pm = pool.map((s) => s.abbr).filter((a) => a !== pa);
        if (!sent++) ws.send(JSON.stringify({ t: "progress", round: 2, score: 6, guesses: pm.slice(0, 2) })); // claimed 6 is ignored
        else if (sent === 2) {
          console.log("progress (expect [2,0])", JSON.stringify([m.room.players[0].round, m.room.players[0].score]));
          ws.send(JSON.stringify({ t: "finish", guesses: [...pm.slice(0, 2), pa] }));
        }
      } else if (m.room.status === "done") res();
    };
    ws.onerror = rej;
    setTimeout(() => rej(new Error("timeout")), 15000);
  });
  ws.close();
  const last = rooms.at(-1);
  console.log("race (expect 4)", JSON.stringify({ game: last.game, status: last.status, players: last.players.map((p) => [p.name, p.score, p.place]) }));
} finally {
  console.log("delete", JSON.stringify(await call("DELETE", "/api/account", { confirm: "Smoke Test" }, me.token)));
}
