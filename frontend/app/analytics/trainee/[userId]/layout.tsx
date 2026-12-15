import type { Metadata } from "next"

// Client pages cannot export metadata, so the per-route title lives in this pass-through layout.
// The root template turns it into "Trainee analytics · Sales Voice Agent".
export const metadata: Metadata = { title: "Trainee analytics" }

export default function RouteLayout({ children }: { children: React.ReactNode }) {
  return children
}
