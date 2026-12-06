import { redirect } from "next/navigation";

/** Redirect common typo `/devloper` to canonical `/developer`. */
export default function DevloperRedirectPage() {
  redirect("/developer");
}
