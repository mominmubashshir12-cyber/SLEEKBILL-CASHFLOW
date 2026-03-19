import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CashFlow Manager",
  description: "Offline CashFlow Manager",
};

import { AuthProvider } from "@/app/context/AuthContext";
import { ThemeProvider } from "@/app/context/ThemeContext";
import { ModalProvider } from "@/app/context/ModalContext";
import { FirmProvider } from "@/contexts/FirmContext";
import { CommandPalette } from "@/components/CommandPalette";
import QuitConfirmationModal from "@/components/QuitConfirmationModal";
import AddFirmModal from "@/components/AddFirmModal";
import { Toaster } from "sonner";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-app-bg text-primary transition-colors duration-300`} suppressHydrationWarning>
        <ThemeProvider>
          <AuthProvider>
            <FirmProvider>
              <ModalProvider>
                <CommandPalette />
                <QuitConfirmationModal />
                <AddFirmModal />
                <Toaster position="bottom-right" theme="dark" richColors />
                {children}
              </ModalProvider>
            </FirmProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
