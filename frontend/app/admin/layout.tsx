import type { Metadata } from "next"

// Client pages cannot export metadata, so the per-route title lives in this pass-through layout. This segment has
// child routes, so it sets its own template (a plain string here would drop the root template for the children).
export const metadata: Metadata = {
  title: { default: "Admin console", template: "%s · Sales Voice Agent" },
}

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children
}
