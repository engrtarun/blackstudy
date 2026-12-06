import Link from "next/link";
import { Home } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { ErrorRobotScreen } from "@/components/error-robot-scene";

export default function NotFound() {
  return (
    <ErrorRobotScreen
      eyebrow="404: page missing"
      title="This page is missing."
      description="The link may have been removed, may still be pending review, or the address is wrong. Head back home to continue."
      primaryAction={
        <Link href="/" className={buttonStyles()}>
          <Home className="size-4" aria-hidden />
          Go home
        </Link>
      }
      secondaryAction={
        <Link href="/library" className={buttonStyles({ variant: "outline" })}>
          Library
        </Link>
      }
    />
  );
}
