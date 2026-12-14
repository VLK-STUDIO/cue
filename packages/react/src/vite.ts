import MagicString from "magic-string";
import type { ModuleNode, Plugin } from "vite";

/** Supply the exact import specifier of the module exporting the named cue environment. */
export function cueHot({ from }: { from: string }): Plugin {
  const definitions = new Set<string>();
  return {
    name: "cue:hot",
    apply: "serve",
    enforce: "post",
    transform(code, id, options) {
      if (options?.ssr) return;
      definitions.delete(id);
      if (!code.includes(from) || !/\.(?:[cm]?[jt]sx?)$/.test(id.split("?")[0]!)) return;
      const { body } = this.parse(code);
      const locals = new Set<string>();
      for (const statement of body) {
        if (statement.type !== "ImportDeclaration" || statement.source.value !== from) continue;
        for (const spec of statement.specifiers) {
          if (
            spec.type === "ImportSpecifier" &&
            spec.imported.type === "Identifier" &&
            spec.imported.name === "cue"
          )
            locals.add(spec.local.name);
        }
      }
      const output = new MagicString(code);
      for (const statement of body) {
        const declaration =
          statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
        if (declaration?.type !== "VariableDeclaration") continue;
        for (const { init } of declaration.declarations) {
          if (init?.type !== "CallExpression") continue;
          const member = init.callee;
          if (
            member.type !== "MemberExpression" ||
            member.computed ||
            member.object.type !== "Identifier" ||
            !locals.has(member.object.name) ||
            member.property.type !== "Identifier" ||
            !["modal", "dialog", "popover"].includes(member.property.name)
          )
            continue;
          const { start, end } = member as typeof member & { start: number; end: number };
          output.overwrite(
            start,
            end,
            `((name, render, options) => ${code.slice(start, end)}(name, render, {hot: import.meta.hot, moduleUrl: import.meta.url, ...options}))`,
          );
        }
      }
      if (!output.hasChanged()) return;
      definitions.add(id);
      return { code: output.toString(), map: output.generateMap({ hires: true }) };
    },
    handleHotUpdate({ modules, server }) {
      // Vite only disposes the accepted path. A barrel can move that path above the definition.
      const seen = new Set<ModuleNode>();
      function needsReload(mod: ModuleNode): boolean {
        if (seen.has(mod) || mod.isSelfAccepting) return false;
        seen.add(mod);
        for (const parent of mod.importers) {
          if (parent.acceptedHmrDeps.has(mod)) continue;
          if ((mod.id && definitions.has(mod.id)) || needsReload(parent)) return true;
        }
        return false;
      }
      if (modules.some(needsReload)) {
        server.ws.send({ type: "full-reload" });
        return [];
      }
    },
  };
}
