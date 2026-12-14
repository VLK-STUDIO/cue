// @vitest-environment node
import { createServer } from "vite";
import { expect, it } from "vitest";
import { cueHot } from "./vite.js";

it("instruments imported Cue definitions only in the client", async () => {
  const code = `import {cue as c} from "@/cue";
 export const one=c.modal("one",render), two=c.dialog("two",render,options);
 export const three=c.popover("three",render);
 function other(c){return c.modal("other",render)}`;
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: "fixture",
        resolveId(id) {
          if (id === "/fixture.js" || id === "@/cue") return id;
        },
        load(id) {
          if (id === "/fixture.js") return code;
          if (id === "@/cue") return "export const cue={}";
        },
      },
      cueHot({ from: "@/cue" }),
    ],
  });
  try {
    const result = await server.transformRequest("/fixture.js");
    expect(result!.code.match(/moduleUrl/g)).toHaveLength(3);
    expect(result!.code).toContain('c.modal("other",render)');
    expect((await server.transformRequest("/fixture.js", { ssr: true }))!.code).not.toContain(
      "moduleUrl",
    );
  } finally {
    await server.close();
  }
});
