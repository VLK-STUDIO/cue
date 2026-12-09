import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { HomeLayout } from "fumadocs-ui/layouts/home";
import { baseOptions } from "@/lib/layout.shared";
import { appName, homeImageRoute, siteDescription, siteHeadline } from "@/lib/shared";
import { HomeHero } from "@/components/home-hero";
import { pageHead } from "@/lib/seo";
import "@/styles/home.css";

const landingSnippet = `const edited = await editProject.open({
  name: "Northwind",
});

if (edited) {
  updateProject(edited);
}`;

const loadLandingSnippet = createServerFn({ method: "GET" }).handler(async () => {
  const { codeToHtml } = await import("shiki");
  const highlight = (code: string) =>
    codeToHtml(code, {
      lang: "tsx",
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
      defaultColor: false,
    });
  const [application, agent] = await Promise.all([
    highlight(landingSnippet),
    highlight(`// List the dialogs exposed by this page
window.cueDemo.catalog();

// Open the editor without waiting for it to close
void window.cueDemo.invoke(
  "edit-project",
  { name: "Northwind" },
);`),
  ]);
  return { application, agent };
});

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: `${appName} · ${siteHeadline}`,
      description: siteDescription,
      path: "/",
      image: homeImageRoute,
      type: "website",
    }),
  loader: () => loadLandingSnippet(),
  component: Home,
});

function Home() {
  const snippet = Route.useLoaderData();

  return (
    <HomeLayout {...baseOptions()} className="cue-landing">
      <div className="om-home">
        <HomeHero snippet={snippet} />
      </div>
    </HomeLayout>
  );
}
