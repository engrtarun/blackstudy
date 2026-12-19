import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * `/library` index is retired; all catalog browsing lives inside `/feed/resources`
 * while individual `/library/[slug]` detail pages remain intact.
 */
export default function LibraryPage() {
  redirect("/feed/resources");
}
