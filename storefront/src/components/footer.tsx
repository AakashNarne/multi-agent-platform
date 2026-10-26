import Link from "next/link";

import styles from "./footer.module.css";

const COLUMNS = [
  {
    heading: "Product",
    links: [
      { href: "/marketplace", label: "Marketplace" },
      { href: "/pricing", label: "Pricing" },
      { href: "/pricing#download", label: "Download" },
    ],
  },
  {
    heading: "Account",
    links: [
      { href: "/sign-in", label: "Sign in" },
      { href: "/account", label: "Your account" },
    ],
  },
] as const;

export function Footer(): React.ReactElement {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div>
            <p className={styles.wordmark}>Agent Platform</p>
            <p className={styles.tagline}>
              Runs on your computer. One-time purchase.
            </p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.heading} aria-label={column.heading}>
              <p className={styles.heading}>{column.heading}</p>
              <ul className={styles.list}>
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={styles.link}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className={styles.bottom}>
          <span>© {year} Agent Platform</span>
          <span>macOS · Windows · Linux</span>
        </div>
      </div>
    </footer>
  );
}
