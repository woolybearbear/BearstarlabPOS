import { cn } from "@/lib/utils";

export function BrandMark({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill="#5FA0BE" />
      <circle cx="19.5" cy="21.5" r="8.5" fill="#F2A8BC" />
      <circle cx="44.5" cy="21.5" r="8.5" fill="#F2A8BC" />
      <circle cx="19.5" cy="21.5" r="4" fill="#E6A97B" />
      <circle cx="44.5" cy="21.5" r="4" fill="#E6A97B" />
      <path
        d="M15.5 33.5C15.5 23.835 22.335 17 32 17C41.665 17 48.5 23.835 48.5 33.5V40.5C48.5 46.299 43.799 51 38 51H26C20.201 51 15.5 46.299 15.5 40.5V33.5Z"
        fill="#FFFDF8"
      />
      <ellipse cx="25" cy="34" rx="2.4" ry="3" fill="#5FA0BE" />
      <ellipse cx="39" cy="34" rx="2.4" ry="3" fill="#5FA0BE" />
      <circle cx="25.8" cy="33.2" r="0.8" fill="#FFFDF8" />
      <circle cx="39.8" cy="33.2" r="0.8" fill="#FFFDF8" />
      <path d="M30 39.5C30 38.12 31.12 37 32.5 37C33.88 37 35 38.12 35 39.5C35 40.88 33.88 42 32.5 42C31.12 42 30 40.88 30 39.5Z" fill="#C96B5A" />
      <path d="M32.5 41.5V44" stroke="#5FA0BE" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M28 44C29.2 45.6 30.7 46.4 32.5 46.4C34.3 46.4 35.8 45.6 37 44" stroke="#5FA0BE" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M48 10L49.4 13.6L53 15L49.4 16.4L48 20L46.6 16.4L43 15L46.6 13.6L48 10Z"
        fill="#F5C842"
        stroke="#5FA0BE"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="43" r="3.2" fill="#F2A8BC" opacity="0.85" />
      <circle cx="44" cy="43" r="3.2" fill="#F2A8BC" opacity="0.85" />
    </svg>
  );
}

export function Wordmark({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  return (
    <div className="leading-none">
      <div
        className={cn(
          "font-serif font-bold tracking-[0.12em]",
          compact ? "text-[17px]" : "text-[22px]",
          dark ? "text-[#5FA0BE]" : "text-[#FFFDF8]"
        )}
      >
        熊星研所
      </div>
      {!compact && (
        <div
          className={cn(
            "mt-1.5 text-[8px] font-display font-semibold tracking-[0.22em]",
            dark ? "text-[#7A6A5A]" : "text-[#B7C7B8]"
          )}
        >
          HAMSTER SUPPLY & DAILY GOODS
        </div>
      )}
    </div>
  );
}
