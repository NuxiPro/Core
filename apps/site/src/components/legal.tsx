import type { ReactNode } from "react";

/*
 * Building blocks shared by the legal pages.
 * They only shape the markup: every sentence comes from `content/legal/*.md`.
 */

/* Opens a section of the document (h2). */
export function LegalHeading({ children }: { children: ReactNode }) {
  return <h2 className="font-heading text-[20px] font-medium text-ink mb-4">{children}</h2>;
}

/* Body paragraph. `className` only adds local spacing, never replaces the base style. */
export function LegalText({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`text-[15px] leading-[1.8] text-body ${className}`}>{children}</p>;
}

/* Sub-section title (h3), one level under `LegalHeading`. */
export function LegalSubHeading({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <h3 className={`font-medium text-ink text-[15px] ${className}`}>{children}</h3>;
}

/* One item of a `LegalList`. */
export function BulletItem({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <span className="text-teal mt-1">•</span>
      {children}
    </li>
  );
}

/* Bulleted list. Every direct child must be a `BulletItem`. */
export function LegalList({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <ul className={`list-none space-y-2 text-[15px] leading-[1.8] text-body ${className}`}>
      {children}
    </ul>
  );
}

/* Groups related paragraphs behind a dotted title and a left rule. */
export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[15px] font-medium text-ink mb-3 flex items-center gap-2">
        <span className="w-1 h-1 rounded-full bg-teal" />
        {title}
      </h2>
      <div className="text-[14px] text-body leading-relaxed pl-3 border-l border-hairline">
        {children}
      </div>
    </section>
  );
}
