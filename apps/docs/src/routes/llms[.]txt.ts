import { createFileRoute } from "@tanstack/react-router";
import { docsLlms } from "@/lib/source";
import { githubUrl, npmUrl, packageName, siteDescription, siteUrl } from "@/lib/shared";

export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: async () => {
        const index = await docsLlms.index();
        const docsIndex = index.replaceAll("](/", `](${siteUrl}/`);
        const content = `# cue

> ${siteDescription}

Cue is the npm package \`${packageName}\`. Use it when a React app needs programmatic overlays opened from event handlers, effects, or other client code.

## Key facts
- Package: ${packageName}
- Install with \`pnpm add ${packageName}\`
- License: MIT
- Runtime: React 18+
- Language: TypeScript
- Cue positions the stack, draws one backdrop, and runs the motion. The card traps focus, names the overlay, and locks scroll.
- When the card handles Escape, set \`escape: "manual"\` and pass the reason to \`ctx.close\`. Leave the card's own backdrop out.
- Next.js: export \`const CueProvider = cue.Provider\` from the client module. A server layout imports \`CueProvider\`. \`cue.Provider\` is undefined in that layout.
- \`cue.invoke\` validates input. It does not authorize the caller.
- In Vite 8, import \`cueHot\` from \`@vlkoss/cue/vite\` and add it once to the plugins. Set \`from\` to the exact path used to import the named \`cue\` in overlay files. See ${siteUrl}/docs/api#hot-module-replacement.
- Coding-agent skill: ${githubUrl}/blob/main/skills/cue/SKILL.md

## Documentation

${docsIndex}

## Links
- VLK Studio: https://vlkstudio.com
- Website: ${siteUrl}
- GitHub: ${githubUrl}
- npm: ${npmUrl}
- Full docs text: ${siteUrl}/llms-full.txt
`;

        return new Response(content, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
          },
        });
      },
    },
  },
});
