"use client";

import { useCallback, useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import type { ClaimNotice, ClaimNoticeList } from "@arca/contracts";

import { useAccount } from "@/components/app/AppContext";
import { CLAIM_NOTICE_FOLLOWED, formatMoment, noticeHref, noticeText } from "@/lib/app/claims";
import { listNotices, readNotices } from "@/lib/app/claims-client";
import { usePopover } from "./usePopover";

const REFRESH_MS = 2 * 60_000;

/**
 * The bell: the person's own notices about claims (DN-15 §8), with what they have read. It asks again on every page and every two
 * minutes while the tab is in view. A failed read leaves what was there and says so only inside the panel: a bell is not worth an error
 * on every page.
 */
export function ClaimNotices() {
  const { switchOrg } = useAccount();
  const pathname = usePathname();
  const { open, setOpen, box } = usePopover();
  const [list, setList] = useState<ClaimNoticeList | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await listNotices());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, pathname]);

  const unread = list?.unread ?? 0;

  async function markRead(which: Parameters<typeof readNotices>[0]) {
    try {
      await readNotices(which);
    } catch {
      // Still unread in the back, which the next read shows.
    }
    await load();
  }

  function follow(event: MouseEvent, notice: ClaimNotice) {
    setOpen(false);
    // The page it opens reads the active organization's claims.
    if (notice.orgId) switchOrg(notice.orgId);
    // Already there: the page reads the claim again, and says that it does by cancelling the event. The link then has nothing to open.
    if (noticeHref(notice) === pathname && !window.dispatchEvent(new Event(CLAIM_NOTICE_FOLLOWED, { cancelable: true }))) {
      event.preventDefault();
    }
    if (!notice.read) void markRead({ ids: [notice.id] });
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="relative rounded-full border border-marino/15 bg-white p-2 hover:bg-marino/5"
      >
        <Bell aria-hidden className="h-4 w-4" />
        {unread > 0 && (
          <span aria-hidden className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-oro px-1 text-[10px] font-bold">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-marino/10 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-marino/10 px-4 py-3">
            <p className="font-heading font-semibold">Notifications</p>
            {unread > 0 && list && list.notices.length > 0 && (
              // Up to the newest one shown, so a notice that arrives meanwhile stays unread.
              <button
                type="button"
                onClick={() => void markRead({ upTo: list.notices[0].at })}
                className="text-sm font-semibold text-marino/75 hover:text-marino"
              >
                Mark all as read
              </button>
            )}
          </div>
          {failed && (
            <p role="alert" className="px-4 pt-3 text-sm text-rojo">
              We could not load your notifications.
            </p>
          )}
          {list?.notices.length ? (
            <ul className="max-h-80 overflow-y-auto">
              {list.notices.map(notice => (
                <li key={notice.id} className="border-b border-marino/5 last:border-0">
                  <Link href={noticeHref(notice)} onClick={event => follow(event, notice)} className="block px-4 py-3 hover:bg-bruma/60">
                    <span className="flex items-center gap-2 text-[11px] text-marino/65">
                      {!notice.read && (
                        <>
                          <span aria-hidden className="h-2 w-2 rounded-full bg-oro" />
                          <span className="sr-only">Unread</span>
                        </>
                      )}
                      {notice.caseNumber} · {formatMoment(notice.at)}
                    </span>
                    <span className={`mt-1 block text-sm ${notice.read ? "" : "font-semibold"}`}>{noticeText(notice)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            !failed && <p className="px-4 py-6 text-center text-sm text-marino/65">{list ? "Nothing new." : "Loading…"}</p>
          )}
        </div>
      )}
    </div>
  );
}
