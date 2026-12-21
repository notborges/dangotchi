import { handler } from "dangotchi/server";

const server = Bun.serve({ port: 3000, fetch: handler({ defaults: { background: true } }) });
console.log(`${server.url}Pedro.png?size=256&finish=felt`);
