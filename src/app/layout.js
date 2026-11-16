import { Geist, Geist_Mono } from "next/font/google";
import "./globals.scss";
import ThemeProvider from "../components/ui/ThemeProvider";
import SnackbarProvider from "../components/ui/SnackbarProvider";
import DialogProvider from "../components/ui/DialogProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "AEIDTH – RMA & Repair Management",
  description: "Dealer portal for RMA and repair management",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider>
          <SnackbarProvider>
            <DialogProvider>{children}</DialogProvider>
          </SnackbarProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
