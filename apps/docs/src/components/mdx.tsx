import defaultMdxComponents from "fumadocs-ui/mdx";
import * as TabsComponents from "fumadocs-ui/components/tabs";
import type { MDXComponents } from "mdx/types";
import { Demo, DemoPreview } from "./demo";
import {
  KindsDemo,
  MultipleEnvironmentsDemo,
  ResultDemo,
  ScaleDemo,
  StackingDemo,
  UiSdkDemo,
} from "./demos";

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    ...TabsComponents,
    Demo,
    DemoPreview,
    KindsDemo,
    MultipleEnvironmentsDemo,
    ResultDemo,
    ScaleDemo,
    StackingDemo,
    UiSdkDemo,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
