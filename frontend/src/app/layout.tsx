import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/nav";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "OpenSeat — rides to opportunity in Lagos",
  description: "Every empty seat going to an opportunity is a wasted opportunity.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-muted/30">
        <AuthProvider>
          {/* Nav and pages read URL data (usePathname/useParams), which Next 16 requires inside Suspense. */}
          <Suspense fallback={<div className="h-12 border-b bg-background" />}>
            <Nav />
          </Suspense>
          <Suspense fallback={<main className="flex-1" />}>{children}</Suspense>
          <Toaster richColors position="top-center" />
        </AuthProvider>
      </body>
    </html>
  );
}
