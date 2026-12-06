import Link from "next/link";
import { Home } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { ErrorRobotScreen } from "@/components/error-robot-scene";

export default function RootNotFound() {
  return (
    <ErrorRobotScreen
      eyebrow="404"
      title="Nothing here."
      description="That address does not exist. Head back home to continue."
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
