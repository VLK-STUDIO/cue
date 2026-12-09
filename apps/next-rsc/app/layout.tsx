import type { ReactNode } from "react";
import { CueProvider } from "../components/cue";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <CueProvider>{children}</CueProvider>
      </body>
    </html>
  );
}
