let waiting;
process.on("message", async (message) => {
  if (message.type === "armed") {
    if (waiting && waiting.boundary === message.boundary && waiting.attempt === message.attempt && waiting.id === message.id) { const resolve = waiting.resolve; waiting = null; resolve(); }
    return;
  }
  if (message.type !== "job") return;
  const boundary = (type) => new Promise((resolve) => {
    waiting = { id: message.id, attempt: 1, boundary: type, resolve };
    process.send({ type, id: message.id, attempt: 1 });
  });
  const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  if (message.behavior === "stale") {
    process.send({ type: "result", id: "stale", value: { wrong: true } });
    process.send({ type: "begin", id: "stale", attempt: 1 });
  }
  await boundary("begin");
  if (message.behavior === "stale") process.send({ type: "end", id: message.id, attempt: 0 });
  if (["pause", "seed-pause"].includes(message.behavior)) {
    await boundary("pause");
    await delay(message.pauseMilliseconds);
    await boundary("resume");
  }
  await delay(message.workMilliseconds ?? 1);
  await boundary("end");
  process.send({ type: "result", id: message.id, value: { seed: message.seed, ok: true } }, () => { if (message.behavior === "exit-race") process.exit(0); });
  if (message.behavior === "stale") process.send({ type: "result", id: message.id, value: { duplicate: true } });
});
process.send({ type: "ready" });
