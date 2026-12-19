import { LanguageProvider } from "@/components/layout/Language";
import type { Metadata, Viewport } from "next";
import { UserProvider } from "@/features/auth/UserContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "TabeebCare — Find doctors and manage your care",
  description: "Book appointments, share reports and manage your care in Pakistan.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col bg-slate-50 text-slate-800 antialiased selection:bg-teal-100 selection:text-teal-900 overflow-x-hidden">
        <LanguageProvider>
          <UserProvider>
            <Navbar />
            <main
              id="main"
              className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8"
            >
              {children}
            </main>
            <Footer />
          </UserProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
