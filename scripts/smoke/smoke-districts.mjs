import { readFileSync } from "node:fs";
const R0 = new URL("../../", import.meta.url).pathname;
const B = process.env.USACIV_URL || "https://usaciv.mark-ollila.workers.dev";
const D = await import(R0 + "web/js/games/districts/sim/districts.js");
const { makeHexMap } = await import(R0 + "web/js/games/shared/hexmap.js");
const world = JSON.parse(readFileSync(R0 + "web/data/world.json"));
const E = D.districtsEnv({ world, counties: JSON.parse(readFileSync(R0 + "web/data/counties.json")) }, makeHexMap(world));
const call = async (m, p, body, token) => { const r = await fetch(B + p, { method: m, headers: { Origin: B, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, d: await r.json().catch(() => null) }; };
await new Promise((r) => setTimeout(r, 8000));
const me = (await call("POST", "/api/player", { name: "Smoke Test" })).d;
try {
  const key = new Date().toISOString().slice(0, 10);
  const P = D.districtsPuzzle(E, D.dailySeed(key));
  console.log(`today: ${P.name}, ${P.k} districts, par ${P.par.score}`);
  console.log("split plan (expect 400):", JSON.stringify(await call("POST", "/api/districts/daily", { key, plan: Array.from(P.start).map(() => 0) }, me.token)));
  console.log(`daily expect ${P.par.score}:`, JSON.stringify(await call("POST", "/api/districts/daily", { key, plan: Array.from(P.par.plan) }, me.token)));
  console.log("today.districts", JSON.stringify((await call("GET", "/api/today", undefined, me.token)).d.games.districts));
  const st = (await call("GET", "/api/account/stats", undefined, me.token)).d;
  console.log("stats.ds.best", st.ds.best, "any", JSON.stringify(st.any));
  const { code } = (await call("POST", "/api/race", { game: "districts" }, me.token)).d;
  const ws = new WebSocket(`${B.replace(/^http/, "ws")}/api/race/${code}/ws?token=${me.token}`, { headers: { Origin: B } });
  const rooms = [];
  let want = null;
  await new Promise((res, rej) => {
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t !== "room") { console.log("msg", e.data); return; }
      rooms.push(m.room);
      if (m.room.status === "lobby" && rooms.length === 1) ws.send(JSON.stringify({ t: "start" }));
      else if (m.room.status === "live" && !want) {
        const RP = D.districtsPuzzle(E, D.practiceSeed(m.room.seed));
        want = RP.par.score;
        ws.send(JSON.stringify({ t: "progress", round: 1, score: 900 })); // a claimed score is ignored
        setTimeout(() => ws.send(JSON.stringify({ t: "finish", plan: Array.from(RP.par.plan) })), 400);
      } else if (m.room.status === "done") res();
    };
    ws.onerror = rej;
    setTimeout(() => rej(new Error("timeout")), 15000);
  });
  ws.close();
  const last = rooms.at(-1);
  console.log(`race (expect ${want})`, JSON.stringify({ game: last.game, status: last.status, players: last.players.map((p) => [p.name, p.score, p.place]) }));
} finally {
  console.log("delete", JSON.stringify(await call("DELETE", "/api/account", { confirm: "Smoke Test" }, me.token)));
}
