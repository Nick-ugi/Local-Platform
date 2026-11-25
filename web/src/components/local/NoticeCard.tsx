import type { NoticeSummary } from "@queenstown/shared";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { NoticeBadges } from "./NoticeBadges";
import { NoticePeriodText } from "./NoticePeriodText";

/** A notice in the list (m-notices): type and Official first, then the title and the period. */
export function NoticeCard({ notice, heading: Heading = "h2" }: { notice: NoticeSummary; heading?: "h2" | "h3" }) {
  return (
    <Link
      href={`/notices/${encodeURIComponent(notice.slug)}`}
      className="flex min-h-11 items-center gap-3 px-4 py-4 [overflow-wrap:anywhere]"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <NoticeBadges type={notice.type} isOfficial={notice.isOfficial} />
        <Heading className="text-lg font-bold">{notice.title}</Heading>
        <p className="text-sm text-neutral-600">
          <NoticePeriodText startsAt={notice.startsAt} endsAt={notice.endsAt} />
        </p>
      </div>
      <Icon name="chevron-right" className="size-5 text-neutral-500" />
    </Link>
  );
}
