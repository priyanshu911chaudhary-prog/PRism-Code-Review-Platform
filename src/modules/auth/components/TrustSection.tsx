import { SpotlightCard } from "@/components/ui/spotlight-card";
import { ArrowUpRight, Plus } from "lucide-react";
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
    "Who can see a private pre-review?",
    "You see the feedback in your PRism account. PRism doesn’t post it to GitHub. You can request a private review on your own pull requests, including drafts. Both review modes use external AI services.",
  ],
  [
    "Does PRism check every changed file?",
    "Large changes can exceed review limits. Check the coverage notes before merging. If repository indexing is still in progress, PRism can review the diff alone.",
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
    <section className={s.faq} id="faq" aria-labelledby="faq-title">
      <div>
        <span className={s.kicker}>FAQ</span>
        <h2 id="faq-title">Frequently asked questions.</h2>
        <a
          href="https://github.com/priyanshu911chaudhary-prog/PRism-Code-Review-Platform#readme"
          target="_blank"
          rel="noopener noreferrer"
        >
          Read the docs <ArrowUpRight size={16} />
        </a>
      </div>
      <div className={s.answers}>
        {items.map(([q, a], i) => (
          <SpotlightCard key={q} className={s.answer}>
            <details name="prism-faq" open={i === 0}>
              <summary>
                {q}
                <Plus aria-hidden size={18} />
              </summary>
              <p>{a}</p>
            </details>
          </SpotlightCard>
        ))}
      </div>
    </section>
  );
}
