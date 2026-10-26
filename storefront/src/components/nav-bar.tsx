"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { CartLink } from "@/components/cart-link";
import { Button } from "@/components/ui/button";
import styles from "@/components/nav.module.css";

const LINKS = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#how", label: "Docs" },
] as const;

const SCROLL_THRESHOLD = 8;
const DESKTOP_QUERY = "(min-width: 768px)";
const MENU_ID = "nav-menu";

export function NavBar({ admin }: { admin: boolean }): React.ReactElement {
  const pathname = usePathname();
  const barRef = React.useRef<HTMLElement>(null);
  const menuRef = React.useRef<HTMLElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const wasOpen = React.useRef(false);

  // The sheet remembers the route it opened on, so a route change closes it
  // without an effect.
  const [openedAt, setOpenedAt] = React.useState<string | null>(null);
  const open = openedAt === pathname;

  // Scroll state lives on the DOM, not in React: a data attribute flipped from
  // a passive, rAF-throttled listener costs no render per frame.
  React.useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    let frame = 0;
    const sync = (): void => {
      frame = 0;
      bar.toggleAttribute("data-scrolled", window.scrollY > SCROLL_THRESHOLD);
    };
    const onScroll = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Focus moves into the sheet on open and back to the button on any close.
  React.useEffect(() => {
    if (open) {
      wasOpen.current = true;
      menuRef.current?.querySelector<HTMLElement>("a[href]")?.focus();
    } else if (wasOpen.current) {
      wasOpen.current = false;
      buttonRef.current?.focus();
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpenedAt(null);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // A sheet left open across the breakpoint would keep scroll locked with no
  // visible menu.
  React.useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = (e: MediaQueryListEvent): void => {
      if (e.matches) setOpenedAt(null);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <header
        ref={barRef}
        className={styles.bar}
        data-open={open ? "" : undefined}
      >
        <div className={styles.inner}>
          <Link href="/" className={styles.brand}>
            <DialMark />
            <span>Agent Platform</span>
          </Link>

          <nav
            id={MENU_ID}
            ref={menuRef}
            className={styles.menu}
            aria-label="Primary"
            data-open={open ? "true" : "false"}
          >
            <ul className={styles.links}>
              {LINKS.map((l) => (
                <li key={l.href}>
                  <NavLink href={l.href} pathname={pathname}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
              {admin ? (
                <li>
                  <NavLink href="/admin" pathname={pathname}>
                    Admin
                  </NavLink>
                </li>
              ) : null}
            </ul>
            <ul className={styles.secondary}>
              <li>
                <CartLink />
              </li>
              <li>
                <NavLink href="/sign-in" pathname={pathname}>
                  Sign in
                </NavLink>
              </li>
            </ul>
          </nav>

          <div className={styles.actions}>
            <button
              ref={buttonRef}
              type="button"
              className={styles.menuButton}
              aria-expanded={open}
              aria-controls={MENU_ID}
              onClick={() => setOpenedAt(open ? null : pathname)}
            >
              Menu
            </button>
            <Button asChild>
              <Link href="/pricing#download" className={styles.download}>
                Download free
              </Link>
            </Button>
          </div>
        </div>
      </header>
    </>
  );
}

function NavLink({
  href,
  pathname,
  children,
}: {
  href: string;
  pathname: string;
  children: React.ReactNode;
}): React.ReactElement {
  // Hash targets share a pathname with the page they sit on, so they never
  // read as the current route.
  const active =
    !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      className={styles.link}
      aria-current={active ? "page" : undefined}
    >
      <span className={styles.label}>{children}</span>
    </Link>
  );
}

/** 24h dial: midnight at the top, hand at 07:00 (7/24 of a turn = 105°). */
function DialMark(): React.ReactElement {
  return (
    <svg
      className={styles.mark}
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="9" cy="9" r="8" />
      <path d="M9 1.5V3.5M16.5 9H14.5M9 16.5V14.5M1.5 9H3.5" />
      <path d="M9 9L13.83 10.29" />
    </svg>
  );
}
