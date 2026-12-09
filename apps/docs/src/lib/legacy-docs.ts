const legacyDocs: Record<string, string> = {
  "/docs/shadcn": "/docs/base-ui",
  "/docs/customization": "/docs/api",
  "/docs/plugins": "/docs/stacking",
  "/docs/examples": "/docs",
  "/docs/examples/default": "/docs",
  "/docs/examples/open-async": "/docs",
  "/docs/examples/stacking": "/docs/stacking",
  "/docs/examples/typed-props": "/docs/api",
};

/** Old v1 paths, including their markdown twins. */
export function legacyDocsPath(pathname: string) {
  const markdown = pathname.endsWith(".md");
  const bare = markdown ? pathname.slice(0, -3) : pathname;
  const path = bare.length > 1 && bare.endsWith("/") ? bare.slice(0, -1) : bare;
  const target = legacyDocs[path];
  if (!target) return null;
  if (!markdown) return target;
  return target === "/docs" ? "/docs/index.md" : `${target}.md`;
}
