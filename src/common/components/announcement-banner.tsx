import Link from "next/link";
import { BANNER_CONFIG } from "@/common/config/announcement";

export function AnnouncementBanner() {
  if (!BANNER_CONFIG.enabled || !BANNER_CONFIG.message) {
    return null;
  }

  return (
    <div className="w-full bg-primary px-4 py-2 text-center text-sm text-primary-foreground">
      <span>{BANNER_CONFIG.message}</span>
      {BANNER_CONFIG.link && (
        <>
          {" "}
          <Link
            href={BANNER_CONFIG.link.url}
            className="font-medium underline underline-offset-4"
          >
            {BANNER_CONFIG.link.label}
          </Link>
        </>
      )}
    </div>
  );
}
