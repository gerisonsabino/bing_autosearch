import { join, resolve, sep } from "node:path";

const root = resolve(import.meta.dir);
const port = Number(process.env.PORT ?? 3000);

const routes: Record<string, string> = {
    "/": "index.html",
    "/css/style.css": "css/style.css",
};

Bun.serve({
    port,

    async fetch(request) {
        const url = new URL(request.url);

        if (url.pathname === "/js/main.js") {
            const result = await Bun.build({
                entrypoints: [join(root, "src/main.ts")],
                target: "browser",
                minify: false,
            });

            if (!result.success) {
                return new Response(
                    result.logs.map(String).join("\n"),
                    { status: 500 },
                );
            }

            const output = result.outputs[0];

            if (!output) {
                return new Response("Build failed", {
                    status: 500,
                });
            }

            return new Response(output, {
                headers: {
                    "Content-Type": "application/javascript; charset=utf-8",
                    "Cache-Control": "no-store",
                },
            });
        }

        let relativePath = routes[url.pathname];

        if (url.pathname.startsWith("/img/")) {
            relativePath = url.pathname.slice(1);
        }

        if (!relativePath) {
            return new Response("Not found", {
                status: 404,
            });
        }

        const filePath = resolve(root, relativePath);

        if (!filePath.startsWith(`${root}${sep}`)) {
            return new Response("Forbidden", {
                status: 403,
            });
        }

        const file = Bun.file(filePath);

        if (!(await file.exists())) {
            return new Response("Not found", {
                status: 404,
            });
        }

        return new Response(file);
    },
});

console.log(`http://localhost:${port}`);