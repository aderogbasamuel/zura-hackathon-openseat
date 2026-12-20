import { Suspense } from "react";
import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/nav";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";

// One family, varied by width (wdth axis): 125 display, 110 headings, 100 body.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "OpenSeat — rides to opportunity in Lagos",
  description: "Every empty seat going to an opportunity is a wasted opportunity.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background">
        <AuthProvider>
          {/* Nav and pages read URL data (usePathname/useParams), which Next 16 requires inside Suspense. */}
          <Suspense fallback={<div className="h-16 border-b-2 border-road bg-background" />}>
            <Nav />
          </Suspense>
          <Suspense fallback={<main className="flex-1" />}>{children}</Suspense>
          <Toaster position="top-center" />
        </AuthProvider>
      </body>
    </html>
  );
}
