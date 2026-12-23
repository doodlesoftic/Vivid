import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { Toaster } from "sonner";
import { MotionProvider } from "@/components/shared/motion-provider";
import "./globals.css";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
  variable: "--font-roboto",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Vivid",
    template: "%s · Vivid",
  },
  description: "Complete tasks, submit proof, and earn coins in your Vivid wallet.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/images/vivid-coin-favicon.png", type: "image/png" },
    ],
    apple: "/images/vivid-coin-favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={roboto.variable}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <MotionProvider>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              className:
                "!rounded-[10px] !border !border-border-subtle !bg-surface !text-ink !shadow-lifted !font-sans",
            }}
          />
        </MotionProvider>
      </body>
    </html>
  );
}
