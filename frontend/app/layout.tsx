import type { Metadata, Viewport } from "next"
import { Inter, Space_Grotesk } from "next/font/google"

import "./globals.css"
import { Providers } from "@/components/providers"

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
})

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-grotesk",
})

export const metadata: Metadata = {
  title: {
    // `/` (the call screen, a client page) has no layout of its own, so it uses the default.
    default: "Practice · Sales Voice Agent",
    template: "%s · Sales Voice Agent",
  },
  description:
    "Practice sales conversations with an AI voice customer and get instant coaching, scores and feedback.",
}

export const viewport: Viewport = {
  themeColor: "#0A0F1C",
  colorScheme: "dark",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
