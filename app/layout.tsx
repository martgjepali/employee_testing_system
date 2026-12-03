import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Assessments",
  description: "Plan employee assessments and compare results across teams and sessions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
