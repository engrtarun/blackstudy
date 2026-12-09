import type { Metadata } from "next";
import { SubscriptionPlans } from "@/components/subscription/subscription-plans";

export const metadata: Metadata = {
  title: "Subscription",
  description:
    "BlackStudy plans: start free, then add more AI hours, priority processing and exam-season tools. Prices in INR.",
  alternates: { canonical: "/subscription" },
};

export default function SubscriptionPage() {
  return <SubscriptionPlans />;
}
