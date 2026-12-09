import { createFileRoute, Link } from "@tanstack/react-router";
import { HomeLayout } from "fumadocs-ui/layouts/home";
import { LogoMark } from "@/components/logo";
import { baseOptions } from "@/lib/layout.shared";
import { appName, githubUrl, homeImageRoute, siteDescription } from "@/lib/shared";
import { LandingStage } from "@/components/demos";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: `${appName} · modals, dialogs, and popovers`,
      description: siteDescription,
      path: "/",
      image: homeImageRoute,
      type: "website",
    }),
  component: Home,
});

function Home() {
  return (
    <HomeLayout {...baseOptions()} className="relative">
      <div className="om-landing">
        <LogoMark className="om-logo om-logo-hero" />
        <h1 className="om-landing-title">{appName}</h1>
        <p className="om-landing-tagline">{siteDescription}</p>
        <LandingStage />
        <div className="om-landing-actions">
          <a href={githubUrl} className="om-button" target="_blank" rel="noreferrer noopener">
            GitHub →
          </a>
          <Link to="/docs/$" params={{ _splat: "ui-sdk" }} className="om-button">
            Integration
          </Link>
        </div>
        <Link to="/docs/$" params={{ _splat: "" }} className="om-landing-docs">
          Documentation
        </Link>
      </div>
    </HomeLayout>
  );
}
