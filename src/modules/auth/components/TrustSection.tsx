import { Plus } from "lucide-react";
import { ACCOUNT_REVIEWS, TIER_LIMITS } from "@/modules/payment/lib/limits";
import s from "./showcase/showcase.module.css";
const items = [
  [
    "Does PRism change my code?",
    "PRism posts feedback and suggestions. You decide what to apply and merge. Check AI suggestions and run your own tests.",
  ],
  [
    "Can I control when reviews run?",
    "Yes. Pause automatic reviews for a repository or skip drafts. You can also request a review for a specific open pull request.",
  ],
  [
    "What’s included for free?",
    `Connect up to ${TIER_LIMITS.FREE.repositories} repositories at once. The Free plan includes ${TIER_LIMITS.FREE.reviewsPerRepo} reviews per repository and ${ACCOUNT_REVIEWS.FREE} total over the life of your account. Pro includes ${TIER_LIMITS.PRO.repositories} active connections, ${TIER_LIMITS.PRO.reviewsPerRepo} reviews per repository and ${ACCOUNT_REVIEWS.PRO} total per billing cycle.`,
  ],
  [
    "What happens when I disconnect?",
    "New reviews stop and PRism removes the code index. Your past reviews stay available, and reconnecting preserves your usage.",
  ],
];
export default function TrustSection() {
  return (
    <section className={s.faq} id="faq">
      <h2>Frequently asked questions</h2>
      {items.map(([q, a]) => (
        <details key={q}>
          <summary>
            {q}
            <Plus size={20} />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}
