import defaultMdxComponents from "fumadocs-ui/mdx";
import * as TabsComponents from "fumadocs-ui/components/tabs";
import type { MDXComponents } from "mdx/types";
import { Demo, DemoPreview } from "./demo";
import { KindsDemo, ResultDemo, StackingDemo, UiSdkDemo } from "./demos";
import {
  BackdropPluginDemo,
  DismissPluginDemo,
  FocusPluginDemo,
  ScalePluginDemo,
  StackPluginDemo,
} from "./plugin-demos";

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    ...TabsComponents,
    Demo,
    DemoPreview,
    KindsDemo,
    ResultDemo,
    StackingDemo,
    UiSdkDemo,
    StackPluginDemo,
    BackdropPluginDemo,
    ScalePluginDemo,
    DismissPluginDemo,
    FocusPluginDemo,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
