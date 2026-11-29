import { SEARCH_TYPES, type SearchTotals, type SearchType } from "@queenstown/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { searchPath } from "@/lib/places/listUrl";

const tabClass =
  "flex h-11 flex-1 items-center justify-center gap-1 border-b-[3px] border-transparent font-semibold text-neutral-500 aria-[current=page]:border-brand aria-[current=page]:text-brand";

/**
 * Places, Events and Notices for the same words (SEARCH-04), each with how many it found. Each tab
 * has its own address, so the tabs are links, and a picked tab stays picked even when it is empty.
 */
export function SearchTabs({ q, active, totals }: { q: string; active: SearchType; totals: SearchTotals }) {
  const t = useTranslations("Search");

  return (
    <nav aria-label={t("tabs")} className="flex shrink-0 border-b border-neutral-300 md:mx-8">
      {SEARCH_TYPES.map((type) => (
        <Link
          key={type}
          href={searchPath(q, type)}
          aria-current={type === active ? "page" : undefined}
          className={tabClass}
        >
          {t(`tab.${type}`, { count: totals[type] })}
        </Link>
      ))}
    </nav>
  );
}
